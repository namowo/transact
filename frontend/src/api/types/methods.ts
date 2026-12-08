import type { Laboratory } from './laboratory'
import type { NamedCategory, Supplier } from './categories'

// Laboratory-scoped methods -------------------------------------------------

export interface ExtractionMethodLysisBufferComponent {
  id: string
  lysisBufferComponentId?: string | null
  lysisBufferComponent?: NamedCategory | null
  volume?: number | null
  position: number
}

export type ExtractionMethodLysisBufferComponentInput = Omit<
  ExtractionMethodLysisBufferComponent,
  'id' | 'lysisBufferComponent'
>

export interface ExtractionMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  principleOfExtractionMethodCategoryId?: string | null
  principleOfExtractionMethodCategory?: NamedCategory | null
  extractionProtocol?: string | null
  extractionPlatformId?: string | null
  extractionPlatform?: NamedCategory | null
  lysisBufferComponents: ExtractionMethodLysisBufferComponent[]
  lysisIncubationTime?: string | null
  lysisIncubationTemperature?: number | null
  thermoshakerId?: string | null
  thermoshaker?: NamedCategory | null
  rpm?: number | null
  volumeOfLysateUsedForExtraction?: number | null
  applicationOfFurtherPurificationStep?: boolean | null
  descriptionOfFurtherPurificationStep?: string | null
  abbreviationsToManufacturersProtocol?: string | null
}

export type ExtractionMethodInput = Omit<
  ExtractionMethod,
  | 'id'
  | 'laboratory'
  | 'principleOfExtractionMethodCategory'
  | 'extractionPlatform'
  | 'thermoshaker'
  | 'lysisBufferComponents'
> & {
  lysisBufferComponents: ExtractionMethodLysisBufferComponentInput[]
}

export interface PCRMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  pcrKitId?: string | null
  pcrKit?: NamedCategory | null
  thermocyclerId?: string | null
  thermocycler?: NamedCategory | null
  initialDenaturationTemp?: number | null
  initialDenaturationTime?: string | null
  noOfCycles?: number | null
  denaturationTemp?: number | null
  denaturationTime?: string | null
  annealingTemp?: number | null
  annealingTime?: string | null
  elongationTemp?: number | null
  elongationTime?: string | null
  finalElongationTemp?: number | null
  finalElongationTime?: string | null
  ramping?: number | null
  totalVolumePcrReaction?: number | null
  abbreviationsToManufacturersProtocol?: string | null
}

export type PCRMethodInput = Omit<PCRMethod, 'id' | 'laboratory'>

export interface CEMethod {
  id: string
  name?: string | null
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  pcrMethodId?: string | null
  ceDeviceId?: string | null
  ceDevice?: NamedCategory | null
  applicationType?: string | null
  capillaryLength?: number | null
  polymerId?: string | null
  polymer?: NamedCategory | null
  dyeSetId?: string | null
  dyeSet?: NamedCategory | null
  ovenTemperature?: number | null
  runVoltage?: number | null
  preRunVoltage?: number | null
  injectionVoltage?: number | null
  runTime?: string | null
  preRunTime?: string | null
  injectionTime?: string | null
  typeOfFormamideId?: string | null
  typeOfFormamide?: NamedCategory | null
  volumeFormamide?: number | null
  sizeStandardId?: string | null
  sizeStandard?: NamedCategory | null
  volumeSizeStandard?: number | null
  inputVolumePcrProduct?: number | null
  finalVolume?: number | null
}

export type CEMethodInput = Omit<CEMethod, 'id' | 'laboratory'>

export interface QuantificationMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  principleOfQuantMethodCategoryId?: string | null
  principleOfQuantMethodCategory?: NamedCategory | null
  kitId?: string | null
  kit?: NamedCategory | null
  platformId?: string | null
  platform?: NamedCategory | null
  abbreviationsToManufacturersProtocol?: string | null
}

export type QuantificationMethodInput = Omit<
  QuantificationMethod,
  'id' | 'laboratory' | 'principleOfQuantMethodCategory'
>

export interface EPGAnalysisMethodDyeChannelThreshold {
  id: string
  dyeChannelId?: string | null
  dyeChannel?: NamedCategory | null
  analyticalThreshold?: number | null
  position: number
}

export type EPGAnalysisMethodDyeChannelThresholdInput = Omit<
  EPGAnalysisMethodDyeChannelThreshold,
  'id' | 'dyeChannel'
>

