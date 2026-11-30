import type { ItemPartsCategory, NamedCategory } from './categories'
import type { Item } from './item'

export interface SurfaceTemplate {
  id: string
  locationOfBodyCategoryId?: string | null
  locationOfBodyCategory?: NamedCategory | null
  bodyPartConditionCategoryId?: string | null
  bodyPartConditionCategory?: NamedCategory | null
  itemId?: string | null
  item?: Item | null
  itemPartsCategoryId?: string | null
  itemPartsCategory?: ItemPartsCategory | null
  conditionOfItemPartCategoryId?: string | null
  conditionOfItemPartCategory?: NamedCategory | null
  surfaceMaterialCategoryId?: string | null
  surfaceMaterialCategory?: NamedCategory | null
  itemSurfaceMaterialCategoryId?: string | null
  itemSurfaceMaterialCategory?: NamedCategory | null
  sourceOfDnaCategoryIds?: string[]
  sourceOfDnaCategories?: NamedCategory[]
  photoPath?: string | null
  backgroundDna?: boolean | null
  prevalence?: boolean | null
  furtherDescriptionOfBackgroundAndPrevalence?: string | null
}

export interface SurfaceTemplateInput {
  locationOfBodyCategoryId?: string | null
  bodyPartConditionCategoryId?: string | null
  itemId?: string | null
  itemPartsCategoryId?: string | null
  conditionOfItemPartCategoryId?: string | null
  surfaceMaterialCategoryId?: string | null
  itemSurfaceMaterialCategoryId?: string | null
  sourceOfDnaCategoryIds?: string[]
  photoPath?: string | null
  backgroundDna?: boolean | null
  furtherDescriptionOfBackgroundAndPrevalence?: string | null
}
