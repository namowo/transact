import { createContact } from '@/api/contacts'
import {
  emptySurfaceInstanceDraft,
  saveSurfaceInstanceDraft,
  createRequiredSurfaceInstance,
} from './surfaceInstanceDraft'
import { contactIndividualIds } from './contactChain'
import type { SurfaceInstanceDraft } from './surfaceInstanceDraft'
import type { Contact, ContactTemplate, Surface, SurfaceTemplate } from '@/api/types'

export interface ContactInstanceDraft {
  contactTemplateId: string | null
  name: string | null
  // The actual contact this one directly follows, for templates in a chain.
  previousContactId: string | null
  donorSurface: SurfaceInstanceDraft
  recipientSurface: SurfaceInstanceDraft
}

export function emptyContactInstanceDraft(): ContactInstanceDraft {
  return {
    contactTemplateId: null,
    name: null,
    previousContactId: null,
    donorSurface: emptySurfaceInstanceDraft(),
    recipientSurface: emptySurfaceInstanceDraft(),
  }
}

// Creates one SurfaceInstanceDraft's Surface for a template slot (or reuses
// an existing one per the draft). An item slot always produces a Surface
// once a template is defined - the item is implied by the template, not by
// anything the user fills in - whereas an individual slot only produces one
// once an individual has actually been picked, since skipping it there
// leaves an intentionally-unused slot alone.
function saveSlotSurfaceInstanceDraft(
  draft: SurfaceInstanceDraft,
  template: SurfaceTemplate | null,
  existingSurfaces: Surface[],
): Promise<Surface | null> {
  if (template?.itemId) return createRequiredSurfaceInstance(draft, template, existingSurfaces)
  return saveSurfaceInstanceDraft(draft, template, existingSurfaces)
}

// Creates the actual donor/recipient Surface rows (instantiating the
// template's SurfaceTemplates, or reusing an existing Surface the draft
// points to) and the actual Contact that ties them together under the
// chosen ContactTemplate.
export async function saveContactInstanceDraft(
  draft: ContactInstanceDraft,
  contactTemplate: ContactTemplate,
  existingSurfaces: Surface[] = [],
): Promise<Contact> {
  const donorSurface = await saveSlotSurfaceInstanceDraft(
    draft.donorSurface,
    contactTemplate.donorSurfaceTemplate ?? null,
    existingSurfaces,
  )
  const recipientSurface = await saveSlotSurfaceInstanceDraft(
    draft.recipientSurface,
    contactTemplate.recipientSurfaceTemplate ?? null,
    existingSurfaces,
  )

  return createContact({
    contactTemplateId: contactTemplate.id,
    donorSurfaceId: donorSurface?.id ?? null,
    recipientSurfaceId: recipientSurface?.id ?? null,
    name: draft.name,
    previousContactId: draft.previousContactId,
  })
}

// Creates one actual Contact per individual, all sharing the same item-side
// surface instance (the item surface is fixed per batch, only the
// individual side varies). Used when exactly one of the template's two
// surfaces is an individual slot - batching doesn't make sense when both
// sides are individuals, since each pairing has to be picked by hand.
export async function saveContactInstanceBatch(
  draft: ContactInstanceDraft,
  contactTemplate: ContactTemplate,
  individualSide: 'donor' | 'recipient',
  individualIds: string[],
  existingSurfaces: Surface[] = [],
  predecessorCandidates: Contact[] = [],
): Promise<Contact[]> {
  const itemSide = individualSide === 'donor' ? 'recipient' : 'donor'
  const itemSurfaceTemplate =
    (itemSide === 'donor'
      ? contactTemplate.donorSurfaceTemplate
      : contactTemplate.recipientSurfaceTemplate) ?? null
  const itemSurfaceDraft = itemSide === 'donor' ? draft.donorSurface : draft.recipientSurface

  const itemSurface = await createRequiredSurfaceInstance(
    itemSurfaceDraft,
    itemSurfaceTemplate,
    existingSurfaces,
  )

  const individualSurfaceTemplate =
    (individualSide === 'donor'
      ? contactTemplate.donorSurfaceTemplate
      : contactTemplate.recipientSurfaceTemplate) ?? null

  const contacts: Contact[] = []
  const usedPredecessors = new Set<string>()
  for (const individualId of individualIds) {
    const individualSurface = await saveSurfaceInstanceDraft(
      { individualId, conditionOfItemPartCategoryId: null, existingSurfaceId: null },
      individualSurfaceTemplate,
    )
    const donorSurfaceId = individualSide === 'donor' ? individualSurface?.id : itemSurface?.id
    const recipientSurfaceId =
      individualSide === 'recipient' ? individualSurface?.id : itemSurface?.id
    const predecessor = predecessorCandidates.find(
      (c) => !usedPredecessors.has(c.id) && contactIndividualIds(c).includes(individualId),
    )
    if (predecessor) usedPredecessors.add(predecessor.id)
    contacts.push(
      await createContact({
        contactTemplateId: contactTemplate.id,
        donorSurfaceId: donorSurfaceId ?? null,
        recipientSurfaceId: recipientSurfaceId ?? null,
        // Chain each contact onto its predecessor with the same individual.
        previousContactId: predecessor?.id ?? null,
      }),
    )
  }
  return contacts
}
