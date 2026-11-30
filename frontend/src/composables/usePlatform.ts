// The viewer's operating system, as far as keyboard shortcuts care: ⌘ on
// macOS, Ctrl elsewhere. 'unknown' when it can't be told - name both keys then.
export type Platform = 'mac' | 'other' | 'unknown'

export function detectPlatform(): Platform {
  if (typeof navigator === 'undefined') return 'unknown'
  const nav = navigator as Navigator & { userAgentData?: { platform?: string } }
  const platform = nav.userAgentData?.platform || nav.platform || nav.userAgent || ''
  if (!platform) return 'unknown'
  return /mac|iphone|ipad|ipod/i.test(platform) ? 'mac' : 'other'
}
