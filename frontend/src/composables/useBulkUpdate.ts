import { ref } from 'vue'
import { useToast } from '@nuxt/ui/composables'

// Runs one update per selected row (see SelectionActionBar) and reports the
// outcome in a toast. Returns what the successful updates returned, so the
// caller can replace its local copies.
export function useBulkUpdate() {
  const toast = useToast()
  const running = ref(false)

  async function run<T, R>(
    rows: T[],
    update: (row: T) => Promise<R>,
    // Plural noun, e.g. 'samples'.
    noun: string,
  ): Promise<R[]> {
    running.value = true
    try {
      const results = await Promise.allSettled(rows.map(update))
      const done = results.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
      const failed = rows.length - done.length
      toast.add(
        failed
          ? {
              color: 'error',
              title: `Could not update ${failed} of ${rows.length} ${noun}`,
              description: 'Please try again.',
            }
          : { color: 'success', title: `Updated ${done.length} ${noun}` },
      )
      return done
    } finally {
      running.value = false
    }
  }

  return { running, run }
}
