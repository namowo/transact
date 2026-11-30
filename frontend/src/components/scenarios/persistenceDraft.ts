import { createPersistence, updatePersistence } from '@/api/persistences'
import type { Persistence } from '@/api/types'

export interface PersistenceDraft {
  id: string | null
  // The study this persistence was created for. Only that study may edit
  // it - it's a shared m:n record other studies can link via a scenario,
  // but editing it there would silently change it everywhere it's used.
  // Null for a not-yet-saved draft, which is always editable.
  owningStudyId: string | null
  // Optional label to tell apart multiple persistencies on a scenario.
  name: string | null
  intervalOfPersistence: number | null
  temperature: number | null
  humidity: number | null
  uvIrradiation: number | null
  indoors: boolean
  changeOverTime: boolean
  durationOfDisturbance: number | null
  descriptionOfDisturbance: string | null
  geographicLocationCategoryId: string | null
}

export function emptyPersistenceDraft(): PersistenceDraft {
  return {
    id: null,
    owningStudyId: null,
    name: null,
    intervalOfPersistence: null,
    temperature: null,
    humidity: null,
    uvIrradiation: null,
    indoors: false,
    changeOverTime: false,
    durationOfDisturbance: null,
    descriptionOfDisturbance: null,
    geographicLocationCategoryId: null,
  }
}

export function persistenceDraftFromPersistence(
  persistence: Persistence | null | undefined,
): PersistenceDraft {
  if (!persistence) return emptyPersistenceDraft()
  return {
    id: persistence.id,
    owningStudyId: persistence.owningStudyId ?? null,
    name: persistence.name ?? null,
    intervalOfPersistence: persistence.intervalOfPersistence ?? null,
    temperature: persistence.temperature ?? null,
    humidity: persistence.humidity ?? null,
    uvIrradiation: persistence.uvIrradiation ?? null,
    indoors: !!persistence.indoors,
    changeOverTime: !!persistence.changeOverTime,
    durationOfDisturbance: persistence.durationOfDisturbance ?? null,
    descriptionOfDisturbance: persistence.descriptionOfDisturbance ?? null,
    geographicLocationCategoryId: persistence.geographicLocationCategoryId ?? null,
  }
}

// Used when duplicating a scenario from another study: keeps the field
// values but drops the id/ownership, so saving creates an independent copy
// instead of updating or re-linking the original (shared) record.
export function clonePersistenceDraftForDuplication(draft: PersistenceDraft): PersistenceDraft {
  return { ...draft, id: null, owningStudyId: null }
}

export function isPersistenceEditable(draft: PersistenceDraft, currentStudyId: string): boolean {
  return draft.owningStudyId === null || draft.owningStudyId === currentStudyId
}

function authorCitation(authors: { lastName: string }[]): string | null {
  if (authors.length === 0) return null
  if (authors.length === 1) return authors[0]!.lastName
  if (authors.length === 2) return `${authors[0]!.lastName} & ${authors[1]!.lastName}`
  return `${authors[0]!.lastName} et al.`
}

function persistenceSubtitle(persistence: Persistence): string | null {
  const study = persistence.owningStudy
  const citation = study ? authorCitation(study.authors) : null
  const title = study?.title

  const studyLabel = [citation, title].filter((part): part is string => !!part).join(' — ')
  if (studyLabel) return studyLabel

  const categoryParts = [
    persistence.geographicLocationCategory?.name,
  ].filter((part): part is string => !!part)
  return categoryParts.length ? categoryParts.join(' – ') : null
}

export function persistenceLabel(persistence: Persistence): string {
  const subtitle = persistenceSubtitle(persistence)
  if (persistence.name) return subtitle ? `${persistence.name} (${subtitle})` : persistence.name
  return subtitle ?? `Persistence #${persistence.id}`
}

export function isBlankPersistenceDraft(draft: PersistenceDraft): boolean {
  if (draft.id !== null) return false
  return (
    !draft.name &&
    draft.intervalOfPersistence == null &&
    draft.temperature == null &&
    draft.humidity == null &&
    draft.uvIrradiation == null &&
    !draft.indoors &&
    !draft.changeOverTime &&
    draft.durationOfDisturbance == null &&
    !draft.descriptionOfDisturbance &&
    !draft.geographicLocationCategoryId
  )
}

export async function savePersistenceDraft(
  draft: PersistenceDraft,
  currentStudyId: string,
): Promise<string | null> {
  // A persistence owned by another study is linked read-only - never
  // rewritten here, since it's a shared record that study still owns.
  if (!isPersistenceEditable(draft, currentStudyId)) return draft.id
  if (isBlankPersistenceDraft(draft)) return draft.id

  const payload = {
    name: draft.name || null,
    intervalOfPersistence: draft.intervalOfPersistence,
    temperature: draft.temperature,
    humidity: draft.humidity,
    uvIrradiation: draft.uvIrradiation,
    indoors: draft.indoors,
    changeOverTime: draft.changeOverTime,
    durationOfDisturbance: draft.durationOfDisturbance,
    descriptionOfDisturbance: draft.descriptionOfDisturbance || null,
    geographicLocationCategoryId: draft.geographicLocationCategoryId,
  }

  const persistence = draft.id
    ? await updatePersistence(draft.id, payload)
    : await createPersistence({ ...payload, owningStudyId: currentStudyId })
  return persistence.id
}
