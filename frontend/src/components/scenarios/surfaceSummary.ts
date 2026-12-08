import { ref } from 'vue'
import {
  itemPartsCategoryApi,
  itemSurfaceMaterialCategoryApi,
  locationOfBodyCategoryApi,
  surfaceMaterialCategoryApi,
} from '@/api/categories'
import type { SurfaceKind, SurfaceTemplateDraft } from './surfaceTemplateDraft'

// Category names by id, loaded once and shared by every surface row, so a
// collapsed surface can say "Hand · Skin" instead of showing its fields.
const names = ref(new Map<string, string>())
let loading: Promise<void> | null = null

function loadNames(): Promise<void> {
  loading ??= Promise.all([
    locationOfBodyCategoryApi.list(),
    surfaceMaterialCategoryApi.list(),
    itemPartsCategoryApi.list(),
    itemSurfaceMaterialCategoryApi.list(),
  ])
    .then((lists) => {
      names.value = new Map(lists.flat().map((c) => [c.id, c.name ?? '']))
    })
    .catch(() => {
      // Without names the rows fall back to "No details yet"; retry next time.
      loading = null
    })
  return loading
}

export function useSurfaceSummary() {
  void loadNames()

  // Short description of one surface: its part and material.
  function surfaceSummary(surface: SurfaceTemplateDraft, kind: SurfaceKind | null): string {
    const ids =
      kind === 'item'
        ? [surface.itemPartsCategoryId, surface.itemSurfaceMaterialCategoryId]
        : [surface.locationOfBodyCategoryId, surface.surfaceMaterialCategoryId]
    const parts = ids
      .map((id) => (id ? names.value.get(id) : undefined))
      .filter((name): name is string => !!name)
    return parts.join(' · ') || 'No details yet'
  }

  // Lets a row refresh after a category was added inline in the drawer.
  function refreshNames() {
    loading = null
    return loadNames()
  }

  return { surfaceSummary, refreshNames }
}
