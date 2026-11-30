import type { Laboratory } from './laboratory'
import type { Permission, UserGroupBrief } from './userGroup'

// Data tables whose column sort is saved on the user.
export type SortableTable = 'samples' | 'results'

export interface TableSortMeta {
  field: string
  order: 1 | -1
}

export type NotificationChannel = 'email' | 'browser'
export type NotificationTypeKey =
  'lab_membership_request' | 'laboratory_request' | 'study_quality_checked'
export type NotificationSettings = Partial<
  Record<NotificationTypeKey, Partial<Record<NotificationChannel, boolean>>>
>

// A notification the user's permissions let them receive.
export interface NotificationTypeInfo {
  key: NotificationTypeKey
  label: string
  description: string
  channels: NotificationChannel[]
}

export interface User {
  id: string
  email: string
  firstName: string
  lastName: string
  isActive: boolean
  isVerified: boolean
  // Locked after too many wrong passwords; an admin has to unlock it.
  isLocked: boolean
  // Invited, but hasn't accepted the invitation (chosen a password) yet.
  invitationPending: boolean
  groups: UserGroupBrief[]
  // Everything the user's groups grant. Laboratory permissions only apply
  // to the user's own laboratory.
  permissions: Permission[]
  passkeyPromptDismissed: boolean
  // Authenticator app (one-time codes) set up as a second factor.
  totpEnabled: boolean
  // Unused recovery codes for the authenticator app.
  recoveryCodesRemaining: number
  // Signed in, but two-factor authentication is required and the user has
  // no second factor yet: they may only set one up.
  twoFactorSetupRequired: boolean
  // Interactive guides the user finished or skipped.
  completedTours?: string[]
  // Privacy policy versions the user agreed to.
  acceptedPrivacyPolicyIds: number[]
  locale: string
  // Per notification type and channel, defaults filled in.
  notificationSettings: NotificationSettings
  tableSorts?: Partial<Record<SortableTable, TableSortMeta[]>> | null
  laboratoryId: string | null
  laboratory?: Laboratory | null
  createdAt: string
}

export interface RegisterPayload {
  email: string
  password: string
  firstName: string
  lastName: string
  // The privacy policy version the user agreed to, if one is published.
  privacyPolicyId?: number | null
}

// The instance's sign-up and sign-in policy (set in the backend environment).
export interface AuthConfig {
  registrationEnabled: boolean
  invitationsEnabled: boolean
  twoFactorRequired: boolean
}

// The password was right, but a second factor is needed. With 'totp', send
// a code with `loginToken`; with 'passkey', sign in with a passkey instead.
export interface TwoFactorChallenge {
  twoFactorRequired: true
  loginToken: string | null
  methods: ('totp' | 'passkey')[]
}

export interface TotpSetup {
  secret: string
  // otpauth:// link, shown as a QR code.
  provisioningUri: string
}

export interface RecoveryCodes {
  recoveryCodes: string[]
}

export interface SetupStatus {
  needsSetup: boolean
}

export interface SuperuserSetupPayload {
  email: string
  password: string
  firstName: string
  lastName: string
}

export interface WebAuthnCredential {
  id: string
  deviceName: string | null
  createdAt: string
  lastUsedAt: string | null
}

export interface ApiKey {
  id: string
  name: string | null
  prefix: string
  createdAt: string
  lastUsedAt: string | null
  expiresAt: string | null
}

export interface ApiKeyCreated extends ApiKey {
  token: string
}

export interface ApiKeyCreatePayload {
  name: string
  expiresAt: string
}
