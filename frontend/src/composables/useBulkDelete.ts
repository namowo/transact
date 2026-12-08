import { ref } from 'vue'
import { useToast } from '@nuxt/ui/composables'
import { useConfirm } from './useConfirm'

export interface BulkDeleteOptions<T> {
  // Singular/plural noun, e.g. ['sample', 'samples'].
  noun: [string, string]
  getId: (row: T) => string
  // Deletes (or otherwise removes) one row.
  remove: (row: T) => Promise<unknown>
  // Called with the ids that were removed, to update the local list.
  onRemoved: (ids: Set<string>) => void
  // Extra sentence for the confirmation, e.g. what happens to linked data.
  note?: string | ((rows: T[]) => string | undefined)
  acceptLabel?: string
}

// Confirms, then deletes several rows one request each. Rows that fail stay
// (and stay selected), and a toast says how many.
export function useBulkDelete<T>(options: BulkDeleteOptions<T>) {
  const confirm = useConfirm()
  const toast = useToast()
  const deleting = ref(false)
  const [one, many] = options.noun
  const action = options.acceptLabel ?? 'Delete'

  async function run(rows: T[]) {
    deleting.value = true
    try {
      const results = await Promise.allSettled(rows.map(options.remove))
      const removed = new Set(
        rows.filter((_, i) => results[i]!.status === 'fulfilled').map(options.getId),
      )
      options.onRemoved(removed)
      const failed = rows.length - removed.size
      if (failed) {
        toast.add({
          color: 'error',
          title: `Could not ${action.toLowerCase()} ${failed} of ${rows.length} ${many}`,
          description: 'They are still selected. Please try again.',
        })
      }
    } finally {
      deleting.value = false
    }
  }

  function confirmDelete(rows: T[]) {
    const n = rows.length
    if (!n) return
    const what = n === 1 ? `this ${one}` : `these ${n} ${many}`
    confirm.require({
      header: n === 1 ? `${action} ${one}` : `${action} ${n} ${many}`,
      message: [
        `${action} ${what}?`,
        typeof options.note === 'function' ? options.note(rows) : options.note,
        'This cannot be undone.',
      ]
        .filter(Boolean)
        .join(' '),
      acceptLabel: action,
      acceptColor: 'error',
      rejectLabel: 'Cancel',
      accept: () => void run(rows),
    })
  }

  return { deleting, confirmDelete }
}
