import type { NamedCategory } from './categories'
import type { ConditionDuringContact } from './contact'
import type { SurfaceTemplate } from './surfaceTemplate'

export type ContactSide = 'donor' | 'recipient'

// One surface on a side of a contact template. All surfaces of a side
// belong to the same individual or item; the contact touches each of them.
export interface ContactTemplateSurfaceTemplate {
  surfaceTemplateId: string
  // Planned for sampling.
  sampled: boolean
  surfaceTemplate?: SurfaceTemplate | null
}

export interface ContactTemplateSurfaceTemplateInput {
  surfaceTemplateId: string
  sampled: boolean
}

export interface ContactTemplate {
  id: string
  name?: string | null
  // The contact template this one directly follows in a chain.
  previousContactTemplateId?: string | null
  // Missing in study versions published before a side could hold several
  // surfaces; read them with templateSideLinks.
  donorSurfaceTemplates?: ContactTemplateSurfaceTemplate[]
  recipientSurfaceTemplates?: ContactTemplateSurfaceTemplate[]
  // The first surface of each side, standing for the side's individual or item.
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
  // Each list replaces that side's surfaces; leave it out to keep them.
  donorSurfaceTemplates?: ContactTemplateSurfaceTemplateInput[]
  recipientSurfaceTemplates?: ContactTemplateSurfaceTemplateInput[]
  duration?: number | null
  pressureEstimateId?: string | null
  frictionAppliedEstimateId?: string | null
  contactArea?: number | null
  descriptionOfContact?: string | null
  activityCategoryId?: string | null
  conditionDuringContactId?: string | null
  scenarioIds?: string[]
}
