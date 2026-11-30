import type { LegalPageMode } from './siteSettings'

export type PrivacyPolicyStatus = 'draft' | 'active' | 'archived'

// One version of the privacy policy. Drafts (`version` null) can be edited;
// published versions are frozen.
export interface PrivacyPolicy {
  id: number
  // 1, 2, 3, ... in publishing order; null while a draft.
  version: number | null
  mode: LegalPageMode
  text?: string | null
  url?: string | null
  publishedAt: string | null
}

export interface PrivacyPolicyAdmin extends PrivacyPolicy {
  status: PrivacyPolicyStatus
  createdAt: string
  updatedAt: string
  createdBy: { firstName: string; lastName: string } | null
  publishedBy: { firstName: string; lastName: string } | null
  // How many users agreed to this version.
  consentCount: number
}

export interface PrivacyPolicyDraftInput {
  mode?: LegalPageMode
  text?: string | null
  url?: string | null
}
