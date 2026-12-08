import { createContactTemplate, updateContactTemplate } from '@/api/contactTemplates'
import { createConditionDuringContact, updateConditionDuringContact } from '@/api/contacts'
import {
  emptySurfaceTemplateDraft,
  inferSurfaceTemplateKind,
  saveSurfaceTemplateDraft,
  surfaceTemplateDraftFromSurfaceTemplate,
} from './surfaceTemplateDraft'
import type { SurfaceKind, SurfaceTemplateDraft } from './surfaceTemplateDraft'
import { templateSideLinks } from '@/components/data/contactTemplateLabel'
import type { ContactSide, ContactTemplate, ContactTemplateSurfaceTemplateInput } from '@/api/types'

// One surface of a side: its fields and whether samples are planned there.
export interface SurfaceSlotDraft {
  // Stable client-side identity for rendering.
  key: string
  // The saved SurfaceTemplate, if any.
  id: string | null
  surface: SurfaceTemplateDraft
  sampled: boolean
}

// The donor or recipient side of a contact template: one individual or item,
// touched on one or more of its surfaces.
export interface ContactSideDraft {
  kind: SurfaceKind | null
  // The item, for an item side.
  itemId: string | null
  surfaces: SurfaceSlotDraft[]
  // False until the user sets a "To be sampled" switch on this side; until then the
  // marks follow the chain (see defaultSampled).
  sampledTouched: boolean
}

export function emptySurfaceSlotDraft(sampled = false): SurfaceSlotDraft {
  return { key: crypto.randomUUID(), id: null, surface: emptySurfaceTemplateDraft(), sampled }
}

export function emptyContactSideDraft(): ContactSideDraft {
  return { kind: null, itemId: null, surfaces: [emptySurfaceSlotDraft()], sampledTouched: false }
}

function contactSideDraftFromTemplate(
  template: ContactTemplate,
  side: ContactSide,
): ContactSideDraft {
  const links = templateSideLinks(template, side)
  if (!links.length) return emptyContactSideDraft()
  const templates = links.map((link) => link.surfaceTemplate)
  return {
    kind: templates.map(inferSurfaceTemplateKind).find((kind) => kind !== null) ?? null,
    itemId: templates.find((t) => t?.itemId)?.itemId ?? null,
    surfaces: links.map((link) => ({
      key: link.surfaceTemplateId,
      id: link.surfaceTemplateId,
      surface: surfaceTemplateDraftFromSurfaceTemplate(link.surfaceTemplate),
      sampled: link.sampled,
    })),
    // Saved marks are kept as they are.
    sampledTouched: true,
  }
}

// Samples are usually taken at the end of a contact chain: there, the
// recipient's surfaces are marked by default.
export function defaultSampled(side: ContactSide, chainEnd: boolean): boolean {
  return side === 'recipient' && chainEnd
}

// Whether no other draft follows this one, i.e. it ends its chain (a draft
// outside any chain ends its own).
export function isContactTemplateChainEnd(drafts: ContactTemplateDraft[], uid: string): boolean {
  return !drafts.some((draft) => draft.followsUid === uid)
}

// Points the "To be sampled" marks of sides the user hasn't touched at the default.
export function applyDefaultSampling(draft: ContactTemplateDraft, chainEnd: boolean) {
  for (const side of ['donor', 'recipient'] as const) {
    const sideDraft = draft[side]
    if (sideDraft.sampledTouched) continue
    for (const slot of sideDraft.surfaces) slot.sampled = defaultSampled(side, chainEnd)
  }
}

export interface ContactTemplateDraft {
  id: string | null
  // Stable client-side identity, so a draft can be referenced as another
  // draft's predecessor before either has been saved. Equals the saved id
  // when the draft was loaded from an existing template.
  uid: string
  // uid of the draft this one directly follows in the chain.
  followsUid: string | null
  name: string | null
  donor: ContactSideDraft
  recipient: ContactSideDraft
  // Seconds.
  duration: number | null
  pressureEstimateId: string | null
  frictionAppliedEstimateId: string | null
  contactArea: number | null
  descriptionOfContact: string | null
  activityCategoryId: string | null
  conditionDuringContactId: string | null
  temperature: number | null
  humidity: number | null
  uvIrradiation: number | null
  indoors: boolean
}

