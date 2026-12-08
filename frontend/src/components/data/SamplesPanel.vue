<script setup lang="ts">
import { useConfirm } from '@/composables/useConfirm'
import { computed, nextTick, onMounted, ref, watch } from 'vue'
import { useForm } from 'vee-validate'
import * as yup from 'yup'
import EntitySelect from '@/components/scenarios/EntitySelect.vue'
import InlineCreatableSelect from '@/components/scenarios/InlineCreatableSelect.vue'
import ScenarioBadges from '@/components/data/ScenarioBadges.vue'
import SurfaceMultiSelect from './SurfaceMultiSelect.vue'
import { sortRows, useTableSort } from '@/composables/useTableSort'
import TableSortHint from '@/components/data/TableSortHint.vue'
import { downloadTextFile, parseCsv, parseNumber, toCsv, type DecimalSeparator } from './csv'
import { useToast } from '@nuxt/ui/composables'
import {
  templateName,
  contactSurfaces,
  contactSideSurfaces,
  isPlannedSampleSurface,
} from './contactTemplateLabel'
import {
  surfaceLabel,
  sampleSetLabel,
  extractionMethodLabel,
  samplingMethodLabel,
} from './sampleLabel'
import { sampleApi, sampleSetApi, samplingMethodApi, extractionMethodApi } from '@/api/methods'
import { useAuthStore } from '@/stores/auth'
import { useStudyReadOnly, useStudyVersion } from '@/composables/useStudyAccess'
import { useStudyMethods } from '@/composables/useStudyMethods'
import type {
  Contact,
  ContactTemplate,
  Sample,
  SampleInput,
  SampleSet,
  Scenario,
  SamplingMethod,
  ExtractionMethod,
  Surface,
} from '@/api/types'
import type { ContextMenuItem, DropdownMenuItem, TableColumn, TableRow } from '@nuxt/ui'
import { manualSorting, useTableView } from '@/composables/useTableView'
import { sortHeader } from '@/composables/tableColumns'
import TableFilterDrawer from '@/components/ui/TableFilterDrawer.vue'
import TablePagination from '@/components/ui/TablePagination.vue'
import TableLoadingSkeleton from '@/components/ui/TableLoadingSkeleton.vue'
import SelectionActionBar from '@/components/ui/SelectionActionBar.vue'
import SelectModeButton from '@/components/ui/SelectModeButton.vue'
import { useRowSelection } from '@/composables/useRowSelection'
import { useBulkDelete } from '@/composables/useBulkDelete'
import { useBulkUpdate } from '@/composables/useBulkUpdate'

const confirm = useConfirm()

const props = defineProps<{
  studyId: string
  contacts: Contact[]
  contactTemplates: ContactTemplate[]
  surfaceScenarios: Record<string, string[]>
  scenarios: Scenario[]
  exportName?: string
}>()

const emit = defineEmits<{
  'update:samples': [samples: Sample[]]
  'update:loading': [loading: boolean]
}>()

const readOnly = useStudyReadOnly()
const version = useStudyVersion()

const auth = useAuthStore()

const studySurfaces = computed<Surface[]>(() => {
  const bySurfaceId = new Map<string, Surface>()
  for (const contact of props.contacts) {
    for (const surface of contactSurfaces(contact)) bySurfaceId.set(surface.id, surface)
  }
  return Array.from(bySurfaceId.values())
})

const studySurfaceIds = computed(() => new Set(studySurfaces.value.map((s) => s.id)))

// Contact surfaces that already have a sample, as SurfaceMultiSelect keys.
const sampledKeys = computed(
  () => new Set(allSamples.value.map((sample) => `${sample.contactId}|${sample.surfaceId}`)),
)

const allSamples = ref<Sample[]>([])
const loading = ref(false)
const loadError = ref('')

const samples = computed(() =>
  allSamples.value.filter(
    (sample) => sample.surfaceId != null && studySurfaceIds.value.has(sample.surfaceId),
  ),
)

const sampleSets = ref<SampleSet[]>([])

// The column sort is saved per user (all studies). Ctrl/Cmd-click a header
// to sort by several columns.
const {
  multiSortMeta,
  sorting,
  isCustom: isCustomSort,
  resetSort,
} = useTableSort('samples', [
  { field: 'scenarioNames', order: 1 },
  { field: 'contactLabel', order: 1 },
  { field: 'surfaceLabel', order: 1 },
  { field: 'name', order: 1 },
])

// One table sorted by the user's column sort; the CSV download and the
// Results tab follow this same order.
const orderedSamples = computed(() =>
  sortRows(
    samples.value.map((sample) => ({
      ...sample,
      // Plain text fields so the columns can sort and filter on them.
      scenarioNames: sampleScenarioNames(sample).join(', '),
      contactLabel: contactLabelFor(sample.contactId),
      surfaceLabel: surfaceLabel(sample.surface),
      sampleSetLabel: sample.sampleSetId
        ? sampleSetLabel(sampleSets.value.find((set) => set.id === sample.sampleSetId))
        : null,
      samplingMethodLabel: samplingMethodLabel(sample.samplingMethod),
    })),
    multiSortMeta.value,
  ),
)

watch(orderedSamples, (value) => emit('update:samples', value), { immediate: true })
watch(loading, (value) => emit('update:loading', value))

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const [sampleResults, sampleSetResults] = await Promise.all([
      sampleApi.list({ studyId: props.studyId, version: version.value }),
      sampleSetApi.list({ studyId: props.studyId, version: version.value }),
    ])
    allSamples.value = sampleResults
    sampleSets.value = sampleSetResults
  } catch {
    loadError.value = 'Could not load samples. Please try again.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

type SampleRow = (typeof orderedSamples.value)[number]

const view = useTableView(orderedSamples, {
  searchFields: [
    'contactLabel',
    'surfaceLabel',
    'sampleSetLabel',
    'name',
    'scenarioNames',
    'samplingMethodLabel',
    'extractionMethod.extractionProtocol',
    'elutionVolume',
    'area',
  ],
  filters: {
    scenario: { field: 'scenarioNames' },
    extraction: { field: 'extractionMethod.extractionProtocol' },
    elutionVolume: { field: 'elutionVolume' },
    area: { field: 'area' },
  },
  sorting,
})

const selection = useRowSelection({
  pageRows: () => view.rows,
  matchingRows: () => view.filteredRows,
  getId: (sample: SampleRow) => sample.id,
  disabled: readOnly,
})

// Text cells may wrap; Nuxt UI keeps table cells on one line by default,
// which made long contact labels push the table wider than the screen.
const WRAP = 'whitespace-normal min-w-28 max-w-64'

// Columns the user can hide, remembered in this browser.
const HIDEABLE_COLUMNS: { id: string; label: string }[] = [
  { id: 'contactLabel', label: 'Taken from' },
  { id: 'sampleSetLabel', label: 'Sample set' },
  { id: 'name', label: 'Name' },
  { id: 'scenarioNames', label: 'Scenario' },
  { id: 'samplingMethodLabel', label: 'Methods' },
  { id: 'elutionVolume', label: 'Elution volume' },
  { id: 'area', label: 'Area' },
]
const COLUMN_VISIBILITY_KEY = 'transact.samples.columnVisibility'

function loadColumnVisibility(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(COLUMN_VISIBILITY_KEY) ?? '{}')
  } catch {
    return {}
  }
}

