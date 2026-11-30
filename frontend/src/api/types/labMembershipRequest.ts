import type { User } from './auth'
import type { Laboratory, LaboratoryCreate } from './laboratory'

export type LabMembershipRequestStatus = 'pending' | 'approved' | 'denied'

export interface LabMembershipRequest {
  id: string
  userId: string
  user: User
  laboratoryId: string
  laboratory: Laboratory
  status: LabMembershipRequestStatus
  reviewedById: string | null
  reviewedBy: User | null
  reviewedAt: string | null
  createdAt: string
}

export interface JoinExistingLabPayload {
  laboratoryId: string
}

export type NewLabRequestPayload = LaboratoryCreate
