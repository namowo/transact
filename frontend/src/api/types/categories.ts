// Simple named lookup categories (id + name + description) shared by the
// scenario/contact/surface domain. All of these expose identical CRUD shape.
export interface NamedCategory {
  id: string
  name?: string | null
  description?: string | null
}

export interface NamedCategoryInput {
  name?: string | null
  description?: string | null
}

export interface SkinDiseaseCategory {
  id: string
  name?: string | null
  influenceOnSheddingPropensity?: boolean | null
  literature?: string | null
}

export interface SkinDiseaseCategoryInput {
  name?: string | null
  influenceOnSheddingPropensity?: boolean | null
  literature?: string | null
}

// Unlike other named categories, an item subcategory belongs to exactly one
// item category - the picker only offers subcategories once a category has
// been chosen, and new subcategories are always created under that category.
export interface ItemSubcategory {
  id: string
  name?: string | null
  description?: string | null
  itemCategoryId?: string | null
}

export interface ItemSubcategoryInput {
  name?: string | null
  description?: string | null
  itemCategoryId?: string | null
}

// Likewise, an item part belongs to exactly one item category - the picker
// only offers parts once an item (and thus its category) has been chosen,
// and new parts are always created under that category.
export interface ItemPartsCategory {
  id: string
  name?: string | null
  description?: string | null
  itemCategoryId?: string | null
}

export interface ItemPartsCategoryInput {
  name?: string | null
  description?: string | null
  itemCategoryId?: string | null
}

export interface TypeOfSwabCategory {
  id: string
  name?: string | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

// Shared by cutting/picking/scraping/tape/vacuum methods and type-of-swab, so
// supplier names/catalogue entries aren't duplicated per method.
export interface Supplier {
  id: string
  name?: string | null
  catalogueNumberOfSupplier?: string | null
  fullNameAsBySupplier?: string | null
}

export interface SupplierInput {
  name?: string | null
  catalogueNumberOfSupplier?: string | null
  fullNameAsBySupplier?: string | null
}

// A literature reference describing how shedding propensity was determined
// in a study, not a simple named category - it carries its own bibliography
// and methodology fields.
export interface DeterminationOfSheddingPropensityCategoryAuthor {
  id?: string
  title?: string | null
  firstName: string
  lastName: string
}

// A restriction prior to sampling or a shedder test, each with an optional
// duration in seconds.
export interface DeterminationOfSheddingPropensityCategoryRestriction {
  restrictionPriorToSamplingId: string
  duration?: number | null
  restrictionPriorToSampling?: NamedCategory | null
}

export interface DeterminationOfSheddingPropensityCategoryShedderTest {
  shedderTestId: string
  duration?: number | null
  shedderTest?: NamedCategory | null
}

export interface DeterminationOfSheddingPropensityCategory {
  id: string
  title?: string | null
  doi?: string | null
  authors?: DeterminationOfSheddingPropensityCategoryAuthor[]
  restrictions?: DeterminationOfSheddingPropensityCategoryRestriction[]
  monitoredTransferFactors?: NamedCategory[]
  numberOfParticipants?: number | null
  replicates?: number | null
  shedderTests?: DeterminationOfSheddingPropensityCategoryShedderTest[]
  classificationCriteriaId?: string | null
  classificationCriteria?: NamedCategory | null
  classificationSchemeId?: string | null
  classificationScheme?: NamedCategory | null
  classificationOutcome?: string | null
}

export interface DeterminationOfSheddingPropensityCategoryInput {
  title?: string | null
  doi?: string | null
  authors?: Omit<DeterminationOfSheddingPropensityCategoryAuthor, 'id'>[]
  restrictions?: { restrictionPriorToSamplingId: string; duration?: number | null }[]
  monitoredTransferFactorIds?: string[]
  numberOfParticipants?: number | null
  replicates?: number | null
  shedderTests?: { shedderTestId: string; duration?: number | null }[]
  classificationCriteriaId?: string | null
  classificationSchemeId?: string | null
  classificationOutcome?: string | null
}
