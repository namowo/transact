import apiClient from './client'
import type { Scenario, ScenarioInput, StudyVersion } from './types'

// With a study, only the scenarios linked to that study - as in its
// published version with version 'published'.
export function listScenarios(studyId?: string, version: StudyVersion = 'current') {
  return apiClient
    .get<Scenario[]>('/scenarios', {
      params: studyId ? { study_id: studyId, version } : {},
    })
    .then((r) => r.data)
}

// With version 'published', as in the published version of `studyId`.
export function getScenario(id: string, studyId?: string, version: StudyVersion = 'current') {
  return apiClient
    .get<Scenario>(`/scenarios/${id}`, {
      params: version === 'published' ? { study_id: studyId, version } : {},
    })
    .then((r) => r.data)
}

export function createScenario(payload: ScenarioInput) {
  return apiClient.post<Scenario>('/scenarios', payload).then((r) => r.data)
}

export function updateScenario(id: string, payload: ScenarioInput) {
  return apiClient.patch<Scenario>(`/scenarios/${id}`, payload).then((r) => r.data)
}

export function deleteScenario(id: string) {
  return apiClient.delete(`/scenarios/${id}`)
}
