import type { DropdownMenuItem } from '@nuxt/ui'
import type { Scenario } from '@/api/types'

// "Scenarios" menu for the selection bar: add the selected rows to a
// scenario, or take them out of one.
export function scenarioBulkMenu(
  scenarios: Scenario[],
  add: (scenarioId: string) => void,
  remove: (scenarioId: string) => void,
): DropdownMenuItem[][] {
  return [
    [
      {
        label: 'Add to scenario',
        icon: 'i-lucide-plus',
        children: scenarios.map((s) => ({ label: s.name, onSelect: () => add(s.id) })),
      },
      {
        label: 'Remove from scenario',
        icon: 'i-lucide-minus',
        children: scenarios.map((s) => ({ label: s.name, onSelect: () => remove(s.id) })),
      },
    ],
  ]
}
