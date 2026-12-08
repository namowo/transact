import {
  ceMethodApi,
  cuttingMethodApi,
  epgAnalysisMethodApi,
  epgInterpretationMethodApi,
  extractionMethodApi,
  pcrMethodApi,
  pickingMethodApi,
  postPcrTreatmentMethodApi,
  quantificationMethodApi,
  scrapingMethodApi,
  swabMethodApi,
  tapeMethodApi,
  vacuumMethodApi,
} from '@/api/methods'
import {
  cuttingDeviceApi,
  pickingDeviceApi,
  principleOfExtractionMethodCategoryApi,
  principleOfQuantMethodCategoryApi,
  scrapingDeviceApi,
  swabbingTechniqueCategoryApi,
  typeOfSwabCategoryApi,
  typeOfTapeApi,
  vacuumDeviceApi,
  pcrKitApi,
  thermocyclerApi,
  thermoshakerApi,
  lysisBufferComponentApi,
  ceDeviceApi,
  polymerApi,
  typeOfFormamideApi,
  sizeStandardApi,
  genotypingSoftwareApi,
  statisticalSoftwareApi,
  quantificationKitApi,
  quantificationPlatformApi,
  platformApi,
  wettingAgentApi,
  supplierApi,
  applicationAnalyticalThresholdApi,
  stutterFilterApi,
  dyeChannelApi,
  modelledParameterApi,
} from '@/api/categories'
import type { CEMethod, NamedCategory, NamedCategoryInput, PCRMethod } from '@/api/types'

// PCR methods have no name of their own - identified by kit + thermocycler
// + cycle count instead, mirroring the list view's own disambiguating
// columns (see the 'pcr' config's listColumns below).
export function pcrMethodLabel(method: PCRMethod): string {
  const parts = [
    method.pcrKit?.name,
    method.thermocycler?.name,
    method.noOfCycles != null ? `${method.noOfCycles} cycles` : null,
  ].filter(Boolean)
  return parts.length ? parts.join(' / ') : `#${method.id}`
}

function formatSeconds(value: number | string | null | undefined): string | null {
  if (value === null || value === undefined || value === '') return null
  const total = Number(value)
  if (total < 60) return `${total} s`
  const minutes = Math.floor(total / 60)
  const seconds = Math.round(total % 60)
  return seconds ? `${minutes} min ${seconds} s` : `${minutes} min`
}

function withUnit(value: number | null | undefined, unit: string): string | null {
  return value === null || value === undefined ? null : `${value} ${unit}`
}

// Settings that can tell two CE methods on the same device apart.
const ceMethodDescriptors: Array<(method: CEMethod) => string | null> = [
  (m) => m.polymer?.name ?? null,
  (m) => withUnit(m.capillaryLength, 'cm'),
  (m) => withUnit(m.ovenTemperature, '°C'),
  (m) => (m.injectionVoltage != null ? `inj. ${m.injectionVoltage} V` : null),
  (m) => (m.injectionTime != null ? `inj. ${formatSeconds(m.injectionTime)}` : null),
  (m) => (m.runVoltage != null ? `run ${m.runVoltage} V` : null),
  (m) => (m.runTime != null ? `run ${formatSeconds(m.runTime)}` : null),
  (m) => (m.preRunVoltage != null ? `pre-run ${m.preRunVoltage} V` : null),
  (m) => (m.preRunTime != null ? `pre-run ${formatSeconds(m.preRunTime)}` : null),
  (m) => m.typeOfFormamide?.name ?? null,
  (m) => (m.volumeFormamide != null ? `formamide ${m.volumeFormamide} µl` : null),
  (m) => m.sizeStandard?.name ?? null,
  (m) => (m.volumeSizeStandard != null ? `size std. ${m.volumeSizeStandard} µl` : null),
  (m) => (m.inputVolumePcrProduct != null ? `PCR product ${m.inputVolumePcrProduct} µl` : null),
]

