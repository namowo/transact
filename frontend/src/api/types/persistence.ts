import type { NamedCategory } from './categories'
import type { Study } from './study'

export interface Persistence {
  id: string
  // The study this persistence was created for - only that study may edit
  // it; other studies may only link it read-only.
  owningStudyId?: string | null
  owningStudy?: Study | null
  // Optional label to tell apart multiple persistencies on a scenario.
  name?: string | null
  intervalOfPersistence?: number | null
  temperature?: number | null
  humidity?: number | null
  uvIrradiation?: number | null
  indoors?: boolean | null
  changeOverTime?: boolean | null
  // Seconds, matching the backend's timedelta field.
  durationOfDisturbance?: number | null
  descriptionOfDisturbance?: string | null
  disturbanceCategoryId?: string | null
  disturbanceCategory?: NamedCategory | null
  geographicLocationCategoryId?: string | null
  geographicLocationCategory?: NamedCategory | null
}

export interface PersistenceInput {
  // Only accepted on create - immutable afterwards.
  owningStudyId?: string | null
  name?: string | null
  intervalOfPersistence?: number | null
  temperature?: number | null
  humidity?: number | null
  uvIrradiation?: number | null
  indoors?: boolean | null
  changeOverTime?: boolean | null
  // Seconds, matching the backend's timedelta field.
  durationOfDisturbance?: number | null
  descriptionOfDisturbance?: string | null
  disturbanceCategoryId?: string | null
  geographicLocationCategoryId?: string | null
}
