import { describe, expect, it } from 'vitest'
import {
  applyDefaultSampling,
  emptyContactTemplateDraft,
  isContactTemplateChainEnd,
  upgradeContactTemplateDraft,
} from '../contactTemplateDraft'
import type { ContactTemplateDraft } from '../contactTemplateDraft'

describe('upgradeContactTemplateDraft', () => {
  it('turns an autosaved single-surface draft into side drafts', () => {
    const { donor: _donor, recipient: _recipient, ...rest } = emptyContactTemplateDraft()
    const legacy = {
      ...rest,
      donorSurfaceTemplate: {
        kind: 'individual',
        itemId: null,
        locationOfBodyCategoryId: 'hand',
        sourceOfDnaCategoryIds: [],
      },
      donorSurfaceTemplateId: 'st-1',
      recipientSurfaceTemplate: { kind: 'item', itemId: 'knife', itemPartsCategoryId: 'handle' },
      recipientSurfaceTemplateId: null,
    } as unknown as ContactTemplateDraft

    const draft = upgradeContactTemplateDraft(legacy)

    expect(draft.donor.kind).toBe('individual')
    expect(draft.donor.surfaces).toHaveLength(1)
    expect(draft.donor.surfaces[0]!.id).toBe('st-1')
    expect(draft.donor.surfaces[0]!.surface.locationOfBodyCategoryId).toBe('hand')
    expect(draft.donor.sampledTouched).toBe(true)
    expect(draft.recipient.kind).toBe('item')
    expect(draft.recipient.itemId).toBe('knife')
    expect(draft.recipient.surfaces[0]!.surface.itemPartsCategoryId).toBe('handle')
    expect(draft.recipient.surfaces[0]!.surface.sourceOfDnaCategoryIds).toEqual([])
    expect(draft.recipient.sampledTouched).toBe(false)
    expect('donorSurfaceTemplate' in draft).toBe(false)
  })

  it('leaves current drafts alone', () => {
    const draft = emptyContactTemplateDraft()
    const donor = draft.donor
    expect(upgradeContactTemplateDraft(draft).donor).toBe(donor)
  })
})

describe('default sampling', () => {
  it('marks the recipient of the chain end until the user sets marks', () => {
    const first = emptyContactTemplateDraft()
    const last = emptyContactTemplateDraft()
    last.followsUid = first.uid
    const drafts = [first, last]

    expect(isContactTemplateChainEnd(drafts, first.uid)).toBe(false)
    expect(isContactTemplateChainEnd(drafts, last.uid)).toBe(true)

    applyDefaultSampling(first, false)
    applyDefaultSampling(last, true)
    expect(first.recipient.surfaces[0]!.sampled).toBe(false)
    expect(last.recipient.surfaces[0]!.sampled).toBe(true)
    expect(last.donor.surfaces[0]!.sampled).toBe(false)

    last.recipient.sampledTouched = true
    last.recipient.surfaces[0]!.sampled = false
    applyDefaultSampling(last, true)
    expect(last.recipient.surfaces[0]!.sampled).toBe(false)
  })
})
