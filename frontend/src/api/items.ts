import apiClient from './client'
import type { Item, ItemGroup, ItemInput, StudyVersion } from './types'

// The item catalog - or, with version 'published', the items of the
// published version of `studyId`.
export function listItems(studyId?: string, version: StudyVersion = 'current') {
  return apiClient
    .get<Item[]>('/items', {
      params: version === 'published' ? { study_id: studyId, version } : {},
    })
    .then((r) => r.data)
}

export function listItemsGrouped() {
  return apiClient.get<ItemGroup[]>('/items/grouped').then((r) => r.data)
}

export function createItem(payload: ItemInput) {
  return apiClient.post<Item>('/items', payload).then((r) => r.data)
}

export function updateItem(id: string, payload: ItemInput) {
  return apiClient.patch<Item>(`/items/${id}`, payload).then((r) => r.data)
}

export function deleteItem(id: string) {
  return apiClient.delete(`/items/${id}`).then(() => undefined)
}
