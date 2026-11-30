export type LaboratoryApprovalStatus = 'pending' | 'approved' | 'denied'

export interface Laboratory {
  id: string
  laboratoryName: string
  country?: string | null
  postalCode?: string | null
  state?: string | null
  city?: string | null
  streetAddress?: string | null
  institutionalAffiliation?: string | null
  directorHeadOfLaboratory?: string | null
  email?: string | null
  approvalStatus: LaboratoryApprovalStatus
  // Whether platform admins with "Edit data of all laboratories" may work on
  // this laboratory's studies. The laboratory's own admins decide.
  allowAdminDataEntry: boolean
}

export interface LaboratoryCreate {
  laboratoryName: string
  country: string
  postalCode?: string | null
  state?: string | null
  city: string
  streetAddress?: string | null
  institutionalAffiliation: string
  directorHeadOfLaboratory?: string | null
  email?: string | null
}
