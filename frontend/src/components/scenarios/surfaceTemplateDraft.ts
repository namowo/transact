import { createSurfaceTemplate, updateSurfaceTemplate } from '@/api/surfaceTemplates'
import type { SurfaceTemplate } from '@/api/types'

// Whether a contact template side is an individual or an item. Chosen once
// per side, since all of a side's surfaces belong to the same object. It
// only decides which fields to show while planning; the individual itself
// is entered later, during data entry, against the actual Surface.
export type SurfaceKind = 'individual' | 'item'

// The fields of one surface of a side; the side's kind and item live on
// ContactSideDraft.
export interface SurfaceTemplateDraft {
  locationOfBodyCategoryId: string | null
  bodyPartConditionCategoryId: string | null
  itemPartsCategoryId: string | null
  conditionOfItemPartCategoryId: string | null
  surfaceMaterialCategoryId: string | null
  itemSurfaceMaterialCategoryId: string | null
  sourceOfDnaCategoryIds: string[]
  backgroundDna: boolean
  furtherDescription: string | null
}

export function emptySurfaceTemplateDraft(): SurfaceTemplateDraft {
  return {
    locationOfBodyCategoryId: null,
    bodyPartConditionCategoryId: null,
    itemPartsCategoryId: null,
    conditionOfItemPartCategoryId: null,
    surfaceMaterialCategoryId: null,
    itemSurfaceMaterialCategoryId: null,
    sourceOfDnaCategoryIds: [],
    backgroundDna: false,
    furtherDescription: null,
  }
}

export function inferSurfaceTemplateKind(
  template: SurfaceTemplate | null | undefined,
): SurfaceKind | null {
  if (!template) return null
  // itemId itself may be null even for an "item" template - the actual
  // item is chosen later, during data entry. Look at whichever category
  // fields are populated instead, since those are kind-specific.
  if (
    template.itemId != null ||
    template.itemPartsCategoryId != null ||
    template.conditionOfItemPartCategoryId != null
  ) {
    return 'item'
  }
  if (template.locationOfBodyCategoryId != null || template.bodyPartConditionCategoryId != null) {
    return 'individual'
  }
  // A saved template with only shared/individual-only fields set (surface
  // material, source of DNA, etc.) and no kind-specific data - default to
  // individual so the record's fields stay visible instead of being hidden
  // behind the "choose a kind" prompt.
  if (
    template.surfaceMaterialCategoryId != null ||
    (template.sourceOfDnaCategories?.length ?? 0) > 0
  ) {
    return 'individual'
  }
  if (template.itemSurfaceMaterialCategoryId != null) {
    return 'item'
  }
  return null
}

export function surfaceTemplateDraftFromSurfaceTemplate(
  template: SurfaceTemplate | null | undefined,
): SurfaceTemplateDraft {
  if (!template) return emptySurfaceTemplateDraft()
  return {
    locationOfBodyCategoryId: template.locationOfBodyCategoryId ?? null,
    bodyPartConditionCategoryId: template.bodyPartConditionCategoryId ?? null,
    itemPartsCategoryId: template.itemPartsCategoryId ?? null,
    conditionOfItemPartCategoryId: template.conditionOfItemPartCategoryId ?? null,
    surfaceMaterialCategoryId: template.surfaceMaterialCategoryId ?? null,
    itemSurfaceMaterialCategoryId: template.itemSurfaceMaterialCategoryId ?? null,
    sourceOfDnaCategoryIds: (template.sourceOfDnaCategories ?? []).map((c) => c.id),
    backgroundDna: !!template.backgroundDna,
    furtherDescription: template.furtherDescriptionOfBackgroundAndPrevalence ?? null,
  }
}

export function isBlankSurfaceTemplateDraft(
  draft: SurfaceTemplateDraft,
  kind: SurfaceKind | null,
  itemId: string | null,
): boolean {
  if (kind === null) return true
  if (kind === 'individual') {
    return (
      !draft.locationOfBodyCategoryId &&
      !draft.bodyPartConditionCategoryId &&
      !draft.surfaceMaterialCategoryId &&
      draft.sourceOfDnaCategoryIds.length === 0
    )
  }
  return (
    !itemId &&
    !draft.itemPartsCategoryId &&
    !draft.conditionOfItemPartCategoryId &&
    !draft.itemSurfaceMaterialCategoryId
  )
}

// Persists the SurfaceTemplate row, creating or updating it as needed.
// Returns the existing id (or null) for a draft that's still entirely
// empty, so an unused surface doesn't produce a stray SurfaceTemplate row.
export async function saveSurfaceTemplateDraft(
  draft: SurfaceTemplateDraft,
  kind: SurfaceKind | null,
  itemId: string | null,
  existingSurfaceTemplateId: string | null,
): Promise<string | null> {
  if (isBlankSurfaceTemplateDraft(draft, kind, itemId)) return existingSurfaceTemplateId

  const isItem = kind === 'item'
  const payload = {
    itemId: isItem ? itemId : null,
    locationOfBodyCategoryId: isItem ? null : draft.locationOfBodyCategoryId,
    bodyPartConditionCategoryId: isItem ? null : draft.bodyPartConditionCategoryId,
    itemPartsCategoryId: isItem ? draft.itemPartsCategoryId : null,
    conditionOfItemPartCategoryId: isItem ? draft.conditionOfItemPartCategoryId : null,
    surfaceMaterialCategoryId: isItem ? null : draft.surfaceMaterialCategoryId,
    itemSurfaceMaterialCategoryId: isItem ? draft.itemSurfaceMaterialCategoryId : null,
    sourceOfDnaCategoryIds: isItem ? [] : draft.sourceOfDnaCategoryIds,
    backgroundDna: draft.backgroundDna,
    furtherDescriptionOfBackgroundAndPrevalence: draft.furtherDescription || null,
  }

  const template = existingSurfaceTemplateId
    ? await updateSurfaceTemplate(existingSurfaceTemplateId, payload)
    : await createSurfaceTemplate(payload)
  return template.id
}
