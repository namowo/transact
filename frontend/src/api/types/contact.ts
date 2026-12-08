import type { NamedCategory } from './categories'
import type { Surface } from './surface'

export interface ConditionDuringContact {
  id: string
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

export interface ConditionDuringContactInput {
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

// An actual, realized instance of a ContactTemplate. Fields here override
// the template's corresponding value when set; a null override means the
// template's value applies.
export interface Contact {
  id: string
  contactTemplateId?: string | null
  // In the order of the template's surfaces. Missing in study versions
  // published before a side could hold several surfaces; read them with
  // contactSideSurfaces.
  donorSurfaces?: Surface[]
  recipientSurfaces?: Surface[]
  // The first surface of each side, standing for the side's individual or item.
  donorSurfaceId?: string | null
  donorSurface?: Surface | null
  recipientSurfaceId?: string | null
  recipientSurface?: Surface | null
  name?: string | null
  // The actual contact this one directly follows in a chain.
  previousContactId?: string | null
  // Seconds, matching the backend's timedelta field.
  duration?: number | null
  pressure?: number | null
  pressureEstimateId?: string | null
  pressureEstimate?: NamedCategory | null
  frictionApplied?: number | null
  frictionAppliedEstimateId?: string | null
  frictionAppliedEstimate?: NamedCategory | null
  contactArea?: number | null
  descriptionOfContact?: string | null
  activityCategoryId?: string | null
  activityCategory?: NamedCategory | null
  conditionDuringContactId?: string | null
  conditionDuringContact?: ConditionDuringContact | null
}

export interface ContactInput {
  contactTemplateId?: string
  // Each list replaces that side's surfaces; leave it out to keep them.
  donorSurfaceIds?: string[]
  recipientSurfaceIds?: string[]
  name?: string | null
  previousContactId?: string | null
  duration?: number | null
  pressure?: number | null
  pressureEstimateId?: string | null
  frictionApplied?: number | null
  frictionAppliedEstimateId?: string | null
  contactArea?: number | null
  descriptionOfContact?: string | null
  activityCategoryId?: string | null
  conditionDuringContactId?: string | null
}
