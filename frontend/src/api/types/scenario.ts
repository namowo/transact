import type { NamedCategory } from './categories'
import type { ContactTemplate } from './contactTemplate'
import type { Persistence } from './persistence'
import type { Study } from './study'

export interface Scenario {
  id: string
  name: string
  realistic?: boolean | null
  scenarioCategoryId?: string | null
  owningStudyId?: string | null
  scenarioCategory?: NamedCategory | null
  studies: Study[]
  contactTemplates: ContactTemplate[]
  persistencies: Persistence[]
}

export interface ScenarioInput {
  name?: string
  realistic?: boolean | null
  scenarioCategoryId?: string | null
  owningStudyId?: string | null
  studyIds?: string[]
  contactTemplateIds?: string[]
  persistenceIds?: string[]
}
