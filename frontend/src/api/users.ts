import apiClient from './client'
import type {
  NotificationSettings,
  NotificationTypeInfo,
  SortableTable,
  TableSortMeta,
  User,
} from './types'
import type { TourId } from '@/tours/types'

export interface UpdateProfilePayload {
  firstName?: string
  lastName?: string
  locale?: string
  // Partial: only the given types and channels change.
  notificationSettings?: NotificationSettings
  tableSorts?: Partial<Record<SortableTable, TableSortMeta[]>>
}

export function updateMe(payload: UpdateProfilePayload) {
  return apiClient.patch<User>('/users/me', payload).then((r) => r.data)
}

export function listMyNotificationTypes() {
  return apiClient.get<NotificationTypeInfo[]>('/users/me/notification-types').then((r) => r.data)
}

export interface ChangePasswordPayload {
  currentPassword: string
  newPassword: string
}

export function changePassword(payload: ChangePasswordPayload) {
  return apiClient.post<User>('/users/me/change-password', payload).then((r) => r.data)
}

export interface ChangeEmailPayload {
  currentPassword: string
  newEmail: string
}

export function changeEmail(payload: ChangeEmailPayload) {
  return apiClient.post<User>('/users/me/change-email', payload).then((r) => r.data)
}

export function dismissPasskeyPrompt() {
  return apiClient.post<User>('/users/me/dismiss-passkey-prompt').then((r) => r.data)
}

// Remembers that the user finished or skipped an interactive guide.
export function completeTour(tour: TourId) {
  return apiClient.post<User>(`/users/me/completed-tours/${tour}`).then((r) => r.data)
}

// Replaces the user's groups; the backend checks each group that changes.
export function setUserGroups(id: string, groupIds: string[]) {
  return apiClient.put<User>(`/users/${id}/groups`, { groupIds }).then((r) => r.data)
}

export function removeFromLaboratory(id: string) {
  return apiClient.post<User>(`/users/${id}/remove-from-laboratory`).then((r) => r.data)
}

export function setLaboratory(id: string, laboratoryId: string | null) {
  return apiClient.post<User>(`/users/${id}/set-laboratory`, { laboratoryId }).then((r) => r.data)
}

export function deleteUser(id: string) {
  return apiClient.delete(`/users/${id}`)
}

export function listLabUsers(laboratoryId: string) {
  return apiClient.get<User[]>(`/laboratories/${laboratoryId}/users`).then((r) => r.data)
}

export function listAllUsers() {
  return apiClient.get<User[]>('/users').then((r) => r.data)
}

export interface InviteUserPayload {
  email: string
  firstName: string
  lastName: string
  // Lab admins always invite to their own laboratory.
  laboratoryId?: string | null
  groupIds: string[]
}

// Creates the account and emails a link to choose a password.
export function inviteUser(payload: InviteUserPayload) {
  return apiClient.post<User>('/users/invite', payload).then((r) => r.data)
}

export function resendInvitation(id: string) {
  return apiClient.post<User>(`/users/${id}/resend-invitation`).then((r) => r.data)
}

// Lets a user sign in again after too many wrong passwords locked them out.
export function unlockUser(id: string) {
  return apiClient.post<User>(`/users/${id}/unlock`).then((r) => r.data)
}

// Removes the user's authenticator app and passkeys, for when they lost them.
export function resetTwoFactor(id: string) {
  return apiClient.post<User>(`/users/${id}/reset-two-factor`).then((r) => r.data)
}
