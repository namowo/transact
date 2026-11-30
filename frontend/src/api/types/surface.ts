import type { ItemPartsCategory, NamedCategory } from './categories'
import type { Individual } from './individual'
import type { SurfaceTemplate } from './surfaceTemplate'

// An actual, realized instance of a SurfaceTemplate: it links back to the
// template it instantiates and carries the Individual (for Individual-kind
// templates) or overrides (for Item-kind templates) entered during data
// entry. A null override means the template's value applies.
export interface Surface {
  id: string
  surfaceTemplateId?: string | null
  surfaceTemplate?: SurfaceTemplate | null
  individualId?: string | null
  individual?: Individual | null
  locationOfBodyCategoryId?: string | null
  locationOfBodyCategory?: NamedCategory | null
  bodyPartConditionCategoryId?: string | null
  bodyPartConditionCategory?: NamedCategory | null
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
}

export interface SurfaceInput {
  surfaceTemplateId?: string | null
  individualId?: string | null
  locationOfBodyCategoryId?: string | null
  bodyPartConditionCategoryId?: string | null
  itemPartsCategoryId?: string | null
  conditionOfItemPartCategoryId?: string | null
  surfaceMaterialCategoryId?: string | null
  itemSurfaceMaterialCategoryId?: string | null
  sourceOfDnaCategoryIds?: string[]
}
