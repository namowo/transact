import type { ReviewStatus } from './studyReview'
import type { Laboratory } from './laboratory'
import type { User } from './auth'

export interface Author {
  id: string
  title?: string | null
  firstName: string
  lastName: string
}

export interface AuthorInput {
  title?: string | null
  firstName: string
  lastName: string
}

export interface Study {
  id: string
  createdAt: string
  laboratoryId: string | null
  laboratory?: Laboratory | null
  doi?: string | null
  authors: Author[]
  description?: string | null
  year?: string | null
  title?: string | null
  abstract?: string | null
  journal?: string | null
  planATransferExperiment?: boolean | null
  addDataToRepository?: boolean | null
  qualityCheckPassed?: boolean | null
  published?: boolean | null
  correspondingAuthorName?: string | null
  correspondingAuthorEmail?: string | null
  correspondingAuthorPhone?: string | null
  qualityCheckedById?: string | null
  qualityCheckedBy?: User | null
  qualityCheckedAt?: string | null
  reviewStatus?: ReviewStatus
  /** False while a new version is prepared that the viewer isn't working on:
   * only the checked version is available, through data downloads. */
  dataVisible?: boolean
}

/** Which version of a study's data to show: what's being worked on, or
 * the version that passed the quality check and is published. */
export type StudyVersion = 'current' | 'published'

export interface StudyCreate {
  laboratoryId: string
  title: string
  authors: AuthorInput[]
  doi?: string | null
  description?: string | null
  year?: string | null
  abstract?: string | null
  journal?: string | null
  planATransferExperiment?: boolean | null
  addDataToRepository?: boolean | null
  correspondingAuthorName?: string | null
  correspondingAuthorEmail?: string | null
  correspondingAuthorPhone?: string | null
}

export interface StudyUpdate {
  laboratoryId?: string | null
  doi?: string | null
  authors?: AuthorInput[]
  description?: string | null
  year?: string | null
  title?: string | null
  abstract?: string | null
  journal?: string | null
  planATransferExperiment?: boolean | null
  addDataToRepository?: boolean | null
  correspondingAuthorName?: string | null
  correspondingAuthorEmail?: string | null
  correspondingAuthorPhone?: string | null
}