export function emptyContactTemplateDraft(): ContactTemplateDraft {
  return {
    id: null,
    uid: crypto.randomUUID(),
    followsUid: null,
    name: null,
    donor: emptyContactSideDraft(),
    recipient: emptyContactSideDraft(),
    duration: null,
    pressureEstimateId: null,
    frictionAppliedEstimateId: null,
    contactArea: null,
    descriptionOfContact: null,
    activityCategoryId: null,
    conditionDuringContactId: null,
    temperature: null,
    humidity: null,
    uvIrradiation: null,
    indoors: false,
  }
}

export function contactTemplateDraftFromContactTemplate(
  template: ContactTemplate,
): ContactTemplateDraft {
  return {
    id: template.id,
    uid: template.id,
    followsUid: template.previousContactTemplateId ?? null,
    name: template.name ?? null,
    donor: contactSideDraftFromTemplate(template, 'donor'),
    recipient: contactSideDraftFromTemplate(template, 'recipient'),
    duration: template.duration ?? null,
    pressureEstimateId: template.pressureEstimateId ?? null,
    frictionAppliedEstimateId: template.frictionAppliedEstimateId ?? null,
    contactArea: template.contactArea ?? null,
    descriptionOfContact: template.descriptionOfContact ?? null,
    activityCategoryId: template.activityCategoryId ?? null,
    conditionDuringContactId: template.conditionDuringContactId ?? null,
    temperature: template.conditionDuringContact?.temperature ?? null,
    humidity: template.conditionDuringContact?.humidity ?? null,
    uvIrradiation: template.conditionDuringContact?.uvIrradiation ?? null,
    indoors: !!template.conditionDuringContact?.indoors,
  }
}

// Used when duplicating a scenario from another study: keeps the field
// values but drops every id (including the nested surface templates and
// condition-during-contact), so saving creates independent copies instead of
// updating the originals. Chain links are dropped too; use
// cloneContactTemplateDraftsForDuplication to keep them between copies.
export function cloneContactTemplateDraftForDuplication(
  draft: ContactTemplateDraft,
): ContactTemplateDraft {
  return {
    ...draft,
    id: null,
    uid: crypto.randomUUID(),
    followsUid: null,
    donor: cloneContactSideDraft(draft.donor),
    recipient: cloneContactSideDraft(draft.recipient),
    conditionDuringContactId: null,
  }
}

function cloneContactSideDraft(side: ContactSideDraft): ContactSideDraft {
  return {
    ...side,
    surfaces: side.surfaces.map((slot) => ({
      ...slot,
      key: crypto.randomUUID(),
      id: null,
      surface: {
        ...slot.surface,
        sourceOfDnaCategoryIds: [...slot.surface.sourceOfDnaCategoryIds],
      },
    })),
  }
}

// Clones a whole set of drafts, re-pointing each chain link at the copy of
// its predecessor so the chain survives duplication intact.
export function cloneContactTemplateDraftsForDuplication(
  drafts: ContactTemplateDraft[],
): ContactTemplateDraft[] {
  const copies = drafts.map(cloneContactTemplateDraftForDuplication)
  const copyUidByOriginal = new Map(drafts.map((d, i) => [d.uid, copies[i]!.uid]))
  copies.forEach((copy, i) => {
    const follows = drafts[i]!.followsUid
    copy.followsUid = follows ? (copyUidByOriginal.get(follows) ?? null) : null
  })
  return copies
}

