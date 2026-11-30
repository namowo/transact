export type FieldType = 'string' | 'category' | 'number' | 'boolean' | 'date'

export type FilterOp =
  | 'eq'
  | 'neq'
  | 'in'
  | 'not_in'
  | 'contains'
  | 'gt'
  | 'gte'
  | 'lt'
  | 'lte'
  | 'between'
  | 'is_null'
  | 'not_null'

export interface CatalogTable {
  key: string
  label: string
  description: string
  // Tables that are joined along with this one.
  requires: string[]
  // Always joined: the row's own table and the path to its study.
  required: boolean
}

export interface CatalogField {
  key: string
  label: string
  group: string
  table: string
  type: FieldType
  description?: string | null
  unit?: string | null
}

export interface CatalogDataset {
  key: string
  label: string
  description: string
  defaultSort: string[]
  tables: CatalogTable[]
  fields: CatalogField[]
}

export interface Catalog {
  datasets: CatalogDataset[]
  operators: Record<FieldType, FilterOp[]>
}

export type FilterValue = string | number | boolean | null | (string | number | null)[]

export interface DataModelFilter {
  field: string
  op: FilterOp
  value?: FilterValue
}

export interface DataModelSort {
  field: string
  dir: 'asc' | 'desc'
}

export interface DataModelDefinition {
  dataset: string
  // Optional tables joined onto the rows. null: inferred from the fields
  // used (older models and share links).
  joins: string[] | null
  columns: string[]
  filters: DataModelFilter[]
  // null: all studies available to the viewer.
  studyIds: string[] | null
  sort: DataModelSort[]
}

// 'local' models live in this browser only (guests).
export type DataModelSource = 'preset' | 'public' | 'mine' | 'local'

export interface DataModel {
  id: string
  name: string
  description?: string | null
  definition: DataModelDefinition
  isPublic: boolean
  source: DataModelSource
  ownerName?: string | null
  createdAt?: string | null
  updatedAt?: string | null
}

export interface DataModelSave {
  name: string
  description?: string | null
  definition: DataModelDefinition
  isPublic?: boolean
}

export interface PreviewColumn {
  key: string
  label: string
  type: FieldType
  unit?: string | null
}

export interface DataModelPreview {
  columns: PreviewColumn[]
  rows: unknown[][]
  totalRows: number
  studyCount: number
}

export interface DownloadableStudy {
  id: string
  title: string
  year?: string | null
  laboratoryName?: string | null
  authors: string[]
  journal?: string | null
  doi?: string | null
  scenarioCount: number
  sampleCount: number
  // false for the viewer's own lab's unpublished or unchecked studies.
  published: boolean
}

export type ExportFormat = 'csv' | 'xlsx'
