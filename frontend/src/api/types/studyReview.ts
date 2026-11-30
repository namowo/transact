export type ReviewStatus = 'draft' | 'in_review' | 'changes_requested' | 'passed'
export type ReviewCommentStatus = 'open' | 'addressed' | 'resolved'

export interface ReviewUser {
  id: string
  firstName: string
  lastName: string
}

export interface ReviewSection {
  key: string
  label: string
}

export interface ReviewRecord {
  id: string
  label: string
}

export interface ReviewRound {
  number: number
  submittedAt: string
  submittedBy: ReviewUser | null
  decision: 'changes_requested' | 'passed' | null
  decidedAt: string | null
  decidedBy: ReviewUser | null
}

export interface ReviewReply {
  id: string
  body: string
  author: ReviewUser | null
  createdAt: string
  editedAt: string | null
}

export interface ReviewComment extends ReviewReply {
  roundNumber: number | null
  /** "general" or a section key, see StudyReview.sections. */
  section: string
  targetId: string | null
  targetLabel: string | null
  fieldLabel: string | null
  status: ReviewCommentStatus
  statusChangedAt: string | null
  statusChangedBy: ReviewUser | null
  replies: ReviewReply[]
}

export interface ReviewProgress {
  total: number
  open: number
  addressed: number
  resolved: number
}

export interface MinorEditChange {
  key: string
  label: string
  old: unknown
  new: unknown
}

/** Corrections to the details of a published study, public without another check. */
export interface MinorEdit {
  id: string
  editedAt: string
  editedBy: ReviewUser | null
  changes: MinorEditChange[]
}

export interface StudyReview {
  studyId: string
  status: ReviewStatus
  /** A checked version is public; stays true while a new version is in the works. */
  published: boolean
  /** Newest first. */
  minorEdits: MinorEdit[]
  rounds: ReviewRound[]
  comments: ReviewComment[]
  progress: ReviewProgress
  sections: ReviewSection[]
  /** The current user reviews as a quality checker: comments, resolves, decides. */
  canReview: boolean
  /** The current user works on the study: replies, marks addressed, submits. */
  canRespond: boolean
}

export interface ReviewQueueEntry {
  studyId: string
  title: string | null
  laboratoryName: string | null
  year: string | null
  status: ReviewStatus
  roundNumber: number
  submittedAt: string | null
  progress: ReviewProgress
}

export interface ReviewCommentCreate {
  body: string
  section: string
  targetId?: string | null
  targetLabel?: string | null
  fieldLabel?: string | null
}

export interface ReviewCommentUpdate {
  body?: string
  status?: ReviewCommentStatus
}

export interface ReviewDiffField {
  key: string
  label: string
  old: unknown
  new: unknown
}

export interface ReviewDiffRow {
  id: string
  label: string
  change: 'added' | 'removed' | 'changed'
  fields: ReviewDiffField[]
}

export interface ReviewDiffSection {
  key: string
  label: string
  added: number
  removed: number
  changed: number
  rows: ReviewDiffRow[]
}

export interface StudyReviewDiff {
  fromRound: number
  /** null: compared with the study's current data. */
  toRound: number | null
  sections: ReviewDiffSection[]
}
