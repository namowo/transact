// The backend speaks snake_case, the frontend camelCase. The API client
// converts object keys at the boundary (see client.ts), so code outside
// src/api never sees snake_case field names.

const SNAKE_KEY = /^[a-z][a-z0-9]*(?:_[a-z0-9]+)+$/
const CAMEL_KEY = /^[a-z][a-z0-9]*(?:[A-Z][a-z0-9]*)+$/

// Objects under these keys are maps whose keys are data (notification types,
// review section keys, checklist item ids, field types) or are passed through
// verbatim (WebAuthn credentials, already camelCase) - converting them would
// break the lookup on the other side. Listed in both spellings.
const PRESERVED_KEYS = new Set([
  'credential',
  'notes',
  'notification_settings',
  'notificationSettings',
  'operators',
  'records',
])

export function snakeToCamel(key: string): string {
  return SNAKE_KEY.test(key)
    ? key.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase())
    : key
}

export function camelToSnake(key: string): string {
  return CAMEL_KEY.test(key) ? key.replace(/[A-Z]/g, (char) => `_${char.toLowerCase()}`) : key
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false
  const proto = Object.getPrototypeOf(value)
  return proto === Object.prototype || proto === null
}

function convertKeys(value: unknown, convert: (key: string) => string): unknown {
  if (Array.isArray(value)) return value.map((item) => convertKeys(item, convert))
  if (!isPlainObject(value)) return value
  const result: Record<string, unknown> = {}
  for (const [key, child] of Object.entries(value)) {
    result[convert(key)] = PRESERVED_KEYS.has(key) ? child : convertKeys(child, convert)
  }
  return result
}

/** Deep-converts snake_case object keys to camelCase. Leaves values, class
 * instances (Blob, FormData, Date, ...) and data-keyed maps alone. */
export function keysToCamel<T = unknown>(value: unknown): T {
  return convertKeys(value, snakeToCamel) as T
}

/** Deep-converts camelCase object keys to snake_case, see keysToCamel. */
export function keysToSnake<T = unknown>(value: unknown): T {
  return convertKeys(value, camelToSnake) as T
}
