import { createContact } from '@/api/contacts'
import { emptySideInstanceDraft, saveSideInstanceDraft } from './surfaceInstanceDraft'
import { contactIndividualIds } from './contactChain'
import { templateSideLinks } from './contactTemplateLabel'
import type { SideInstanceDraft } from './surfaceInstanceDraft'
import type { Contact, ContactSide, ContactTemplate, Surface } from '@/api/types'

export interface ContactInstanceDraft {
  contactTemplateId: string | null
  name: string | null
  // The actual contact this one directly follows, for templates in a chain.
  previousContactId: string | null
  donor: SideInstanceDraft
  recipient: SideInstanceDraft
}

export function emptyContactInstanceDraft(): ContactInstanceDraft {
  return {
    contactTemplateId: null,
    name: null,
    previousContactId: null,
    donor: emptySideInstanceDraft(),
    recipient: emptySideInstanceDraft(),
  }
}

const ids = (surfaces: Surface[]) => surfaces.map((surface) => surface.id)

// Creates the actual donor/recipient Surfaces (instantiating each of the
// template's SurfaceTemplates, or reusing existing Surfaces the draft points
// to) and the actual Contact that ties them together under the template.
export async function saveContactInstanceDraft(
  draft: ContactInstanceDraft,
  contactTemplate: ContactTemplate,
  existingSurfaces: Surface[] = [],
): Promise<Contact> {
  const donorSurfaces = await saveSideInstanceDraft(
    draft.donor,
    templateSideLinks(contactTemplate, 'donor'),
    existingSurfaces,
  )
  const recipientSurfaces = await saveSideInstanceDraft(
    draft.recipient,
    templateSideLinks(contactTemplate, 'recipient'),
    existingSurfaces,
  )

  return createContact({
    contactTemplateId: contactTemplate.id,
    donorSurfaceIds: ids(donorSurfaces),
    recipientSurfaceIds: ids(recipientSurfaces),
    name: draft.name,
    previousContactId: draft.previousContactId,
  })
}

// Creates one actual Contact per individual, all sharing the same item-side
// surfaces (the item is fixed per batch, only the individual side varies).
// Used when exactly one of the template's two sides is an individual -
// batching doesn't make sense when both sides are individuals, since each
// pairing has to be picked by hand.
export async function saveContactInstanceBatch(
  draft: ContactInstanceDraft,
  contactTemplate: ContactTemplate,
  individualSide: ContactSide,
  individualIds: string[],
  existingSurfaces: Surface[] = [],
  predecessorCandidates: Contact[] = [],
): Promise<Contact[]> {
  const itemSide: ContactSide = individualSide === 'donor' ? 'recipient' : 'donor'
  const itemSurfaces = await saveSideInstanceDraft(
    draft[itemSide],
    templateSideLinks(contactTemplate, itemSide),
    existingSurfaces,
  )
  const individualLinks = templateSideLinks(contactTemplate, individualSide)

  const contacts: Contact[] = []
  const usedPredecessors = new Set<string>()
  for (const individualId of individualIds) {
    // Each individual gets fresh surfaces of their own.
    const individualSurfaces = await saveSideInstanceDraft(
      { individualId, surfaces: [] },
      individualLinks,
    )
    const predecessor = predecessorCandidates.find(
      (c) => !usedPredecessors.has(c.id) && contactIndividualIds(c).includes(individualId),
    )
    if (predecessor) usedPredecessors.add(predecessor.id)
    contacts.push(
      await createContact({
        contactTemplateId: contactTemplate.id,
        donorSurfaceIds: ids(individualSide === 'donor' ? individualSurfaces : itemSurfaces),
        recipientSurfaceIds: ids(
          individualSide === 'recipient' ? individualSurfaces : itemSurfaces,
        ),
        // Chain each contact onto its predecessor with the same individual.
        previousContactId: predecessor?.id ?? null,
      }),
    )
  }
  return contacts
}
