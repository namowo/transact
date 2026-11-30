import type {
  DeterminationOfSheddingPropensityCategory,
  NamedCategory,
  SkinDiseaseCategory,
} from './categories'

export interface Individual {
  id: string
  scenarioIds?: string[]
  studyId?: string | null
  name?: string | null
  sexId?: string | null
  sex?: NamedCategory | null
  age?: number | null
  dnaSheddingPropensityCategoryId?: string | null
  dnaSheddingPropensityCategory?: NamedCategory | null
  skinDiseaseCategoryId?: string | null
  skinDiseaseCategory?: SkinDiseaseCategory | null
  determinationOfSheddingPropensityCategoryId?: string | null
  determinationOfSheddingPropensityCategory?: DeterminationOfSheddingPropensityCategory | null
}

export interface IndividualInput {
  scenarioIds?: string[]
  studyId?: string | null
  name?: string | null
  sexId?: string | null
  age?: number | null
  dnaSheddingPropensityCategoryId?: string | null
  skinDiseaseCategoryId?: string | null
  determinationOfSheddingPropensityCategoryId?: string | null
}
