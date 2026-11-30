import type { ExtractionMethod, Sample, SampleSet, SamplingMethod, Surface } from '@/api/types'

export function surfaceLabel(surface?: Surface | null): string {
  if (!surface) return '—'
  const template = surface.surfaceTemplate
  const subject = surface.individual ? 'Individual' : (template?.item?.itemCategory?.name ?? 'Item')
  const part =
    surface.locationOfBodyCategory?.name ??
    template?.locationOfBodyCategory?.name ??
    surface.itemPartsCategory?.name ??
    template?.itemPartsCategory?.name ??
    null
  return [subject, part].filter(Boolean).join(' — ') || `Surface #${surface.id}`
}

export function sampleSetLabel(sampleSet?: SampleSet | null): string {
  if (!sampleSet) return '—'
  return sampleSet.name || `Set #${sampleSet.id}`
}

export function extractionMethodLabel(method?: ExtractionMethod | null): string {
  if (!method) return '—'
  return method.extractionProtocol || `#${method.id}`
}

// A sampling method is a composite of (at most) one populated sub-method, so
// naming the sub-method that's actually set reads far better than the bare
// id ever could.
const samplingSubMethods: Array<{ key: keyof SamplingMethod; label: string }> = [
  { key: 'swabMethod', label: 'Swab' },
  { key: 'tapeMethod', label: 'Tape' },
  { key: 'vacuumMethod', label: 'Vacuum' },
  { key: 'cuttingMethod', label: 'Cutting' },
  { key: 'scrapingMethod', label: 'Scraping' },
  { key: 'pickingMethod', label: 'Picking' },
]

export function samplingMethodLabel(method?: SamplingMethod | null): string {
  if (!method) return '—'
  const match = samplingSubMethods.find((sub) => method[sub.key])
  return match?.label ?? `#${method.id}`
}

// Picking a sample by its bare id is meaningless once there are more than
// a handful, so surface + sample set + extraction method give enough
// detail to tell rows apart in a picker table.
export function sampleLabel(sample: Sample): string {
  return surfaceLabel(sample.surface)
}
