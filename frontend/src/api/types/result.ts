import type { NamedCategory } from './categories'
import type { Individual } from './individual'
import type { SampleSet } from './sampleSet'
import type { Surface } from './surface'
import type {
  CEMethod,
  EPGAnalysisMethod,
  EPGInterpretationMethod,
  ExtractionMethod,
  PCRMethod,
  PostPCRTreatmentMethod,
  QuantificationMethod,
  SamplingMethod,
} from './methods'

export interface Sample {
  id: string
  name?: string | null
  studyId?: string | null
  sampleSetId?: string | null
  sampleSet?: SampleSet | null
  contactId?: string | null
  surfaceId?: string | null
  surface?: Surface | null
  samplingMethodId?: string | null
  samplingMethod?: SamplingMethod | null
  extractionMethodId?: string | null
  extractionMethod?: ExtractionMethod | null
  elutionVolume?: number | null
  area?: number | null
  experienceLevelOfSamplerId?: string | null
  experienceLevelOfSampler?: NamedCategory | null
}

export interface SampleInput {
  name: string | null
  studyId: string | null
  sampleSetId: string | null
  contactId?: string | null
  surfaceId: string | null
  samplingMethodId: string | null
  extractionMethodId: string | null
  elutionVolume: number | null
  area: number | null
  experienceLevelOfSamplerId: string | null
}

// One contributor (a known Individual, or an unknown person like "UP1") to
// a PCR run's mixture, each with their own proportion. How many of these
// exist is driven by the PCR run's noOfContributors.
export interface PCRContributor {
  id: string
  individualId?: string | null
  individual?: Individual | null
  unknownLabel?: string | null
  mixtureProportion?: number | null
  subsourceLr?: number | null
}

export interface PCRContributorInput {
  individualId: string | null
  unknownLabel: string | null
  mixtureProportion: number | null
  subsourceLr: number | null
}

// One genotyping result run off a Result's quantified extract. A Result
// can have several (re-runs, replicates), so these are kept as
// Result.pcrs rather than flattened onto Result itself.
export interface PCR {
  id: string
  pcrMethodId?: string | null
  pcrMethod?: PCRMethod | null
  sampleInputVolumeInPcr?: number | null
  dnaInputAmountInPcr?: number | null
  postPcrTreatmentMethodId?: string | null
  postPcrTreatmentMethod?: PostPCRTreatmentMethod | null
  ceMethodId?: string | null
  ceMethod?: CEMethod | null
  epgAnalysisMethodId?: string | null
  epgAnalysisMethod?: EPGAnalysisMethod | null
  epgInterpretationMethodId?: string | null
  epgInterpretationMethod?: EPGInterpretationMethod | null
  noOfContributors?: number | null
  averageRfu?: number | null
  totalNoOfAlleles?: number | null
  contributors: PCRContributor[]
}

export interface PCRInput {
  pcrMethodId: string | null
  sampleInputVolumeInPcr: number | null
  dnaInputAmountInPcr: number | null
  postPcrTreatmentMethodId: string | null
  ceMethodId: string | null
  epgAnalysisMethodId: string | null
  epgInterpretationMethodId: string | null
  noOfContributors: number | null
  averageRfu: number | null
  totalNoOfAlleles: number | null
  contributors: PCRContributorInput[]
}

export interface Result {
  id: string
  sampleId?: string | null
  sample?: Sample | null
  quantificationMethodId?: string | null
  quantificationMethod?: QuantificationMethod | null
  dnaConcentration?: number | null
  // Derived server-side as dnaConcentration × sample.elutionVolume.
  dnaQuantity?: number | null
  degradationIndex?: number | null
  inhibitionCategoryId?: string | null
  inhibitionCategory?: NamedCategory | null
  pcrs: PCR[]
}

export interface ResultInput {
  sampleId: string | null
  quantificationMethodId: string | null
  dnaConcentration: number | null
  degradationIndex: number | null
  inhibitionCategoryId: string | null
  // Full-replace on save: omit to leave the backend's existing PCRs
  // untouched, or pass the complete list to replace them.
  pcrs?: PCRInput[]
}
