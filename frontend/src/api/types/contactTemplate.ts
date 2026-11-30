import type { NamedCategory } from './categories'
import type { ConditionDuringContact } from './contact'
import type { SurfaceTemplate } from './surfaceTemplate'

export interface ContactTemplate {
  id: string
  name?: string | null
  // The contact template this one directly follows in a chain.
  previousContactTemplateId?: string | null
  donorSurfaceTemplateId?: string | null
  donorSurfaceTemplate?: SurfaceTemplate | null
  recipientSurfaceTemplateId?: string | null
  recipientSurfaceTemplate?: SurfaceTemplate | null
  // Seconds, matching the backend's timedelta field.
  duration?: number | null
  pressureEstimateId?: string | null
  pressureEstimate?: NamedCategory | null
  frictionAppliedEstimateId?: string | null
  frictionAppliedEstimate?: NamedCategory | null
  contactArea?: number | null
  descriptionOfContact?: string | null
  activityCategoryId?: string | null
  activityCategory?: NamedCategory | null
  conditionDuringContactId?: string | null
  conditionDuringContact?: ConditionDuringContact | null
}

export interface ContactTemplateInput {
  name?: string | null
  previousContactTemplateId?: string | null
  donorSurfaceTemplateId?: string | null
  recipientSurfaceTemplateId?: string | null
  duration?: number | null
  pressureEstimateId?: string | null
  frictionAppliedEstimateId?: string | null
  contactArea?: number | null
  descriptionOfContact?: string | null
  activityCategoryId?: string | null
  conditionDuringContactId?: string | null
  scenarioIds?: string[]
}