// Walks the chain backwards from a draft; true when it loops back on itself.
export function contactTemplateChainHasCycle(drafts: ContactTemplateDraft[]): boolean {
  const followsByUid = new Map(drafts.map((d) => [d.uid, d.followsUid]))
  for (const draft of drafts) {
    const seen = new Set<string>([draft.uid])
    let next = draft.followsUid
    while (next && followsByUid.has(next)) {
      if (seen.has(next)) return true
      seen.add(next)
      next = followsByUid.get(next) ?? null
    }
  }
  return false
}

export type ChainSlot =
  | { kind: 'after'; uid: string }
  | { kind: 'start'; uid: string } // before the given draft, which must be a chain head
  | { kind: 'detach' }

// Moves a draft within the chains, keeping them linear: the draft is lifted
// out of its current chain (its neighbours close the gap) and put into the
// slot. Mutates the drafts' followsUid.
export function moveContactTemplateInChain(
  drafts: ContactTemplateDraft[],
  uid: string,
  slot: ChainSlot,
) {
  const moved = drafts.find((d) => d.uid === uid)
  if (!moved || (slot.kind !== 'detach' && slot.uid === uid)) return
  const successorOf = (u: string) => drafts.find((d) => d.followsUid === u)

  const successor = successorOf(uid)
  if (successor) successor.followsUid = moved.followsUid
  moved.followsUid = null

  if (slot.kind === 'after') {
    const next = successorOf(slot.uid)
    if (next) next.followsUid = uid
    moved.followsUid = slot.uid
  } else if (slot.kind === 'start') {
    const head = drafts.find((d) => d.uid === slot.uid)
    if (head) head.followsUid = uid
  }
}

// Clears chain links pointing at a draft that is being removed.
export function unlinkContactTemplateDraft(drafts: ContactTemplateDraft[], uid: string) {
  for (const draft of drafts) if (draft.followsUid === uid) draft.followsUid = null
}

export function isBlankContactTemplateDraft(draft: ContactTemplateDraft): boolean {
  return draft.donor.kind === null && draft.recipient.kind === null
}

function hasConditionData(draft: ContactTemplateDraft): boolean {
  return (
    draft.temperature != null ||
    draft.humidity != null ||
    draft.uvIrradiation != null ||
    draft.indoors
  )
}

// Saves a side's SurfaceTemplates, returning the links to send. Surfaces
// left entirely empty are skipped.
async function saveContactSideDraft(
  side: ContactSideDraft,
): Promise<ContactTemplateSurfaceTemplateInput[]> {
  const links: ContactTemplateSurfaceTemplateInput[] = []
  for (const slot of side.surfaces) {
    const id = await saveSurfaceTemplateDraft(slot.surface, side.kind, side.itemId, slot.id)
    if (id) links.push({ surfaceTemplateId: id, sampled: slot.sampled })
  }
  return links
}

// Persists the ContactTemplate (and its donor/recipient SurfaceTemplates),
// linking it to the given scenario. Returns the saved ContactTemplate's id.
// The chain link is not written here, since the predecessor may not be saved
// yet; see saveContactTemplateChain.
export async function saveContactTemplateDraft(
  draft: ContactTemplateDraft,
  scenarioId: string,
): Promise<string> {
  const donorSurfaceTemplates = await saveContactSideDraft(draft.donor)
  const recipientSurfaceTemplates = await saveContactSideDraft(draft.recipient)

  let conditionDuringContactId = draft.conditionDuringContactId
  if (hasConditionData(draft)) {
    const payload = {
      temperature: draft.temperature,
      humidity: draft.humidity,
      uvIrradiation: draft.uvIrradiation,
      indoors: draft.indoors,
    }
    conditionDuringContactId = conditionDuringContactId
      ? (await updateConditionDuringContact(conditionDuringContactId, payload)).id
      : (await createConditionDuringContact(payload)).id
  }

  const payload = {
    name: draft.name || null,
    donorSurfaceTemplates,
    recipientSurfaceTemplates,
    duration: draft.duration,
    pressureEstimateId: draft.pressureEstimateId,
    frictionAppliedEstimateId: draft.frictionAppliedEstimateId,
    contactArea: draft.contactArea,
    descriptionOfContact: draft.descriptionOfContact || null,
    activityCategoryId: draft.activityCategoryId,
    conditionDuringContactId,
    scenarioIds: [scenarioId],
  }

  const template = draft.id
    ? await updateContactTemplate(draft.id, payload)
    : await createContactTemplate(payload)
  return template.id
}

