import { describe, expect, it } from 'vitest'
import { camelToSnake, keysToCamel, keysToSnake, snakeToCamel } from '../caseConversion'

describe('key conversion', () => {
  it('converts between snake_case and camelCase', () => {
    expect(snakeToCamel('first_name')).toBe('firstName')
    expect(snakeToCamel('dna_concentration_ng_ul')).toBe('dnaConcentrationNgUl')
    expect(snakeToCamel('area_cm2')).toBe('areaCm2')
    expect(camelToSnake('firstName')).toBe('first_name')
    expect(camelToSnake('areaCm2')).toBe('area_cm2')
  })

  it('leaves keys that are not plain snake_case or camelCase alone', () => {
    for (const key of [
      'id',
      '_rowId',
      'ethics-approval',
      'lab.manage_members',
      'HTTP_CODE',
      '3f2a_b',
    ]) {
      expect(snakeToCamel(key)).toBe(key)
    }
    for (const key of ['id', '_rowId', 'URL', 'ethics-approval', 'MixedCase']) {
      expect(camelToSnake(key)).toBe(key)
    }
  })

  it('converts nested objects and arrays, not values', () => {
    expect(
      keysToCamel({
        study_id: 's1',
        donor_surface: { item_category_id: 'c1' },
        rows: [{ created_at: 'in_review' }],
      }),
    ).toEqual({
      studyId: 's1',
      donorSurface: { itemCategoryId: 'c1' },
      rows: [{ createdAt: 'in_review' }],
    })
    expect(keysToSnake({ studyIds: ['a'], definition: { studyIds: null } })).toEqual({
      study_ids: ['a'],
      definition: { study_ids: null },
    })
  })

  it('round-trips', () => {
    const payload = {
      lastUsedAt: null,
      lysisBufferComponents: [{ lysisBufferComponentId: 'x', position: 1 }],
    }
    expect(keysToCamel(keysToSnake(payload))).toEqual(payload)
  })

  it('keeps data-keyed maps and passthrough objects as they are', () => {
    const settings = { lab_membership_request: { email: true } }
    expect(keysToCamel({ notification_settings: settings })).toEqual({
      notificationSettings: settings,
    })
    expect(keysToSnake({ notificationSettings: settings })).toEqual({
      notification_settings: settings,
    })
    const credential = { rawId: 'abc', clientExtensionResults: {} }
    expect(keysToSnake({ credential, deviceName: 'Laptop' })).toEqual({
      credential,
      device_name: 'Laptop',
    })
  })

  it('leaves non-plain objects alone', () => {
    const form = new FormData()
    const blob = new Blob(['x'])
    expect(keysToSnake(form)).toBe(form)
    expect(keysToCamel(blob)).toBe(blob)
    expect(keysToCamel(null)).toBeNull()
    expect(keysToCamel('first_name')).toBe('first_name')
  })
})