const columnVisibility = ref<Record<string, boolean>>(loadColumnVisibility())
watch(
  columnVisibility,
  (value) => {
    try {
      localStorage.setItem(COLUMN_VISIBILITY_KEY, JSON.stringify(value))
    } catch {
      // Storage unavailable: the choice just isn't remembered.
    }
  },
  { deep: true },
)

const columnMenuItems = computed<DropdownMenuItem[]>(() =>
  HIDEABLE_COLUMNS.map(({ id, label }) => ({
    label,
    type: 'checkbox' as const,
    checked: columnVisibility.value[id] !== false,
    onUpdateChecked: (checked: boolean) => {
      columnVisibility.value = { ...columnVisibility.value, [id]: checked }
    },
    // Keep the menu open to toggle several columns.
    onSelect: (event: Event) => event.preventDefault(),
  })),
)
const hiddenColumnCount = computed(
  () => HIDEABLE_COLUMNS.filter(({ id }) => columnVisibility.value[id] === false).length,
)

const columns = computed<TableColumn<SampleRow>[]>(() => [
  ...selection.columns.value,
  {
    // Contact and surface in one column (two lines) to keep the table narrow.
    id: 'contactLabel',
    accessorKey: 'contactLabel',
    header: sortHeader('Taken from', { multi: true }),
    meta: { class: { td: WRAP } },
  },
  {
    id: 'sampleSetLabel',
    accessorKey: 'sampleSetLabel',
    header: sortHeader('Sample set', { multi: true }),
    meta: { class: { td: WRAP } },
  },
  {
    id: 'name',
    accessorKey: 'name',
    header: sortHeader('Name', { multi: true }),
    meta: { class: { td: WRAP } },
  },
  {
    id: 'scenarioNames',
    accessorKey: 'scenarioNames',
    header: sortHeader('Scenario', { multi: true }),
    meta: { class: { td: WRAP } },
  },
  {
    // Sampling and extraction method in one column (two lines).
    id: 'samplingMethodLabel',
    accessorKey: 'samplingMethodLabel',
    header: sortHeader('Methods', { multi: true }),
    meta: { class: { td: WRAP } },
  },
  {
    id: 'elutionVolume',
    accessorKey: 'elutionVolume',
    header: sortHeader('Elution volume', { multi: true }),
  },
  { id: 'area', accessorKey: 'area', header: sortHeader('Area', { multi: true }) },
  ...(readOnly.value ? [] : [{ id: 'actions', header: '', meta: { class: { td: 'w-12' } } }]),
])

const detailColumns: TableColumn<DetailRow>[] = [
  { id: 'contact', header: 'Contact' },
  { id: 'surface', header: 'Surface' },
  { id: 'name', accessorKey: 'name', header: 'Name', meta: { class: { td: 'min-w-48' } } },
  {
    id: 'elutionVolume',
    accessorKey: 'elutionVolume',
    header: 'Elution volume (µL)',
    meta: { class: { td: 'min-w-40' } },
  },
  { id: 'area', accessorKey: 'area', header: 'Area (cm²)', meta: { class: { td: 'min-w-40' } } },
  { id: 'remove', header: '', meta: { class: { td: 'w-12' } } },
]

const allSamplingMethods = ref<SamplingMethod[]>([])
const allExtractionMethods = ref<ExtractionMethod[]>([])
const { ofStudyLaboratory, settingsLink } = useStudyMethods()
const samplingMethods = ofStudyLaboratory(allSamplingMethods, () =>
  allSamples.value.map((sample) => sample.samplingMethodId),
)
const extractionMethods = ofStudyLaboratory(allExtractionMethods, () =>
  allSamples.value.map((sample) => sample.extractionMethodId),
)

onMounted(async () => {
  ;[allSamplingMethods.value, allExtractionMethods.value] = await Promise.all([
    samplingMethodApi.list(),
    extractionMethodApi.list(),
  ])
})

function emptyForm(): SampleInput {
  return {
    name: null,
    studyId: props.studyId,
    sampleSetId: null,
    surfaceId: null,
    samplingMethodId: null,
    extractionMethodId: null,
    elutionVolume: null,
    area: null,
    experienceLevelOfSamplerId: null,
  }
}

const schema = yup.object({
  name: yup.string().nullable().defined(),
  studyId: yup.string().nullable().defined(),
  sampleSetId: yup.string().nullable().defined(),
  surfaceId: yup.string().nullable().defined(),
  samplingMethodId: yup.string().nullable().defined(),
  extractionMethodId: yup.string().nullable().defined(),
  elutionVolume: yup.number().nullable().min(0, 'Elution volume must be zero or greater.'),
  area: yup.number().nullable().min(0, 'Area must be zero or greater.'),
  experienceLevelOfSamplerId: yup.string().nullable().defined(),
})

const { defineField, errors, handleSubmit, resetForm } = useForm<SampleInput>({
  validationSchema: schema,
  initialValues: emptyForm(),
})

const [name] = defineField('name')
const [surfaceId] = defineField('surfaceId')
const [sampleSetId] = defineField('sampleSetId')
const [samplingMethodId] = defineField('samplingMethodId')
const [extractionMethodId] = defineField('extractionMethodId')
const [elutionVolume] = defineField('elutionVolume')
const [area] = defineField('area')

// Create mode: the selected contact surfaces ("<contact id>|<surface id>"), one sample each.
const surfaceIds = ref<string[]>([])

function contactLabelFor(contactId: string | null | undefined): string {
  const index = props.contacts.findIndex((contact) => contact.id === contactId)
  if (index === -1) return '—'
  const contact = props.contacts[index]!
  const template = props.contactTemplates.find((t) => t.id === contact.contactTemplateId)
  const base = contact.name || `Contact ${index + 1}`
  return template ? `${base} (${templateName(template)})` : base
}

function surfaceEntryLabel(surfaceId: string): string {
  return surfaceLabel(studySurfaces.value.find((s) => s.id === surfaceId))
}

// Name template for batch-created samples: {#} -> 1, 2, 3; {##} -> 01, 02;
// {###} -> 001, 002 ... (the number of #s is the minimum digit count).
const nameTemplate = ref('')
const templateInput = ref<{ inputRef?: HTMLInputElement | null } | null>(null)

// Inserts a placeholder at the cursor (or replaces the selection) in the name template.
function insertTemplateToken(token: string) {
  const input = templateInput.value?.inputRef
  const current = nameTemplate.value
  const start = input?.selectionStart ?? current.length
  const end = input?.selectionEnd ?? current.length
  nameTemplate.value = current.slice(0, start) + token + current.slice(end)
  const caret = start + token.length
  void nextTick(() => {
    input?.focus()
    input?.setSelectionRange(caret, caret)
  })
}

