import apiClient from './client'
import type { Individual, IndividualInput, StudyVersion } from './types'

export function listIndividuals(studyId: string, version: StudyVersion = 'current') {
  return apiClient
    .get<Individual[]>('/individuals', { params: { study_id: studyId, version } })
    .then((r) => r.data)
}

export function createIndividual(payload: IndividualInput) {
  return apiClient.post<Individual>('/individuals', payload).then((r) => r.data)
}

export function updateIndividual(id: string, payload: IndividualInput) {
  return apiClient.patch<Individual>(`/individuals/${id}`, payload).then((r) => r.data)
}

export function deleteIndividual(id: string) {
  return apiClient.delete(`/individuals/${id}`)
}