// CE methods are labelled by their name where one was given. Unnamed ones
// are labelled by CE device and, where several share a device, the settings
// that differ between them - e.g. "3500 (inj. 1200 V, inj. 15 s)" vs.
// "3500 (inj. 1600 V)".
export function ceMethodLabels(methods: CEMethod[]): Record<string, string> {
  const labels: Record<string, string> = {}
  const groups = new Map<string, CEMethod[]>()
  const namesSeen = new Map<string, number>()
  for (const method of methods) {
    const name = method.name?.trim()
    if (name) {
      const count = (namesSeen.get(name) ?? 0) + 1
      namesSeen.set(name, count)
      labels[method.id] = count > 1 ? `${name} #${count}` : name
      continue
    }
    const base = method.ceDevice?.name ?? 'CE method'
    groups.set(base, [...(groups.get(base) ?? []), method])
  }

  for (const [base, group] of groups) {
    if (group.length === 1) {
      labels[group[0]!.id] = base
      continue
    }
    const values = group.map((method) => ceMethodDescriptors.map((describe) => describe(method)))
    const differing = ceMethodDescriptors
      .map((_, i) => i)
      .filter((i) => new Set(values.map((row) => row[i])).size > 1)
    const seen = new Map<string, number>()
    group.forEach((method, index) => {
      const details = differing.map((i) => values[index]![i]).filter(Boolean)
      let label = details.length ? `${base} (${details.join(', ')})` : base
      // Methods with identical settings still need distinct labels.
      const count = (seen.get(label) ?? 0) + 1
      seen.set(label, count)
      if (count > 1) label = `${label} #${count}`
      labels[method.id] = label
    })
  }
  return labels
}

export type FieldType =
  | 'text'
  | 'textarea'
  | 'number'
  | 'boolean'
  | 'category'
  | 'entity-select'
  | 'duration'
  | 'repeatable-group'
  | 'multi-select'
  | 'checkbox-group'
  | 'select'

export interface MethodFieldConfig {
  key: string
  label: string
  type: FieldType
  // For 'category' fields: the dropdown's data source + create endpoint.
  categoryApi?: {
    list: () => Promise<NamedCategory[]>
    create: (payload: NamedCategoryInput) => Promise<NamedCategory>
  }
  // For 'entity-select' fields: a plain id-based dropdown over entities
  // that don't have a simple `.name` (e.g. a PCR method, identified by
  // kit + thermocycler + cycle count), so they can't go through
  // `categoryApi`. `entityLabel` formats each option's display text.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- entity shape varies per field
  entityApi?: { list: () => Promise<any[]> }
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- entity shape varies per field
  entityLabel?: (entity: any) => string
  // For 'number' fields: unit shown as a badge next to the input (e.g. "µl", "°C").
  unit?: string
  // For 'number' fields: increment step, also controls decimal precision
  // (e.g. 0.1 allows one decimal place). Defaults to 1 (integers only).
  step?: number
  // For 'duration' fields: which unit inputs to show (defaults to all, from
  // seconds to years). Restrict this for durations that never need more than
  // e.g. hours/minutes.
  durationUnits?: Array<'years' | 'days' | 'hours' | 'minutes' | 'seconds'>
  // For 'repeatable-group' fields: the row shape - each row has its own
  // (non-repeatable) fields, e.g. a component dropdown + a volume number.
  rowFields?: MethodFieldConfig[]
  // For 'repeatable-group' fields: label for the "add row" button.
  addRowLabel?: string
  // For 'select' fields: the fixed list of choices.
  options?: Array<{ label: string; value: string }>
  // Explanatory text shown next to the field label (e.g. unit conversion hints).
  hint?: string
  // When set, the field is only rendered while this returns true for the
  // form's current values (e.g. a "describe further" field that only makes
  // sense once its related toggle is on).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- form values are dynamic per method config
  visibleWhen?: (values: Record<string, any>) => boolean
  // For 'number' fields: derives the field's value from other field values
  // instead of letting the user type it directly (e.g. a volume that's the
  // sum of other volumes, kept as a stored "double check" value rather than
  // purely cosmetic). The input is shown disabled/read-only.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- form values are dynamic per method config
  computed?: (values: Record<string, any>) => number | null
  // For 'multi-select' fields: the API returns the selection as a list of
  // objects under a different key (e.g. `modelledParameters`) than the
  // `..._ids` field the form submits - this says which key to read ids
  // from when hydrating the form from an existing record.
  sourceKey?: string
  // Column shown in the list table for this field (defaults to true for the
  // first few fields via `listColumns` below, not per-field).
}