export interface EPGAnalysisMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  genotypingSoftwareId?: string | null
  genotypingSoftware?: NamedCategory | null
  pcrKitId?: string | null
  pcrKit?: NamedCategory | null
  dyeChannelThresholds: EPGAnalysisMethodDyeChannelThreshold[]
  applicationAnalyticalThreshold?: string | null
  stutterFilterId?: string | null
  stutterFilter?: NamedCategory | null
  description?: string | null
}

export type EPGAnalysisMethodInput = Omit<
  EPGAnalysisMethod,
  'id' | 'laboratory' | 'genotypingSoftware' | 'pcrKit' | 'stutterFilter' | 'dyeChannelThresholds'
> & {
  dyeChannelThresholds: EPGAnalysisMethodDyeChannelThresholdInput[]
}

export interface EPGInterpretationMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  determinationOfNoc?: string | null
  statisticalSoftwareId?: string | null
  statisticalSoftware?: NamedCategory | null
  modelledParameters: NamedCategory[]
  alleleFrequencyDatabase?: string | null
  applicationAnalyticalThresholdId?: string | null
  applicationAnalyticalThreshold?: NamedCategory | null
  stutterFilterId?: string | null
  stutterFilter?: NamedCategory | null
  description?: string | null
}

export type EPGInterpretationMethodInput = Omit<
  EPGInterpretationMethod,
  | 'id'
  | 'laboratory'
  | 'statisticalSoftware'
  | 'applicationAnalyticalThreshold'
  | 'stutterFilter'
  | 'modelledParameters'
> & {
  modelledParameterIds: string[]
}

export interface PostPCRTreatmentMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  applicationOfPostPcrPurificationStep?: boolean | null
  descriptionOfPostPcrPurificationStep?: string | null
  dilutionOfPcrProduct?: boolean | null
  dilutionFactor?: number | null
}

export type PostPCRTreatmentMethodInput = Omit<PostPCRTreatmentMethod, 'id' | 'laboratory'>

// Device/category-scoped sub-methods ----------------------------------------

export interface SwabMethod {
  id: string
  wettingAgentId?: string | null
  wettingAgent?: NamedCategory | null
  volumeOfWettingAgent?: number | null
  volumeOfWettingAgentType?: string | null
  description?: string | null
  typeOfSwabCategoryId?: string | null
  typeOfSwabCategory?: NamedCategory | null
  swabbingTechniqueCategoryId?: string | null
  swabbingTechniqueCategory?: NamedCategory | null
}

export type SwabMethodInput = Omit<
  SwabMethod,
  'id' | 'typeOfSwabCategory' | 'swabbingTechniqueCategory'
>

export interface TapeMethod {
  id: string
  typeOfTapeId?: string | null
  typeOfTape?: NamedCategory | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

export type TapeMethodInput = Omit<TapeMethod, 'id' | 'typeOfTape'>

export interface VacuumMethod {
  id: string
  vacuumDeviceId?: string | null
  vacuumDevice?: NamedCategory | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

export type VacuumMethodInput = Omit<VacuumMethod, 'id' | 'vacuumDevice'>

export interface CuttingMethod {
  id: string
  cuttingDeviceId?: string | null
  cuttingDevice?: NamedCategory | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

export type CuttingMethodInput = Omit<CuttingMethod, 'id' | 'cuttingDevice'>

export interface ScrapingMethod {
  id: string
  scrapingDeviceId?: string | null
  scrapingDevice?: NamedCategory | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

export type ScrapingMethodInput = Omit<ScrapingMethod, 'id' | 'scrapingDevice'>

export interface PickingMethod {
  id: string
  pickingDeviceId?: string | null
  pickingDevice?: NamedCategory | null
  description?: string | null
  supplierId?: string | null
  supplier?: Supplier | null
}

export type PickingMethodInput = Omit<PickingMethod, 'id' | 'pickingDevice'>

// Composite sampling method ---------------------------------------------------

export interface SamplingMethod {
  id: string
  laboratoryId?: string | null
  laboratory?: Laboratory | null
  swabMethodId?: string | null
  swabMethod?: SwabMethod | null
  tapeMethodId?: string | null
  tapeMethod?: TapeMethod | null
  vacuumMethodId?: string | null
  vacuumMethod?: VacuumMethod | null
  cuttingMethodId?: string | null
  cuttingMethod?: CuttingMethod | null
  scrapingMethodId?: string | null
  scrapingMethod?: ScrapingMethod | null
  pickingMethodId?: string | null
  pickingMethod?: PickingMethod | null
}

export type SamplingMethodInput = Omit<
  SamplingMethod,
  | 'id'
  | 'laboratory'
  | 'swabMethod'
  | 'tapeMethod'
  | 'vacuumMethod'
  | 'cuttingMethod'
  | 'scrapingMethod'
  | 'pickingMethod'
>