function applyNameTemplate(template: string, index: number): string {
  return template.replace(/\{(#+)\}/g, (_, hashes: string) =>
    String(index).padStart(hashes.length, '0'),
  )
}

// Sample names must be unique within the study (case-insensitive).
const normalizeName = (value: string | null | undefined) => (value ?? '').trim().toLowerCase()

const studySampleNames = computed(() =>
  allSamples.value.filter((sample) => sample.studyId === props.studyId),
)

function nameTaken(name: string | null | undefined, ignoreId: string | null = null): boolean {
  const wanted = normalizeName(name)
  if (!wanted) return false
  return studySampleNames.value.some(
    (sample) => sample.id !== ignoreId && normalizeName(sample.name) === wanted,
  )
}

// Continues the numbering of earlier batches: with "Sample 01" to "Sample 20"
// already recorded, the template "Sample {##}" starts at 21. The first
// placeholder in the template is the counter; the pattern is matched against
// existing names.
const templateStart = computed(() => {
  const template = nameTemplate.value.trim()
  if (!template || !/\{#+\}/.test(template)) return 1
  const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  let seenCounter = false
  const pattern = template
    .split(/(\{#+\})/)
    .map((part) => {
      if (!/^\{#+\}$/.test(part)) return escape(part)
      if (seenCounter) return '\\d+'
      seenCounter = true
      return '(\\d+)'
    })
    .join('')
  const regex = new RegExp(`^${pattern}$`, 'i')
  let highest = 0
  for (const sample of studySampleNames.value) {
    const match = regex.exec((sample.name ?? '').trim())
    if (match) highest = Math.max(highest, parseInt(match[1]!, 10))
  }
  return highest + 1
})

function generatedName(index: number): string | null {
  const template = nameTemplate.value.trim()
  return template ? applyNameTemplate(template, templateStart.value + index) : null
}

const dialogVisible = ref(false)
// Create mode runs in two steps inside one dialog: 1 = pick surfaces and
// shared settings, 2 = per-sample details. Nothing is saved until step 2.
const step = ref<1 | 2>(1)
const editingId = ref<string | null>(null)
const submitting = ref(false)
const submitError = ref('')

// Surfaces marked "To be sampled" in their contact template that have no
// sample yet, as selection keys for the create dialog.
const plannedSampleKeys = computed(() =>
  props.contacts.flatMap((contact) => {
    const template = props.contactTemplates.find((t) => t.id === contact.contactTemplateId)
    return (['donor', 'recipient'] as const).flatMap((side) =>
      contactSideSurfaces(contact, side)
        .filter((surface) => isPlannedSampleSurface(contact, template, side, surface.id))
        .map((surface) => `${contact.id}|${surface.id}`)
        .filter((key) => !sampledKeys.value.has(key)),
    )
  }),
)

// The create dialog with every planned, not yet sampled surface ticked.
async function openPlannedSamplesDialog() {
  const keys = plannedSampleKeys.value
  await openCreateDialog()
  surfaceIds.value = [...keys]
}

async function openCreateDialog() {
  editingId.value = null
  resetForm({ values: emptyForm() })
  surfaceIds.value = []
  nameTemplate.value = ''
  detailRows.value = []
  step.value = 1
  submitError.value = ''
  dialogVisible.value = true
  sampleSetId.value = await ensureDefaultSampleSet()
}

function openEditDialog(row: Sample) {
  editingId.value = row.id
  resetForm({
    values: {
      name: row.name ?? null,
      studyId: row.studyId ?? props.studyId,
      sampleSetId: row.sampleSetId ?? null,
      surfaceId: row.surfaceId ?? null,
      samplingMethodId: row.samplingMethodId ?? null,
      extractionMethodId: row.extractionMethodId ?? null,
      elutionVolume: row.elutionVolume ?? null,
      area: row.area ?? null,
      experienceLevelOfSamplerId: row.experienceLevelOfSamplerId ?? null,
    },
  })
  surfaceIds.value = []
  step.value = 1
  submitError.value = ''
  dialogVisible.value = true
}

const canSave = computed(() => (editingId.value === null ? surfaceIds.value.length > 0 : true))

const submitForm = handleSubmit(async (formValues) => {
  submitting.value = true
  submitError.value = ''
  try {
    if (editingId.value === null) {
      goToDetailsStep(formValues)
      return
    } else {
      if (nameTaken(formValues.name, editingId.value)) {
        submitError.value = 'This name is already used by another sample. Names must be unique.'
        return
      }
      const updated = await sampleApi.update(editingId.value, {
        ...formValues,
      })
      allSamples.value = allSamples.value.map((item) => (item.id === updated.id ? updated : item))
    }
    dialogVisible.value = false
  } catch {
    submitError.value = 'Could not save these samples. Please try again.'
  } finally {
    submitting.value = false
  }
})

// -- Step 2: per-sample details, then create the whole batch --

interface DetailRow {
  key: string
  contactId: string
  surfaceId: string
  name: string | null
  elutionVolume: number | null
  area: number | null
}

const detailRows = ref<DetailRow[]>([])
const sharedValues = ref<SampleInput | null>(null)
const bulkOpen = ref(false)
const bulkElutionVolume = ref<number | null>(null)
const bulkArea = ref<number | null>(null)

// Names that clash with an existing sample or appear twice in this batch.
const duplicateRowNames = computed(() => {
  const counts = new Map<string, number>()
  for (const row of detailRows.value) {
    const key = normalizeName(row.name)
    if (key) counts.set(key, (counts.get(key) ?? 0) + 1)
  }
  return new Set(
    detailRows.value
      .filter((row) => nameTaken(row.name) || (counts.get(normalizeName(row.name)) ?? 0) > 1)
      .map((row) => row.key),
  )
})

// Fills a value into every row; a field left empty is not touched.
function applyToAllRows() {
  for (const row of detailRows.value) {
    if (bulkElutionVolume.value != null && !Number.isNaN(bulkElutionVolume.value))
      row.elutionVolume = bulkElutionVolume.value
    if (bulkArea.value != null && !Number.isNaN(bulkArea.value)) row.area = bulkArea.value
  }
  bulkOpen.value = false
}

// Drops a sample from the batch and deselects its surface, so going back to
// step 1 shows the same selection.
function removeDetailRow(key: string) {
  detailRows.value = detailRows.value.filter((row) => row.key !== key)
  surfaceIds.value = surfaceIds.value.filter((id) => id !== key)
}

// Builds one row per selected surface. Rows for surfaces that stay selected
// keep what was already entered, so going back and forth loses nothing; names
// still following the template are regenerated if the order changed.
function goToDetailsStep(formValues: SampleInput) {
  sharedValues.value = formValues
  const existing = new Map(detailRows.value.map((row) => [row.key, row]))
  const rows: DetailRow[] = []
  surfaceIds.value.forEach((key) => {
    const [contactId, surfaceId] = key.split('|') as [string, string]
    const contact = props.contacts.find((c) => c.id === contactId)
    const surface = contact && contactSurfaces(contact).find((s) => s.id === surfaceId)
    if (!surface) return
    rows.push(
      existing.get(key) ?? {
        key,
        contactId,
        surfaceId: surface.id,
        name: generatedName(rows.length),
        elutionVolume: null,
        area: null,
      },
    )
  })
  detailRows.value = rows
  bulkElutionVolume.value = null
  bulkArea.value = null
  bulkOpen.value = false
  step.value = 2
}

async function createSamples() {
  if (!sharedValues.value) return
  submitting.value = true
  submitError.value = ''
  try {
    const created = await Promise.all(
      detailRows.value.map(({ contactId, surfaceId, name, elutionVolume, area }) =>
        sampleApi.create({
          ...sharedValues.value!,
          contactId,
          surfaceId,
          name: name?.trim() || null,
          elutionVolume: numberOrNull(elutionVolume),
          area: numberOrNull(area),
        }),
      ),
    )
    allSamples.value = [...allSamples.value, ...created]
    dialogVisible.value = false
  } catch {
    submitError.value = 'Could not create these samples. Please try again.'
  } finally {
    submitting.value = false
  }
}

// -- CSV round trip --
// Download the study's samples, edit the numeric values in a spreadsheet,
// and upload the file again. Rows are matched by their id column; only the
// elution volume and area are read back.

const toast = useToast()
const importing = ref(false)

// Columns: the id identifies the row and must stay untouched; the info_*
// columns only give context; name, volume and area are the editable ones.
const CSV_ID = 'id_do_not_edit'
const CSV_NAME = 'name'
const CSV_VOLUME = 'elution_volume_ul'
const CSV_AREA = 'area_cm2'
const CSV_HEADER = [
  CSV_ID,
  'info_scenario',
  'info_contact',
  'info_surface',
  'info_sample_set',
  CSV_NAME,
  CSV_VOLUME,
  CSV_AREA,
]

// A short explanation is shown before each download until the user opts out.
const CSV_HINT_KEY = 'transact.samples.csvHintDismissed'
const csvHintVisible = ref(false)
const csvHintDontShowAgain = ref(false)

function csvHintDismissed(): boolean {
  try {
    return localStorage.getItem(CSV_HINT_KEY) === '1'
  } catch {
    return false
  }
}

function onDownloadClick() {
  if (csvHintDismissed()) {
    downloadCsv()
    return
  }
  csvHintDontShowAgain.value = false
  csvHintVisible.value = true
}

function confirmCsvDownload() {
  if (csvHintDontShowAgain.value) {
    try {
      localStorage.setItem(CSV_HINT_KEY, '1')
    } catch {
      // Storage unavailable: the hint simply shows again next time.
    }
  }
  csvHintVisible.value = false
  downloadCsv()
}

// Scenarios of the contact the sample belongs to (via its template); samples
// without a contact fall back to the scenarios of their surface.
function sampleScenarioNames(sample: Sample): string[] {
  const contact = props.contacts.find((c) => c.id === sample.contactId)
  if (contact) {
    return props.scenarios
      .filter((s) => s.contactTemplates.some((t) => t.id === contact.contactTemplateId))
      .map((s) => s.name)
  }
  return props.surfaceScenarios[sample.surfaceId ?? ''] ?? []
}

// `selected`: export only these rows (from the selection bar), without
// continuing to the upload step of the round trip.
function downloadCsv(selected?: SampleRow[]) {
  const rows = (selected ?? orderedSamples.value).map((sample) => [
    sample.id,
    sampleScenarioNames(sample).join('; '),
    contactLabelFor(sample.contactId),
    surfaceLabel(sample.surface),
    sample.sampleSetLabel ?? '—',
    sample.name,
    sample.elutionVolume,
    sample.area,
  ])
  const date = new Date().toISOString().slice(0, 10)
  const prefix = props.exportName ? `${props.exportName}_` : ''
  // CSV files always use a point as decimal separator, whatever the profile's number format.
  downloadTextFile(`${prefix}samples_${date}.csv`, toCsv([CSV_HEADER, ...rows]))
  if (selected) return
  // The next step of the round trip: edit the file, then upload it here.
  openImportDialog()
}

const importDialogVisible = ref(false)
const pendingCsvFile = ref<File | null>(null)
const decimalSeparator = ref<DecimalSeparator>(auth.decimalSeparator)

const decimalOptions = [
  { value: '.', label: 'Point', description: 'Example: 1.5' },
  { value: ',', label: 'Comma', description: 'Example: 1,5' },
]
function openImportDialog() {
  pendingCsvFile.value = null
  decimalSeparator.value = auth.decimalSeparator
  importDialogVisible.value = true
}

async function importCsv() {
  const file = pendingCsvFile.value
  if (!file) return
  const decimal = decimalSeparator.value
  importDialogVisible.value = false
  importing.value = true
  try {
    const table = parseCsv(await file.text())
    const header = (table[0] ?? []).map((cell) => cell.trim().toLowerCase())
    // "id" is accepted for files exported before the column was renamed.
    const idCol = header.includes(CSV_ID) ? header.indexOf(CSV_ID) : header.indexOf('id')
    const nameCol = header.indexOf(CSV_NAME)
    const volumeCol = header.indexOf(CSV_VOLUME)
    const areaCol = header.indexOf(CSV_AREA)
    if (idCol === -1 || (nameCol === -1 && volumeCol === -1 && areaCol === -1)) {
      toast.add({
        color: 'error',
        title: 'Unrecognized CSV',
        description: `Use a file downloaded from this table: it needs the columns ${CSV_ID} and at least one of ${CSV_NAME}, ${CSV_VOLUME}, ${CSV_AREA}.`,
      })
      return
    }

    const byId = new Map(samples.value.map((sample) => [sample.id, sample]))
    const changes: {
      sample: Sample
      name: string | null
      elutionVolume: number | null
      area: number | null
    }[] = []
    const problems: string[] = []
    const seenIds = new Set<string>()
    table.slice(1).forEach((cells, index) => {
      const line = index + 2
      const id = (cells[idCol] ?? '').trim()
      const sample = byId.get(id)
      if (!sample) {
        problems.push(`line ${line}: unknown id`)
        return
      }
      if (seenIds.has(id)) {
        problems.push(`line ${line}: id appears more than once`)
        return
      }
      seenIds.add(id)
      const name = nameCol === -1 ? (sample.name ?? null) : (cells[nameCol] ?? '').trim() || null
      const volume =
        volumeCol === -1
          ? (sample.elutionVolume ?? null)
          : parseNumber(cells[volumeCol] ?? '', decimal)
      const area =
        areaCol === -1 ? (sample.area ?? null) : parseNumber(cells[areaCol] ?? '', decimal)
      if (
        (volume !== null && (Number.isNaN(volume) || volume < 0)) ||
        (area !== null && (Number.isNaN(area) || area < 0))
      ) {
        const bad = [
          volumeCol !== -1 && !(volume === null || (!Number.isNaN(volume) && volume >= 0))
            ? `${CSV_VOLUME} ${JSON.stringify(cells[volumeCol])}`
            : '',
          areaCol !== -1 && !(area === null || (!Number.isNaN(area) && area >= 0))
            ? `${CSV_AREA} ${JSON.stringify(cells[areaCol])}`
            : '',
        ]
          .filter(Boolean)
          .join(', ')
        problems.push(
          `line ${line}: ${bad} is not a number of zero or more written with a "${decimal}" decimal separator (choose the other one in the upload dialog if the file uses it)`,
        )
        return
      }
      if (
        name !== (sample.name ?? null) ||
        volume !== (sample.elutionVolume ?? null) ||
        area !== (sample.area ?? null)
      ) {
        changes.push({ sample, name, elutionVolume: volume, area })
      }
    })

    // Names must stay unique across the whole study once the changes are applied.
    if (!problems.length) {
      const finalNames = new Map(
        studySampleNames.value.map((sample) => [sample.id, sample.name ?? null]),
      )
      for (const change of changes) finalNames.set(change.sample.id, change.name)
      const owners = new Map<string, number>()
      for (const name of finalNames.values()) {
        const key = normalizeName(name)
        if (key) owners.set(key, (owners.get(key) ?? 0) + 1)
      }
      for (const change of changes) {
        if ((owners.get(normalizeName(change.name)) ?? 0) > 1) {
          problems.push(`name "${change.name}" would not be unique`)
        }
      }
    }

    if (problems.length) {
      toast.add({
        color: 'error',
        title: 'Nothing imported',
        description: `${problems.length} problem${problems.length === 1 ? '' : 's'}: ${problems.slice(0, 5).join('; ')}${problems.length > 5 ? ' …' : ''}`,
        duration: 10000,
      })
      return
    }

    const updated = await Promise.all(
      changes.map(({ sample, name, elutionVolume, area }) =>
        sampleApi.update(sample.id, {
          name,
          studyId: sample.studyId ?? null,
          sampleSetId: sample.sampleSetId ?? null,
          contactId: sample.contactId ?? null,
          surfaceId: sample.surfaceId ?? null,
          samplingMethodId: sample.samplingMethodId ?? null,
          extractionMethodId: sample.extractionMethodId ?? null,
          experienceLevelOfSamplerId: sample.experienceLevelOfSamplerId ?? null,
          elutionVolume,
          area,
        }),
      ),
    )
    const updatedById = new Map(updated.map((sample) => [sample.id, sample]))
    allSamples.value = allSamples.value.map((item) => updatedById.get(item.id) ?? item)
    toast.add({
      color: 'success',
      title: changes.length
        ? `Updated ${changes.length} sample${changes.length === 1 ? '' : 's'}`
        : 'No changes found',
    })
  } catch {
    toast.add({
      color: 'error',
      title: 'Import failed',
      description: 'Could not read or save this file. Please try again.',
    })
  } finally {
    importing.value = false
  }
}

// -- Inline edit mode for the table --
// Name, elution volume and area become inputs on every row; each value is
// saved when its input loses focus.

const editMode = ref(false)
const savingSampleIds = ref<Set<string>>(new Set())

async function saveSampleField(
  row: Sample,
  patch: Partial<Pick<SampleInput, 'name' | 'elutionVolume' | 'area'>>,
) {
  const next = { ...row, ...patch }
  if (patch.name !== undefined && nameTaken(patch.name, row.id)) {
    loadError.value = `The name "${patch.name}" is already used by another sample. Names must be unique.`
    return
  }
  loadError.value = ''
  if (next.name === row.name && next.elutionVolume === row.elutionVolume && next.area === row.area)
    return
  savingSampleIds.value = new Set(savingSampleIds.value).add(row.id)
  try {
    const updated = await sampleApi.update(row.id, {
      name: next.name ?? null,
      studyId: row.studyId ?? null,
      sampleSetId: row.sampleSetId ?? null,
      contactId: row.contactId ?? null,
      surfaceId: row.surfaceId ?? null,
      samplingMethodId: row.samplingMethodId ?? null,
      extractionMethodId: row.extractionMethodId ?? null,
      experienceLevelOfSamplerId: row.experienceLevelOfSamplerId ?? null,
      elutionVolume: next.elutionVolume ?? null,
      area: next.area ?? null,
    })
    allSamples.value = allSamples.value.map((item) => (item.id === updated.id ? updated : item))
  } catch {
    loadError.value = 'Could not save this change. Please try again.'
  } finally {
    const after = new Set(savingSampleIds.value)
    after.delete(row.id)
    savingSampleIds.value = after
  }
}

const numberOrNull = (value: number | null | undefined) =>
  value == null || Number.isNaN(value) ? null : value

async function deleteRow(row: Sample) {
  if (!(await confirm.askDelete('this sample', 'Delete sample'))) return
  try {
    await sampleApi.delete(row.id)
    allSamples.value = allSamples.value.filter((item) => item.id !== row.id)
  } catch {
    loadError.value = 'Could not delete this sample. Please try again.'
  }
}

const bulkDelete = useBulkDelete({
  noun: ['sample', 'samples'],
  getId: (sample: Sample) => sample.id,
  remove: (sample) => sampleApi.delete(sample.id),
  onRemoved: (ids) => (allSamples.value = allSamples.value.filter((s) => !ids.has(s.id))),
  note: 'Results recorded for them are kept but no longer linked to a sample.',
})

// -- Bulk edit (selection bar) --
// Sets the filled-in fields on every selected sample; fields left empty are
// not changed.

const bulkUpdate = useBulkUpdate()
const bulkEditOpen = ref(false)
const bulkSampleSetId = ref<string | null>(null)
const bulkSamplingMethodId = ref<string | null>(null)
const bulkExtractionMethodId = ref<string | null>(null)
const bulkEditElutionVolume = ref<number | null>(null)
const bulkAreaValue = ref<number | null>(null)

function openBulkEdit() {
  bulkSampleSetId.value = null
  bulkSamplingMethodId.value = null
  bulkExtractionMethodId.value = null
  bulkEditElutionVolume.value = null
  bulkAreaValue.value = null
  bulkEditOpen.value = true
}

const bulkPatch = computed<Partial<SampleInput>>(() => {
  const patch: Partial<SampleInput> = {}
  if (bulkSampleSetId.value) patch.sampleSetId = bulkSampleSetId.value
  if (bulkSamplingMethodId.value) patch.samplingMethodId = bulkSamplingMethodId.value
  if (bulkExtractionMethodId.value) patch.extractionMethodId = bulkExtractionMethodId.value
  const volume = numberOrNull(bulkEditElutionVolume.value)
  if (volume != null) patch.elutionVolume = volume
  const area = numberOrNull(bulkAreaValue.value)
  if (area != null) patch.area = area
  return patch
})

async function applyBulkEdit() {
  const patch = bulkPatch.value
  const updated = await bulkUpdate.run(
    selection.selectedRows.value,
    (sample) => sampleApi.update(sample.id, patch),
    'samples',
  )
  const byId = new Map(updated.map((sample) => [sample.id, sample]))
  allSamples.value = allSamples.value.map((sample) => byId.get(sample.id) ?? sample)
  bulkEditOpen.value = false
}

// -- Row menu (the ⋮ button and right-click) --

function menuItems(sample: Sample): ContextMenuItem[] {
  return [
    { label: 'Edit', icon: 'i-lucide-pencil', onSelect: () => openEditDialog(sample) },
    {
      label: 'Delete',
      icon: 'i-lucide-trash-2',
      color: 'error',
      onSelect: () => void deleteRow(sample),
    },
  ]
}

// The right-clicked row's menu.
const contextMenuItems = ref<ContextMenuItem[]>([])

function onRowContextMenu(_event: Event, row: TableRow<SampleRow>) {
  contextMenuItems.value = readOnly.value ? [] : menuItems(row.original)
}

async function createSampleSet(name: string) {
  return sampleSetApi.create({ name: name || null })
}

// Pre-fills the sample set field with the user's own laboratory name so
// it's never left pointing at someone else's set by accident, while still
// letting them pick or create a different one.
const defaultSampleSetName = computed(() => auth.user?.laboratory?.laboratoryName ?? null)

async function ensureDefaultSampleSet(): Promise<string | null> {
  const name = defaultSampleSetName.value
  if (!name) return null
  const existing = sampleSets.value.find((set) => set.name === name)
  if (existing) return existing.id
  const created = await createSampleSet(name)
  onSampleSetCreated(created)
  return created.id
}

function onSampleSetCreated(created: { id: string; name?: string | null }) {
  sampleSets.value = [...sampleSets.value, created as SampleSet]
}
</script>

<template>
  <div class="flex flex-col gap-6" data-tour="samples-panel">
    <div class="flex items-center justify-between">
      <p class="text-sm text-surface-500 dark:text-surface-400">
        Samples recovered from this study's actual contacts' surfaces.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <UButton
          v-if="!readOnly && plannedSampleKeys.length"
          :label="`Add planned samples (${plannedSampleKeys.length})`"
          icon="i-lucide-test-tube"
          @click="openPlannedSamplesDialog"
        />
        <UButton
          v-if="!readOnly"
          data-tour="add-sample"
          label="Add sample"
          icon="i-lucide-plus"
          variant="outline"
          :disabled="!studySurfaces.length"
          @click="openCreateDialog"
        />
      </div>
    </div>

    <UAlert
      v-if="!studySurfaces.length && !readOnly"
      color="info"
      variant="outline"
      description="Add an actual contact before recording samples."
    />

    <UAlert v-if="loadError" color="error" variant="outline" :description="loadError" />

    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <div class="flex flex-wrap gap-2">
          <UButton
            type="button"
            icon="i-lucide-arrow-up-down"
            label="Reset sort"
            variant="outline"
            size="sm"
            :disabled="!isCustomSort"
            @click="resetSort()"
          />
          <UButton
            v-if="!readOnly"
            type="button"
            :label="editMode ? 'Done' : 'Edit values'"
            :icon="editMode ? 'i-lucide-check' : 'i-lucide-pencil'"
            :variant="editMode ? 'solid' : 'outline'"
            size="sm"
            :disabled="!samples.length"
            @click="editMode = !editMode"
          />
          <div
            class="flex items-center gap-2 border border-default rounded-md px-2 py-1"
            data-tour="samples-csv"
          >
            <span class="text-xs font-medium text-muted">CSV</span>
            <UButton
              type="button"
              label="Download"
              icon="i-lucide-download"
              variant="outline"
              size="sm"
              :disabled="!samples.length"
              @click="onDownloadClick"
            />
            <UButton
              v-if="!readOnly"
              type="button"
              label="Upload"
              icon="i-lucide-upload"
              variant="outline"
              size="sm"
              :loading="importing"
              :disabled="!samples.length"
              @click="openImportDialog"
            />
          </div>
        </div>
        <div class="flex items-center gap-2">
          <UInput
            v-model="view.search"
            icon="i-lucide-search"
            placeholder="Keyword Search"
            class="w-full sm:w-64"
          />
          <UDropdownMenu :items="columnMenuItems" :content="{ align: 'end' }">
            <UButton
              :label="hiddenColumnCount ? `Columns (${hiddenColumnCount} hidden)` : 'Columns'"
              icon="i-lucide-columns-3"
              color="neutral"
              variant="outline"
            />
          </UDropdownMenu>
          <SelectModeButton v-if="!readOnly" v-model="selection.active.value" />
          <TableFilterDrawer :active-count="view.activeFilterCount" @reset="view.resetFilters()">
            <UFormField label="Scenario">
              <UInput
                v-model="view.filters.scenario"
                placeholder="Search by scenario"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Extraction method">
              <UInput
                v-model="view.filters.extraction"
                placeholder="Search by extraction method"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Elution volume">
              <UInput
                v-model="view.filters.elutionVolume"
                placeholder="Search by elution volume"
                class="w-full"
              />
            </UFormField>
            <UFormField label="Area">
              <UInput v-model="view.filters.area" placeholder="Search by area" class="w-full" />
            </UFormField>
          </TableFilterDrawer>
        </div>
      </div>
      <TableSortHint />

      <UAlert
        v-if="!loading && !orderedSamples.length"
        color="neutral"
        variant="outline"
        description="No samples yet."
      />

      <template v-else>
        <UContextMenu :items="contextMenuItems" :disabled="readOnly">
          <UTable
            v-model:sorting="view.sorting"
            :sorting-options="manualSorting"
            :data="view.rows"
            :columns="columns"
            :loading="loading"
            v-model:column-visibility="columnVisibility"
            :get-row-id="(sample: SampleRow) => sample.id"
            :on-contextmenu="onRowContextMenu"
          >
            <template #loading>
              <TableLoadingSkeleton />
            </template>

            <template #sampleSetLabel-cell="{ row }">{{
              row.original.sampleSetLabel ?? '—'
            }}</template>
            <template #name-cell="{ row: { original: data } }">
              <UInput
                v-if="editMode"
                :model-value="data.name ?? ''"
                placeholder="Optional"
                class="w-full"
                @change="
                  (event: Event) =>
                    saveSampleField(data, {
                      name: (event.target as HTMLInputElement).value.trim() || null,
                    })
                "
              />
              <template v-else>{{ data.name || '—' }}</template>
            </template>
            <template #scenarioNames-cell="{ row }"
              ><ScenarioBadges :names="sampleScenarioNames(row.original)"
            /></template>
            <template #contactLabel-cell="{ row: { original: data } }">
              <div class="flex flex-col">
                <span>{{ data.contactLabel }}</span>
                <span class="text-muted">{{ data.surfaceLabel }}</span>
              </div>
            </template>
            <template #samplingMethodLabel-cell="{ row: { original: data } }">
              <div class="flex flex-col">
                <span>{{ data.samplingMethodLabel }}</span>
                <span class="text-muted">{{ extractionMethodLabel(data.extractionMethod) }}</span>
              </div>
            </template>
            <template #elutionVolume-cell="{ row: { original: data } }">
              <UInputNumber
                :min="0"
                :step="0.1"
                :step-snapping="false"
                :format-options="{ maximumFractionDigits: 6 }"
                v-if="editMode"
                :model-value="data.elutionVolume ?? undefined"
                orientation="vertical"
                class="w-full min-w-32"
                @update:model-value="
                  (value: number | null) =>
                    saveSampleField(data, { elutionVolume: numberOrNull(value) })
                "
              />
              <template v-else>{{
                data.elutionVolume != null ? auth.formatNumber(data.elutionVolume) : '—'
              }}</template>
            </template>
            <template #area-cell="{ row: { original: data } }">
              <UInputNumber
                :min="0"
                :step="0.1"
                :step-snapping="false"
                :format-options="{ maximumFractionDigits: 6 }"
                v-if="editMode"
                :model-value="data.area ?? undefined"
                orientation="vertical"
                class="w-full min-w-32"
                @update:model-value="
                  (value: number | null) => saveSampleField(data, { area: numberOrNull(value) })
                "
              />
              <template v-else>{{
                data.area != null ? auth.formatNumber(data.area) : '—'
              }}</template>
            </template>
            <template #actions-cell="{ row: { original: data } }">
              <UDropdownMenu :items="menuItems(data)" :content="{ align: 'end' }">
                <UButton
                  icon="i-lucide-more-vertical"
                  color="neutral"
                  variant="ghost"
                  square
                  aria-label="Sample options"
                />
              </UDropdownMenu>
            </template>
          </UTable>
        </UContextMenu>
        <TablePagination
          v-model:page="view.page"
          v-model:page-size="view.pageSize"
          :total="view.total"
        />
        <SelectionActionBar
          :active="selection.active.value"
          :count="selection.count.value"
          :total="selection.total.value"
          :all-selected="selection.allSelected.value"
          :noun="['sample', 'samples']"
          @select-all="selection.selectAll"
          @clear="selection.clear"
          @done="selection.active.value = false"
        >
          <UButton
            label="Edit"
            icon="i-lucide-pencil"
            color="neutral"
            variant="soft"
            size="sm"
            :disabled="!selection.count.value"
            @click="openBulkEdit"
          />
          <UButton
            label="Export CSV"
            icon="i-lucide-download"
            color="neutral"
            variant="soft"
            size="sm"
            :disabled="!selection.count.value"
            @click="downloadCsv(selection.selectedRows.value)"
          />
          <UButton
            label="Delete"
            icon="i-lucide-trash-2"
            color="error"
            variant="soft"
            size="sm"
            :loading="bulkDelete.deleting.value"
            :disabled="!selection.count.value"
            @click="bulkDelete.confirmDelete(selection.selectedRows.value)"
          />
        </SelectionActionBar>
        <UModal
          v-model:open="bulkEditOpen"
          :title="`Edit ${selection.count.value} ${selection.count.value === 1 ? 'sample' : 'samples'}`"
          description="Fill in what should change; fields left empty stay as they are on each sample."
          :ui="{ footer: 'justify-end' }"
        >
          <template #body>
            <div class="flex flex-col gap-4">
              <UFormField label="Sample set">
                <InlineCreatableSelect
                  v-model="bulkSampleSetId"
                  :options="sampleSets.map((s) => ({ id: s.id, name: sampleSetLabel(s) }))"
                  :create="createSampleSet"
                  @created="onSampleSetCreated"
                />
              </UFormField>
              <EntitySelect
                v-model="bulkSamplingMethodId"
                label="Sampling method"
                :options="samplingMethods"
                :option-label="samplingMethodLabel"
              />
              <EntitySelect
                v-model="bulkExtractionMethodId"
                label="Extraction method"
                :options="extractionMethods"
                :option-label="extractionMethodLabel"
              />
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <UFormField label="Elution volume (µL)">
                  <UInputNumber
                    v-model="bulkEditElutionVolume"
                    :min="0"
                    :step="0.1"
                    :step-snapping="false"
                    class="w-full"
                  />
                </UFormField>
                <UFormField label="Area (cm²)">
                  <UInputNumber
                    v-model="bulkAreaValue"
                    :min="0"
                    :step="0.1"
                    :step-snapping="false"
                    class="w-full"
                  />
                </UFormField>
              </div>
            </div>
          </template>
          <template #footer>
            <UButton label="Cancel" color="neutral" variant="ghost" @click="bulkEditOpen = false" />
            <UButton
              label="Apply"
              icon="i-lucide-check"
              :loading="bulkUpdate.running.value"
              :disabled="!Object.keys(bulkPatch).length"
              @click="applyBulkEdit"
            />
          </template>
        </UModal>
      </template>
    </div>

    <UModal
      v-model:open="dialogVisible"
      :title="
        editingId !== null
          ? 'Edit sample'
          : step === 1
            ? 'Add sample - step 1 of 2'
            : `Add sample - step 2 of 2: details for ${detailRows.length} new sample${detailRows.length === 1 ? '' : 's'}`
      "
      :ui="{ content: 'max-w-5xl', footer: 'justify-end' }"
    >
      <template #body>
        <div v-if="step === 1" class="flex flex-col gap-4" data-tour="sample-dialog">
          <UFormField
            v-if="editingId === null"
            label="Surfaces"
            hint="One sample is created per selected surface"
          >
            <SurfaceMultiSelect
              v-model="surfaceIds"
              :study-id="props.studyId"
              :contacts="props.contacts"
              :contact-templates="contactTemplates"
              :scenarios="scenarios"
              :sampled-keys="sampledKeys"
            />
          </UFormField>
          <template v-else>
            <EntitySelect
              v-model="surfaceId"
              label="Surface"
              :options="studySurfaces"
              :option-label="surfaceLabel"
              :error="errors.surfaceId"
            />
            <UFormField
              label="Internal name"
              hint="Optional - helps tell otherwise identical samples apart"
            >
              <UInput v-model="name" class="w-full" />
            </UFormField>
          </template>
          <UFormField label="Sample set" hint="Optional">
            <InlineCreatableSelect
              v-model="sampleSetId"
              :options="sampleSets.map((s) => ({ id: s.id, name: sampleSetLabel(s) }))"
              :create="createSampleSet"
              @created="onSampleSetCreated"
            />
          </UFormField>
          <EntitySelect
            v-model="samplingMethodId"
            label="Sampling method"
            :options="samplingMethods"
            :option-label="samplingMethodLabel"
          />
          <p
            v-if="!samplingMethods.length"
            class="text-sm text-surface-500 dark:text-surface-400 -mt-2"
          >
            No sampling methods yet. Add one under
            <RouterLink
              :to="settingsLink('settings-methods-sampling')"
              class="underline"
              target="_blank"
            >
              Settings → Methods → Sampling </RouterLink
            >.
          </p>
          <EntitySelect
            v-model="extractionMethodId"
            label="Extraction method"
            :options="extractionMethods"
            :option-label="extractionMethodLabel"
          />
          <p
            v-if="!extractionMethods.length"
            class="text-sm text-surface-500 dark:text-surface-400 -mt-2"
          >
            No extraction methods yet. Add one under
            <RouterLink
              :to="settingsLink('settings-methods-extraction')"
              class="underline"
              target="_blank"
            >
              Settings → Methods → Extraction </RouterLink
            >.
          </p>
          <template v-if="editingId === null">
            <UFormField
              label="Name template"
              hint="Optional - you can adjust each name in the next step"
            >
              <div class="flex flex-wrap items-center gap-2 mb-2">
                <span class="text-sm text-surface-500 dark:text-surface-400">Insert counter:</span>
                <UButton
                  v-for="token in [
                    { token: '{#}', example: '1, 2, 3 …' },
                    { token: '{##}', example: '01, 02, 03 …' },
                    { token: '{###}', example: '001, 002, 003 …' },
                  ]"
                  :key="token.token"
                  type="button"
                  size="xs"
                  color="primary"
                  variant="soft"
                  icon="i-lucide-plus"
                  :label="token.token"
                  :title="`Click to insert: ${token.example}`"
                  @click="insertTemplateToken(token.token)"
                />
              </div>
              <UInput
                ref="templateInput"
                v-model="nameTemplate"
                placeholder="e.g. Sample {##}"
                class="w-full"
              />
              <template #help>
                Samples are numbered in the order of the selected surfaces:
                <code>{#}</code> gives 1, 2, 3 …, <code>{##}</code> gives 01, 02, 03 …,
                <code>{###}</code> gives 001, 002, 003 …
              </template>
            </UFormField>
          </template>
          <template v-else>
            <UFormField label="Elution volume" :error="errors.elutionVolume">
              <UFieldGroup>
                <UInputNumber
                  :min="0"
                  :step="0.1"
                  :step-snapping="false"
                  :format-options="{ maximumFractionDigits: 6 }"
                  v-model="elutionVolume"
                  orientation="vertical"
                  class="w-full"
                />
                <UBadge color="neutral" variant="outline" size="lg" label="µL" />
              </UFieldGroup>
            </UFormField>
            <UFormField label="Area" :error="errors.area">
              <UFieldGroup>
                <UInputNumber
                  :min="0"
                  :step="0.1"
                  :step-snapping="false"
                  :format-options="{ maximumFractionDigits: 6 }"
                  v-model="area"
                  orientation="vertical"
                  class="w-full"
                />
                <UBadge color="neutral" variant="outline" size="lg" label="cm²" />
              </UFieldGroup>
            </UFormField>
          </template>

          <UAlert v-if="submitError" color="error" variant="outline" :description="submitError" />
        </div>
        <div v-else class="flex flex-col gap-3" data-tour="sample-dialog">
          <p class="text-sm text-surface-500 dark:text-surface-400">
            Add a name, elution volume and area for each sample, or leave them empty and fill them
            in later. Nothing is saved until you click Create.
          </p>
          <div class="flex justify-end">
            <UButton
              type="button"
              :label="bulkOpen ? 'Hide set for all' : 'Set values for all'"
              :icon="bulkOpen ? 'i-lucide-chevron-up' : 'i-lucide-list-checks'"
              variant="outline"
              size="sm"
              @click="bulkOpen = !bulkOpen"
            />
          </div>
          <div
            v-if="bulkOpen"
            class="flex flex-wrap items-end gap-3 border border-default rounded-md p-3"
          >
            <UFormField label="Set elution volume for all" class="flex-1 min-w-48">
              <UFieldGroup class="w-full">
                <UInputNumber
                  :min="0"
                  :step="0.1"
                  :step-snapping="false"
                  :format-options="{ maximumFractionDigits: 6 }"
                  v-model="bulkElutionVolume"
                  orientation="vertical"
                  class="w-full"
                />
                <UBadge color="neutral" variant="outline" size="lg" label="µL" />
              </UFieldGroup>
            </UFormField>
            <UFormField label="Set area for all" class="flex-1 min-w-48">
              <UFieldGroup class="w-full">
                <UInputNumber
                  :min="0"
                  :step="0.1"
                  :step-snapping="false"
                  :format-options="{ maximumFractionDigits: 6 }"
                  v-model="bulkArea"
                  orientation="vertical"
                  class="w-full"
                />
                <UBadge color="neutral" variant="outline" size="lg" label="cm²" />
              </UFieldGroup>
            </UFormField>
            <UButton
              label="Apply to all"
              icon="i-lucide-copy-check"
              variant="outline"
              :disabled="bulkElutionVolume == null && bulkArea == null"
              @click="applyToAllRows"
            />
          </div>

          <UTable
            :data="detailRows"
            :columns="detailColumns"
            :get-row-id="(row: DetailRow) => row.key"
            sticky
            class="max-h-112"
          >
            <template #contact-cell="{ row }">{{
              contactLabelFor(row.original.contactId)
            }}</template>
            <template #surface-cell="{ row }">{{
              surfaceEntryLabel(row.original.surfaceId)
            }}</template>
            <template #name-cell="{ row: { original: data } }">
              <UInput
                v-model="data.name"
                placeholder="Optional"
                class="w-full"
                :color="duplicateRowNames.has(data.key) ? 'error' : undefined"
                :highlight="duplicateRowNames.has(data.key)"
              />
            </template>
            <template #elutionVolume-cell="{ row: { original: data } }">
              <UInputNumber
                :min="0"
                :step="0.1"
                :step-snapping="false"
                :format-options="{ maximumFractionDigits: 6 }"
                v-model="data.elutionVolume"
                orientation="vertical"
                class="w-full"
              />
            </template>
            <template #area-cell="{ row: { original: data } }">
              <UInputNumber
                :min="0"
                :step="0.1"
                :step-snapping="false"
                :format-options="{ maximumFractionDigits: 6 }"
                v-model="data.area"
                orientation="vertical"
                class="w-full"
              />
            </template>
            <template #remove-cell="{ row }">
              <UButton
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                size="sm"
                aria-label="Remove this sample"
                title="Remove this sample"
                @click="removeDetailRow(row.original.key)"
              />
            </template>
          </UTable>
          <UAlert
            v-if="duplicateRowNames.size"
            color="error"
            variant="outline"
            :description="`${duplicateRowNames.size} sample name${duplicateRowNames.size === 1 ? ' is' : 's are'} not unique (marked in red). Names must be unique within the study.`"
          />
          <UAlert v-if="submitError" color="error" variant="outline" :description="submitError" />
        </div>
      </template>
      <template #footer>
        <UButton
          v-if="step === 2"
          label="Back"
          icon="i-lucide-arrow-left"
          variant="ghost"
          class="mr-auto"
          @click="step = 1"
        />
        <UButton label="Cancel" icon="i-lucide-x" variant="ghost" @click="dialogVisible = false" />
        <UButton
          v-if="editingId !== null"
          label="Save"
          icon="i-lucide-save"
          :loading="submitting"
          @click="submitForm"
        />
        <UButton
          v-else-if="step === 1"
          label="Next"
          trailing-icon="i-lucide-arrow-right"
          :disabled="!canSave"
          @click="submitForm"
        />
        <UButton
          v-else
          :label="detailRows.length > 1 ? `Create ${detailRows.length} samples` : 'Create'"
          icon="i-lucide-save"
          :loading="submitting"
          :disabled="!detailRows.length || duplicateRowNames.size > 0"
          @click="createSamples"
        />
      </template>
    </UModal>

    <UModal
      v-model:open="importDialogVisible"
      title="Upload CSV"
      :ui="{ content: 'max-w-md', footer: 'justify-end' }"
    >
      <template #body>
        <div class="flex flex-col gap-4">
          <p class="text-sm text-surface-500 dark:text-surface-400">
            Upload a file downloaded from this table. The columns name, elution_volume_ul and
            area_cm2 will replace the current values. The id and info_* columns are not changed.
          </p>
          <UFileUpload
            v-model="pendingCsvFile"
            accept=".csv,text/csv"
            label="Drop your CSV file here"
            description="or click to choose a file"
            icon="i-lucide-file-spreadsheet"
            class="w-full min-h-32"
          />
          <URadioGroup
            v-model="decimalSeparator"
            legend="Decimal separator used in the file"
            :items="decimalOptions"
          />
        </div>
      </template>
      <template #footer>
        <UButton
          label="Cancel"
          icon="i-lucide-x"
          variant="ghost"
          @click="importDialogVisible = false"
        />
        <UButton
          label="Import"
          icon="i-lucide-upload"
          :disabled="!pendingCsvFile"
          @click="importCsv"
        />
      </template>
    </UModal>

    <UModal
      v-model:open="csvHintVisible"
      title="Editing the CSV file"
      :ui="{ content: 'max-w-lg', footer: 'justify-end' }"
    >
      <template #body>
        <div class="flex flex-col gap-4 text-sm">
          <p>
            Edit the file in a spreadsheet and upload it again with <strong>Upload CSV</strong> to
            update the samples.
          </p>
          <ul class="flex flex-col gap-2 list-disc pl-5">
            <li>
              <strong>You may edit:</strong> <code>name</code>, <code>elution_volume_ul</code> and
              <code>area_cm2</code>. Names must be unique within the study.
            </li>
            <li>
              <strong>Do not edit:</strong> <code>id_do_not_edit</code>. It tells the upload which
              sample a row belongs to, so don't change, delete or duplicate it, and don't add rows.
            </li>
            <li>
              <strong>Information only:</strong> <code>info_scenario</code>,
              <code>info_contact</code>, <code>info_surface</code> and <code>info_sample_set</code>.
              Changes to these columns are ignored.
            </li>
          </ul>
          <p>
            Downloaded files always use a point as decimal separator (for example 1.5). When
            uploading you choose the decimal separator your file uses (point or comma); it defaults
            to your profile's number format.
          </p>
          <UCheckbox v-model="csvHintDontShowAgain" label="Don't show this again" />
        </div>
      </template>
      <template #footer>
        <UButton label="Cancel" icon="i-lucide-x" variant="ghost" @click="csvHintVisible = false" />
        <UButton label="Download CSV" icon="i-lucide-download" @click="confirmCsvDownload" />
      </template>
    </UModal>
  </div>
</template>