// Writes the chain links once every draft has an id. Predecessors that no
// longer exist among the drafts (e.g. removed from the form) clear the link.
export async function saveContactTemplateChain(
  drafts: ContactTemplateDraft[],
  savedIds: string[],
): Promise<void> {
  const idByUid = new Map(drafts.map((d, i) => [d.uid, savedIds[i]!]))
  await Promise.all(
    drafts.map((draft, i) =>
      updateContactTemplate(savedIds[i]!, {
        previousContactTemplateId: draft.followsUid
          ? (idByUid.get(draft.followsUid) ?? null)
          : null,
      }),
    ),
  )
}

// A side as autosaved before a side could hold several surfaces: one surface
// draft carrying the kind and item itself, plus the saved template's id.
interface LegacySurfaceTemplateDraft extends SurfaceTemplateDraft {
  kind?: SurfaceKind | null
  itemId?: string | null
}

function upgradeLegacySide(
  surface: LegacySurfaceTemplateDraft | undefined,
  id: string | null | undefined,
): ContactSideDraft {
  if (!surface) return emptyContactSideDraft()
  const { kind = null, itemId = null, ...fields } = surface
  return {
    kind,
    itemId,
    surfaces: [
      {
        key: id ?? crypto.randomUUID(),
        id: id ?? null,
        surface: { ...emptySurfaceTemplateDraft(), ...fields },
        sampled: false,
      },
    ],
    // Saved sides keep their stored marks; new ones follow the chain.
    sampledTouched: !!id,
  }
}

// Brings a draft restored from local storage up to the current shape. Drafts
// autosaved before a side could hold several surfaces have
// donorSurfaceTemplate / recipientSurfaceTemplate instead of donor / recipient.
export function upgradeContactTemplateDraft(draft: ContactTemplateDraft): ContactTemplateDraft {
  const legacy = draft as ContactTemplateDraft & {
    donorSurfaceTemplate?: LegacySurfaceTemplateDraft
    donorSurfaceTemplateId?: string | null
    recipientSurfaceTemplate?: LegacySurfaceTemplateDraft
    recipientSurfaceTemplateId?: string | null
  }
  if (!draft.donor)
    draft.donor = upgradeLegacySide(legacy.donorSurfaceTemplate, legacy.donorSurfaceTemplateId)
  if (!draft.recipient) {
    draft.recipient = upgradeLegacySide(
      legacy.recipientSurfaceTemplate,
      legacy.recipientSurfaceTemplateId,
    )
  }
  delete legacy.donorSurfaceTemplate
  delete legacy.donorSurfaceTemplateId
  delete legacy.recipientSurfaceTemplate
  delete legacy.recipientSurfaceTemplateId
  return draft
}

// Where a draft sits in its chain: 1-based step and the chain's length, or
// null for a draft outside any chain.
export function contactTemplateChainPosition(
  drafts: ContactTemplateDraft[],
  uid: string,
): { step: number; length: number } | null {
  const byUid = new Map(drafts.map((d) => [d.uid, d]))
  const successorOf = new Map(drafts.filter((d) => d.followsUid).map((d) => [d.followsUid!, d.uid]))
  let head = byUid.get(uid)
  const seen = new Set<string>()
  while (head?.followsUid && byUid.has(head.followsUid) && !seen.has(head.uid)) {
    seen.add(head.uid)
    head = byUid.get(head.followsUid)
  }
  if (!head) return null
  const chain: string[] = []
  for (
    let next: string | undefined = head.uid;
    next && !chain.includes(next);
    next = successorOf.get(next)
  ) {
    chain.push(next)
  }
  if (chain.length < 2) return null
  return { step: chain.indexOf(uid) + 1, length: chain.length }
}