export interface MethodConfig {
  key: string
  label: string
  // Phrase used for the "Add ... entry" button and modal title, when it
  // shouldn't just be `label` lowercased (e.g. "STR-PCR method" instead of
  // "pcr entry").
  entryLabel?: string
  api: {
    list: () => Promise<any[]>
    create: (payload: any) => Promise<any>
    update: (id: string, payload: any) => Promise<any>
    delete: (id: string) => Promise<void>
  }
  laboratoryScoped: boolean
  fields: MethodFieldConfig[]
  // Which field keys to show as table columns (besides id).
  listColumns: string[]
  // Header labels for list columns that aren't editable in the form (so
  // they have no entry in `fields` to derive a label from) - e.g. a value
  // shown for reference only.
  listColumnLabels?: Record<string, string>
  // Display label per row id, for methods without a name of their own whose
  // label depends on the other rows (e.g. CE methods on the same device).
  // Exposed to the list as a `label` column; list it in `listColumns`.
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- entity shape varies per method
  rowLabels?: (rows: any[]) => Record<string, string>
}

export const labMethods: MethodConfig[] = [
  {
    key: 'extraction',
    label: 'Extraction',
    entryLabel: 'extraction method',
    api: extractionMethodApi,
    laboratoryScoped: true,
    listColumns: ['extractionProtocol', 'extractionPlatform'],
    fields: [
      {
        key: 'principleOfExtractionMethodCategoryId',
        label: 'Principle of extraction method',
        type: 'category',
        categoryApi: principleOfExtractionMethodCategoryApi,
      },
      { key: 'extractionProtocol', label: 'Extraction protocol', type: 'text' },
      {
        key: 'extractionPlatformId',
        label: 'Extraction platform',
        type: 'category',
        categoryApi: platformApi,
      },
      {
        key: 'lysisBufferComponents',
        label: 'Lysis buffer components',
        type: 'repeatable-group',
        addRowLabel: 'Add component',
        rowFields: [
          {
            key: 'lysisBufferComponentId',
            label: 'Component',
            type: 'category',
            categoryApi: lysisBufferComponentApi,
          },
          { key: 'volume', label: 'Volume', type: 'number', unit: 'µl' },
        ],
      },
      {
        key: 'lysisIncubationTime',
        label: 'Lysis incubation time',
        type: 'duration',
        durationUnits: ['hours', 'minutes'],
      },
      {
        key: 'lysisIncubationTemperature',
        label: 'Lysis incubation temperature',
        type: 'number',
        unit: '°C',
      },
      {
        key: 'thermoshakerId',
        label: 'Thermoshaker',
        type: 'category',
        categoryApi: thermoshakerApi,
      },
      {
        key: 'rpm',
        label: 'Shaking speed',
        type: 'number',
        unit: 'rpm',
      },
      {
        key: 'volumeOfLysateUsedForExtraction',
        label: 'Volume of lysate used for extraction',
        type: 'number',
        unit: 'µl',
      },
      {
        key: 'applicationOfFurtherPurificationStep',
        label: 'Further purification step applied',
        type: 'boolean',
      },
      {
        key: 'descriptionOfFurtherPurificationStep',
        label: 'Description of further purification step',
        type: 'textarea',
        visibleWhen: (values) => values.applicationOfFurtherPurificationStep === true,
      },
      {
        key: 'abbreviationsToManufacturersProtocol',
        label: "Deviations from manufacturer's protocol",
        type: 'textarea',
      },
    ],
  },
  {
    key: 'pcr',
    label: 'PCR',
    entryLabel: 'STR-PCR method',
    api: pcrMethodApi,
    laboratoryScoped: true,
    // Kit + thermocycler alone don't distinguish entries that only differ by
    // cycle count, so surface it as a third column.
    listColumns: ['pcrKit', 'thermocycler', 'noOfCycles'],
    fields: [
      {
        key: 'pcrKitId',
        label: 'PCR kit',
        type: 'category',
        categoryApi: pcrKitApi,
      },
      {
        key: 'thermocyclerId',
        label: 'Thermocycler',
        type: 'category',
        categoryApi: thermocyclerApi,
      },
      {
        key: 'initialDenaturationTemp',
        label: 'Initial denaturation temp.',
        type: 'number',
        unit: '°C',
      },
      { key: 'initialDenaturationTime', label: 'Initial denaturation time', type: 'duration' },
      { key: 'noOfCycles', label: 'No. of cycles', type: 'number' },
      { key: 'denaturationTemp', label: 'Denaturation temp.', type: 'number', unit: '°C' },
      { key: 'denaturationTime', label: 'Denaturation time', type: 'duration' },
      { key: 'annealingTemp', label: 'Annealing temp.', type: 'number', unit: '°C' },
      { key: 'annealingTime', label: 'Annealing time', type: 'duration' },
      { key: 'elongationTemp', label: 'Elongation temp.', type: 'number', unit: '°C' },
      { key: 'elongationTime', label: 'Elongation time', type: 'duration' },
      {
        key: 'finalElongationTemp',
        label: 'Final elongation temp.',
        type: 'number',
        unit: '°C',
      },
      { key: 'finalElongationTime', label: 'Final elongation time', type: 'duration' },
      { key: 'ramping', label: 'Ramping', type: 'number', unit: '°C/s' },
      {
        key: 'totalVolumePcrReaction',
        label: 'Total volume of PCR reaction',
        type: 'number',
        unit: 'µl',
        step: 0.1,
      },
      {
        key: 'abbreviationsToManufacturersProtocol',
        label: "Deviations from manufacturer's protocol",
        type: 'textarea',
      },
    ],
  },
  {
    key: 'ce',
    label: 'CE',
    entryLabel: 'CE method',
    api: ceMethodApi,
    laboratoryScoped: true,
    listColumns: ['label', 'pcrMethod'],
    listColumnLabels: { label: 'CE method', pcrMethod: 'PCR method' },
    rowLabels: ceMethodLabels,
    fields: [
      {
        key: 'name',
        label: 'Name',
        type: 'text',
        hint: 'Shown when picking a CE method for a genotyping result, e.g. "3500 – PowerPlex Fusion 6C". Without a name, the CE device and the settings that differ are shown.',
      },
      {
        key: 'pcrMethodId',
        label: 'PCR method',
        type: 'entity-select',
        entityApi: pcrMethodApi,
        entityLabel: (method) => pcrMethodLabel(method),
        hint: 'Which PCR method this CE method is run after.',
      },
      {
        key: 'ceDeviceId',
        label: 'CE device',
        type: 'category',
        categoryApi: ceDeviceApi,
      },
      { key: 'capillaryLength', label: 'Capillary length', type: 'number', unit: 'cm' },
      {
        key: 'polymerId',
        label: 'Polymer',
        type: 'category',
        categoryApi: polymerApi,
      },
      { key: 'ovenTemperature', label: 'Oven temperature', type: 'number', unit: '°C' },
      { key: 'runVoltage', label: 'Run voltage', type: 'number', unit: 'V' },
      { key: 'preRunVoltage', label: 'Pre-run voltage', type: 'number', unit: 'V' },
      { key: 'injectionVoltage', label: 'Injection voltage', type: 'number', unit: 'V' },
      { key: 'runTime', label: 'Run time', type: 'duration' },
      { key: 'preRunTime', label: 'Pre-run time', type: 'duration' },
      { key: 'injectionTime', label: 'Injection time', type: 'duration' },
      {
        key: 'typeOfFormamideId',
        label: 'Type of formamide',
        type: 'category',
        categoryApi: typeOfFormamideApi,
      },
      {
        key: 'volumeFormamide',
        label: 'Volume of formamide',
        type: 'number',
        unit: 'µl',
        step: 0.1,
      },
      {
        key: 'sizeStandardId',
        label: 'Size standard',
        type: 'category',
        categoryApi: sizeStandardApi,
      },
      {
        key: 'volumeSizeStandard',
        label: 'Volume of size standard',
        type: 'number',
        unit: 'µl',
        step: 0.01,
      },
      {
        key: 'inputVolumePcrProduct',
        label: 'Input volume PCR product',
        type: 'number',
        unit: 'µl',
        step: 0.1,
      },
      {
        key: 'finalVolume',
        label: 'Final volume',
        type: 'number',
        unit: 'µl',
        step: 0.01,
        hint: 'Calculated automatically as formamide + size standard + PCR product, for a double check against what was actually measured.',
        computed: (values) =>
          [values.volumeFormamide, values.volumeSizeStandard, values.inputVolumePcrProduct].every(
            (v) => v !== null && v !== undefined && v !== '',
          )
            ? // Round to 2 decimals to avoid float noise like 10.299999999.
              Math.round(
                (Number(values.volumeFormamide) +
                  Number(values.volumeSizeStandard) +
                  Number(values.inputVolumePcrProduct)) *
                  100,
              ) / 100
            : null,
      },
    ],
  },
  {
    key: 'quantification',
    label: 'Quantification',
    entryLabel: 'quantification method',
    api: quantificationMethodApi,
    laboratoryScoped: true,
    listColumns: ['kit', 'platform'],
    fields: [
      {
        key: 'principleOfQuantMethodCategoryId',
        label: 'Principle of quantification method',
        type: 'category',
        categoryApi: principleOfQuantMethodCategoryApi,
      },
      {
        key: 'kitId',
        label: 'Kit',
        type: 'category',
        categoryApi: quantificationKitApi,
      },
      {
        key: 'platformId',
        label: 'Platform',
        type: 'category',
        categoryApi: quantificationPlatformApi,
      },
      {
        key: 'abbreviationsToManufacturersProtocol',
        label: "Deviations from manufacturer's protocol",
        type: 'textarea',
      },
    ],
  },
  {
    key: 'epg-analysis',
    label: 'EPG Analysis',
    entryLabel: 'EPG analysis method',
    api: epgAnalysisMethodApi,
    laboratoryScoped: true,
    listColumns: ['genotypingSoftware', 'stutterFilter'],
    fields: [
      {
        key: 'genotypingSoftwareId',
        label: 'Genotyping software',
        type: 'category',
        categoryApi: genotypingSoftwareApi,
      },
      {
        key: 'pcrKitId',
        label: 'PCR kit',
        type: 'category',
        categoryApi: pcrKitApi,
        hint: 'The number of dye channels available below depends on the kit used.',
      },
      {
        key: 'dyeChannelThresholds',
        label: 'Analytical threshold by dye channel',
        type: 'repeatable-group',
        addRowLabel: 'Add channel',
        rowFields: [
          {
            key: 'dyeChannelId',
            label: 'Dye channel',
            type: 'category',
            categoryApi: dyeChannelApi,
          },
          { key: 'analyticalThreshold', label: 'Threshold', type: 'number', unit: 'RFU' },
        ],
      },
      {
        key: 'applicationAnalyticalThreshold',
        label: 'Application of analytical threshold',
        type: 'text',
      },
      {
        key: 'stutterFilterId',
        label: 'Stutter filter',
        type: 'category',
        categoryApi: stutterFilterApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'epg-interpretation',
    label: 'EPG Interpretation',
    entryLabel: 'EPG interpretation method',
    api: epgInterpretationMethodApi,
    laboratoryScoped: true,
    listColumns: ['determinationOfNoc', 'statisticalSoftware'],
    fields: [
      { key: 'determinationOfNoc', label: 'Determination of NOC', type: 'text' },
      {
        key: 'statisticalSoftwareId',
        label: 'Statistical software',
        type: 'category',
        categoryApi: statisticalSoftwareApi,
      },
      {
        key: 'modelledParameterIds',
        label: 'Parameters modelled by software',
        type: 'checkbox-group',
        categoryApi: modelledParameterApi,
        sourceKey: 'modelledParameters',
      },
      { key: 'alleleFrequencyDatabase', label: 'Allele frequency database', type: 'text' },
      {
        key: 'applicationAnalyticalThresholdId',
        label: 'Application of analytical threshold',
        type: 'category',
        categoryApi: applicationAnalyticalThresholdApi,
      },
      {
        key: 'stutterFilterId',
        label: 'Stutter filter',
        type: 'category',
        categoryApi: stutterFilterApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'post-pcr-treatment',
    label: 'Post-PCR Treatment',
    entryLabel: 'post-PCR treatment method',
    api: postPcrTreatmentMethodApi,
    laboratoryScoped: true,
    listColumns: ['dilutionOfPcrProduct', 'dilutionFactor'],
    fields: [
      {
        key: 'applicationOfPostPcrPurificationStep',
        label: 'Post-PCR purification step applied',
        type: 'boolean',
      },
      {
        key: 'descriptionOfPostPcrPurificationStep',
        label: 'Description of post-PCR purification step',
        type: 'textarea',
      },
      { key: 'dilutionOfPcrProduct', label: 'PCR product diluted', type: 'boolean' },
      { key: 'dilutionFactor', label: 'Dilution factor', type: 'number' },
    ],
  },
  {
    key: 'swab',
    label: 'Swab',
    entryLabel: 'swab method',
    api: swabMethodApi,
    laboratoryScoped: false,
    listColumns: ['wettingAgent'],
    fields: [
      {
        key: 'typeOfSwabCategoryId',
        label: 'Type of swab',
        type: 'category',
        categoryApi: typeOfSwabCategoryApi,
      },
      {
        key: 'swabbingTechniqueCategoryId',
        label: 'Swabbing technique',
        type: 'category',
        categoryApi: swabbingTechniqueCategoryApi,
      },
      {
        key: 'wettingAgentId',
        label: 'Wetting agent',
        type: 'category',
        categoryApi: wettingAgentApi,
      },
      {
        key: 'volumeOfWettingAgent',
        label: 'Volume of wetting agent',
        type: 'number',
        unit: 'µl',
      },
      {
        key: 'volumeOfWettingAgentType',
        label: 'Volume of wetting agent is',
        type: 'select',
        options: [
          { label: 'Approximate', value: 'approximate' },
          { label: 'Measured', value: 'measured' },
        ],
      },
      { key: 'description', label: 'Description', type: 'textarea' },
    ],
  },
  {
    key: 'tape',
    label: 'Tape',
    entryLabel: 'tape method',
    api: tapeMethodApi,
    laboratoryScoped: false,
    listColumns: ['supplier'],
    fields: [
      {
        key: 'typeOfTapeId',
        label: 'Type of tape',
        type: 'category',
        categoryApi: typeOfTapeApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      {
        key: 'supplierId',
        label: 'Supplier',
        type: 'category',
        categoryApi: supplierApi,
      },
    ],
  },
  {
    key: 'vacuum',
    label: 'Vacuum',
    entryLabel: 'vacuum method',
    api: vacuumMethodApi,
    laboratoryScoped: false,
    listColumns: ['supplier'],
    fields: [
      {
        key: 'vacuumDeviceId',
        label: 'Vacuum device',
        type: 'category',
        categoryApi: vacuumDeviceApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      {
        key: 'supplierId',
        label: 'Supplier',
        type: 'category',
        categoryApi: supplierApi,
      },
    ],
  },
  {
    key: 'cutting',
    label: 'Cutting',
    entryLabel: 'cutting method',
    api: cuttingMethodApi,
    laboratoryScoped: false,
    listColumns: ['supplier'],
    fields: [
      {
        key: 'cuttingDeviceId',
        label: 'Cutting device',
        type: 'category',
        categoryApi: cuttingDeviceApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      {
        key: 'supplierId',
        label: 'Supplier',
        type: 'category',
        categoryApi: supplierApi,
      },
    ],
  },
  {
    key: 'scraping',
    label: 'Scraping',
    entryLabel: 'scraping method',
    api: scrapingMethodApi,
    laboratoryScoped: false,
    listColumns: ['supplier'],
    fields: [
      {
        key: 'scrapingDeviceId',
        label: 'Scraping device',
        type: 'category',
        categoryApi: scrapingDeviceApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      {
        key: 'supplierId',
        label: 'Supplier',
        type: 'category',
        categoryApi: supplierApi,
      },
    ],
  },
  {
    key: 'picking',
    label: 'Picking',
    entryLabel: 'picking method',
    api: pickingMethodApi,
    laboratoryScoped: false,
    listColumns: ['supplier'],
    fields: [
      {
        key: 'pickingDeviceId',
        label: 'Picking device',
        type: 'category',
        categoryApi: pickingDeviceApi,
      },
      { key: 'description', label: 'Description', type: 'textarea' },
      {
        key: 'supplierId',
        label: 'Supplier',
        type: 'category',
        categoryApi: supplierApi,
      },
    ],
  },
]

export function getLabMethodConfig(key: string): MethodConfig | undefined {
  return labMethods.find((m) => m.key === key)
}
