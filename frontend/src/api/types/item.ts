import type { NamedCategory } from './categories'

export interface Item {
  id: string
  itemCategoryId?: string | null
  itemCategory?: NamedCategory | null
  itemSubcategoryId?: string | null
  itemSubcategory?: NamedCategory | null
  description?: string | null
  picturePath?: string | null
  studies?: { id: string }[]
  scenarioIds?: string[]
}

export interface ItemInput {
  itemCategoryId?: string | null
  itemSubcategoryId?: string | null
  description?: string | null
  picturePath?: string | null
  studyIds?: string[]
  scenarioIds?: string[]
}

export interface ItemGroup {
  label: string
  value: string | null
  items: Item[]
}
