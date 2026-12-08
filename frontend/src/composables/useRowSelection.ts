import { computed, h, ref, toValue, watch } from 'vue'
// Imported directly: auto-import only covers .vue files, so resolveComponent
// in a .ts module wouldn't find it (and the checkboxes didn't render).
import UCheckbox from '@nuxt/ui/components/Checkbox.vue'
import type { MaybeRefOrGetter } from 'vue'
import type { TableColumn } from '@nuxt/ui'

export interface RowSelectionOptions<T> {
  // The rows on the current page; the header checkbox selects these.
  pageRows: MaybeRefOrGetter<T[]>
  // Every row matching the current search and filters, on all pages. The
  // selection never reaches beyond these, so an action can't hit a row the
  // user can't see any more.
  matchingRows: MaybeRefOrGetter<T[]>
  getId: (row: T) => string
  // Rows that can't be selected (e.g. a read-only view): no checkbox column.
  disabled?: MaybeRefOrGetter<boolean>
}

// Checkbox selection for a table, kept across pages, for actions on several
// rows at once (see SelectionActionBar).
export function useRowSelection<T>(options: RowSelectionOptions<T>) {
  const ids = ref(new Set<string>())
  // Selection mode, switched on with a "Select" button: only then are the
  // checkboxes (and the action bar) shown. Leaving it clears the selection.
  const active = ref(false)
  watch(active, (isActive) => {
    if (!isActive) ids.value = new Set()
  })
  // A read-only view can't select at all.
  watch(
    () => toValue(options.disabled),
    (disabled) => {
      if (disabled) active.value = false
    },
  )

  const matchingIds = computed(() => new Set(toValue(options.matchingRows).map(options.getId)))

  // Drop rows that were deleted or are filtered out.
  watch(matchingIds, (matching) => {
    const kept = [...ids.value].filter((id) => matching.has(id))
    if (kept.length !== ids.value.size) ids.value = new Set(kept)
  })

  const selectedRows = computed(() =>
    toValue(options.matchingRows).filter((row) => ids.value.has(options.getId(row))),
  )
  const count = computed(() => ids.value.size)
  const total = computed(() => matchingIds.value.size)
  const allSelected = computed(() => total.value > 0 && count.value === total.value)

  function isSelected(row: T): boolean {
    return ids.value.has(options.getId(row))
  }

  function toggle(row: T, value?: boolean) {
    const id = options.getId(row)
    const next = new Set(ids.value)
    if (value ?? !next.has(id)) next.add(id)
    else next.delete(id)
    ids.value = next
  }

  const pageState = computed<boolean | 'indeterminate'>(() => {
    const page = toValue(options.pageRows)
    const selected = page.filter(isSelected).length
    if (!selected) return false
    return selected === page.length ? true : 'indeterminate'
  })

  function togglePage() {
    const select = pageState.value !== true
    const next = new Set(ids.value)
    for (const row of toValue(options.pageRows)) {
      if (select) next.add(options.getId(row))
      else next.delete(options.getId(row))
    }
    ids.value = next
  }

  function selectAll() {
    ids.value = new Set(matchingIds.value)
  }

  function clear() {
    ids.value = new Set()
  }

  // Clicks on the checkboxes must not reach row click handlers (open,
  // expand) underneath.
  const stop = (event: Event) => event.stopPropagation()

  // The checkbox column to put first in a table's columns, or none when
  // selection is disabled.
  const columns = computed<TableColumn<T>[]>(() =>
    toValue(options.disabled) || !active.value
      ? []
      : [
          {
            id: 'select',
            header: () =>
              h(UCheckbox, {
                modelValue: pageState.value,
                'aria-label': 'Select all rows on this page',
                disabled: !toValue(options.pageRows).length,
                onClick: stop,
                'onUpdate:modelValue': togglePage,
              }),
            cell: ({ row }) =>
              h(UCheckbox, {
                modelValue: isSelected(row.original),
                'aria-label': 'Select row',
                onClick: stop,
                'onUpdate:modelValue': (value: unknown) => toggle(row.original, value === true),
              }),
            enableSorting: false,
            meta: { class: { th: 'w-10', td: 'w-10' } },
          },
        ],
  )

  return {
    active,
    columns,
    selectedRows,
    count,
    total,
    allSelected,
    isSelected,
    toggle,
    togglePage,
    selectAll,
    clear,
  }
}
