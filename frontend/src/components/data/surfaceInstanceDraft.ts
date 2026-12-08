import { createSurface } from '@/api/surfaces'
import type { ContactTemplateSurfaceTemplate, Surface, SurfaceTemplate } from '@/api/types'

// Fills in one of a side's SurfaceTemplates to produce an actual Surface.
// By default each actual Contact gets its own freshly-created Surface, but
// setting existingSurfaceId reuses a Surface already created for an earlier
// Contact instead - needed to chain contacts (e.g. the item surface a donor
// touched is the same one later touched by a recipient).
export interface SurfaceInstanceDraft {
  conditionOfItemPartCategoryId: string | null
  existingSurfaceId: string | null
}

// One side of an actual contact: the individual (for an individual side)
// and one SurfaceInstanceDraft per surface of the template's side, by position.
export interface SideInstanceDraft {
  individualId: string | null
  surfaces: SurfaceInstanceDraft[]
}

export function emptySurfaceInstanceDraft(): SurfaceInstanceDraft {
  return { conditionOfItemPartCategoryId: null, existingSurfaceId: null }
}

export function emptySideInstanceDraft(): SideInstanceDraft {
  return { individualId: null, surfaces: [] }
}

// The draft for the template's surface at `index`, created on first use.
export function surfaceInstanceDraftAt(
  side: SideInstanceDraft,
  index: number,
): SurfaceInstanceDraft {
  while (side.surfaces.length <= index) side.surfaces.push(emptySurfaceInstanceDraft())
  return side.surfaces[index]!
}

function createSurfaceInstance(
  template: SurfaceTemplate,
  individualId: string | null,
  draft: SurfaceInstanceDraft,
): Promise<Surface> {
  const isIndividual = !template.itemId
  return createSurface({
    surfaceTemplateId: template.id,
    individualId: isIndividual ? individualId : null,
    conditionOfItemPartCategoryId: isIndividual ? null : draft.conditionOfItemPartCategoryId,
  })
}

// Creates (or reuses) the actual Surfaces of one side, in the order of the
// template's surfaces. An item surface is always produced - the item is
// implied by the template - whereas an individual surface only once an
// individual has been picked, so an intentionally-unused side stays empty.
export async function saveSideInstanceDraft(
  draft: SideInstanceDraft,
  links: ContactTemplateSurfaceTemplate[],
  existingSurfaces: Surface[] = [],
): Promise<Surface[]> {
  const surfaces: Surface[] = []
  for (const [index, link] of links.entries()) {
    const template = link.surfaceTemplate
    if (!template) continue
    const slot = draft.surfaces[index] ?? emptySurfaceInstanceDraft()
    if (slot.existingSurfaceId) {
      const existing = existingSurfaces.find((s) => s.id === slot.existingSurfaceId)
      if (existing) surfaces.push(existing)
      continue
    }
    if (!template.itemId && !draft.individualId) continue
    surfaces.push(await createSurfaceInstance(template, draft.individualId, slot))
  }
  return surfaces
}
