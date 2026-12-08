import type {
  Contact,
  ContactSide,
  ContactTemplate,
  ContactTemplateSurfaceTemplate,
  Surface,
  SurfaceTemplate,
} from '@/api/types'

export function surfaceLabel(surface?: SurfaceTemplate | null): string {
  if (!surface) return '—'
  if (surface.item) {
    const category = surface.item.itemCategory?.name
    return category ? `Item (${category})` : 'Item'
  }
  const part = surface.locationOfBodyCategory?.name
  return part ? `Individual (${part})` : 'Individual'
}

export function surfaceIcon(surface?: SurfaceTemplate | null): string | null {
  if (!surface) return null
  return surface.item ? 'i-lucide-package' : 'i-lucide-user'
}

// Short detail for table columns, where an icon already conveys item vs.
// individual - repeating that word would be noise.
export function surfaceDetail(surface?: SurfaceTemplate | null): string {
  if (!surface) return '—'
  if (surface.item) return surface.item.itemCategory?.name ?? '—'
  return surface.locationOfBodyCategory?.name ?? '—'
}

export function templateName(template: ContactTemplate): string {
  if (template.name) return template.name
  const donor = surfaceLabel(template.donorSurfaceTemplate)
  const recipient = surfaceLabel(template.recipientSurfaceTemplate)
  return `${donor} → ${recipient}`
}

// Icon/detail for an actual Contact's realized Surface (individual or item),
// as opposed to a template's SurfaceTemplate slot.
export function surfaceInstanceIcon(surface?: Surface | null): string | null {
  if (!surface) return null
  return surface.individual ? 'i-lucide-user' : 'i-lucide-package'
}

export function surfaceInstanceDetail(
  surface?: Surface | null,
  individualLabel?: string | null,
): string {
  if (!surface) return '—'
  if (surface.individual) return individualLabel ?? 'Individual'
  const category = surface.surfaceTemplate?.item?.itemCategory?.name
  return category ?? 'Item'
}

// The surfaces of a template's side, in order. Falls back to the single
// surface of study versions published before a side could hold several.
export function templateSideLinks(
  template: ContactTemplate | null | undefined,
  side: ContactSide,
): ContactTemplateSurfaceTemplate[] {
  if (!template) return []
  const links =
    side === 'donor' ? template.donorSurfaceTemplates : template.recipientSurfaceTemplates
  if (links) return links
  const single =
    side === 'donor' ? template.donorSurfaceTemplate : template.recipientSurfaceTemplate
  return single ? [{ surfaceTemplateId: single.id, sampled: false, surfaceTemplate: single }] : []
}

// The surfaces an actual contact touched on one side, in the order of its
// template's surfaces (with the same fallback as templateSideLinks).
export function contactSideSurfaces(
  contact: Contact | null | undefined,
  side: ContactSide,
): Surface[] {
  if (!contact) return []
  const surfaces = side === 'donor' ? contact.donorSurfaces : contact.recipientSurfaces
  if (surfaces) return surfaces
  const single = side === 'donor' ? contact.donorSurface : contact.recipientSurface
  return single ? [single] : []
}

// Every surface of an actual contact, both sides.
export function contactSurfaces(contact: Contact): Surface[] {
  return [...contactSideSurfaces(contact, 'donor'), ...contactSideSurfaces(contact, 'recipient')]
}

// Whether a contact's surface is planned for sampling: the template's surface
// at the same position on that side is marked. Matched by position because a
// surface reused from an earlier contact instantiates that contact's template.
export function isPlannedSampleSurface(
  contact: Contact,
  template: ContactTemplate | null | undefined,
  side: ContactSide,
  surfaceId: string,
): boolean {
  const index = contactSideSurfaces(contact, side).findIndex((s) => s.id === surfaceId)
  return index !== -1 && !!templateSideLinks(template, side)[index]?.sampled
}

// Short text for the part of a surface: body location or item part.
export function surfacePartLabel(surface?: SurfaceTemplate | null): string | null {
  if (!surface) return null
  return (
    (surface.item ? surface.itemPartsCategory?.name : surface.locationOfBodyCategory?.name) ?? null
  )
}
