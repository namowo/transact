<script setup lang="ts">
import { computed, ref } from 'vue'
import {
  templateName,
  surfaceInstanceIcon,
  surfaceInstanceDetail,
  surfacePartLabel,
  contactSideSurfaces,
  isPlannedSampleSurface,
} from './contactTemplateLabel'
import { useIndividualOptions } from '@/components/scenarios/individualOptions'
import ScenarioBadges from './ScenarioBadges.vue'
import type { Contact, ContactSide, ContactTemplate, Scenario, Surface } from '@/api/types'
import type { TableColumn } from '@nuxt/ui'
import { manualSorting, useTableView } from '@/composables/useTableView'
import { sortHeader } from '@/composables/tableColumns'
import TableFilterDrawer from '@/components/ui/TableFilterDrawer.vue'
import TablePagination from '@/components/ui/TablePagination.vue'

// Lets the user pick several surfaces at once when recording samples: one
// checkbox per surface of each side of each actual contact - mirroring the
// Contacts tab's own table, just with the surfaces made selectable.
const props = defineProps<{
  studyId: string
  contacts: Contact[]
  contactTemplates: ContactTemplate[]
  scenarios: Scenario[]
  // Selection keys ("<contact id>|<surface id>") that already have a sample;
  // left out when selecting the planned surfaces.
  sampledKeys?: Set<string>
}>()

// Selection keys, "<contact id>|<surface id>".
const surfaceIds = defineModel<string[]>({ default: () => [] })

const { describeIndividual } = useIndividualOptions(props.studyId)

function contactTemplateFor(contact: Contact): ContactTemplate | null {
  return props.contactTemplates.find((t) => t.id === contact.contactTemplateId) ?? null
}

function contactLabel(contact: Contact): string {
  const template = contactTemplateFor(contact)
  return template ? templateName(template) : `Contact #${contact.id.slice(0, 8)}`
}

function surfaceDetail(surface?: Surface | null): string {
  if (!surface) return '—'
  return surface.individual
    ? describeIndividual(surface.individual)
    : surfaceInstanceDetail(surface)
}

// The object's label, plus the part when the side has several surfaces.
function surfaceText(contact: Contact, side: ContactSide, surface: Surface): string {
  const base = surfaceDetail(surface)
  if (contactSideSurfaces(contact, side).length < 2) return base
  const part = surfacePartLabel(surface.surfaceTemplate)
  return part ? `${base} · ${part}` : base
}

// Narrow the contacts to one scenario (via the contact's template).
const scenarioFilter = ref('all')

const scenarioOptions = computed(() => [
  { label: 'All scenarios', value: 'all' },
  ...props.scenarios.map((scenario) => ({ label: scenario.name, value: scenario.id })),
])

function scenarioNamesOf(contact: Contact): string[] {
  return props.scenarios
    .filter((s) => s.contactTemplates.some((t) => t.id === contact.contactTemplateId))
    .map((s) => s.name)
}

const scopedContacts = computed(() => {
  if (scenarioFilter.value === 'all') return props.contacts
  const scenario = props.scenarios.find((s) => s.id === scenarioFilter.value)
  const templateIds = new Set((scenario?.contactTemplates ?? []).map((t) => t.id))
  return props.contacts.filter((c) => templateIds.has(c.contactTemplateId ?? ''))
})

// Surfaces marked "To be sampled" are what's usually recorded, so only they
// are listed at first; the switch reveals every other surface. A surface
// that is ticked always stays listed, so nothing selected is ever hidden.
const showAll = ref(false)

const hasPlanned = computed(() =>
  scopedContacts.value.some((contact) =>
    (['donor', 'recipient'] as const).some((side) =>
      contactSideSurfaces(contact, side).some((surface) => isPlanned(contact, side, surface)),
    ),
  ),
)

// With nothing planned at all, list everything rather than nothing.
const listingAll = computed(() => showAll.value || !hasPlanned.value)

function visibleSurfaces(contact: Contact, side: ContactSide): Surface[] {
  const surfaces = contactSideSurfaces(contact, side)
  if (listingAll.value) return surfaces
  return surfaces.filter(
    (surface) => isPlanned(contact, side, surface) || isSelected(contact, surface),
  )
}

const listedContacts = computed(() =>
  scopedContacts.value.filter(
    (contact) =>
      visibleSurfaces(contact, 'donor').length || visibleSurfaces(contact, 'recipient').length,
  ),
)

// How many surfaces the switch would reveal.
const hiddenCount = computed(() =>
  scopedContacts.value.reduce(
    (sum, contact) =>
      sum +
      (['donor', 'recipient'] as const).reduce(
        (n, side) =>
          n + contactSideSurfaces(contact, side).length - visibleSurfaces(contact, side).length,
        0,
      ),
    0,
  ),
)

interface ContactRow {
  contact: Contact
  contactLabel: string
  scenarioNames: string
  donorLabel: string
  recipientLabel: string
}

function sideText(contact: Contact, side: ContactSide): string {
  return visibleSurfaces(contact, side)
    .map((surface) => surfaceText(contact, side, surface))
    .join(', ')
}

// Flattened, human-readable text per row so the table's filter searches what
// the user actually sees, not raw Contact/Surface objects.
const rows = computed<ContactRow[]>(() =>
  listedContacts.value.map((contact) => ({
    contact,
    contactLabel: contactLabel(contact),
    scenarioNames: scenarioNamesOf(contact).join(', '),
    donorLabel: sideText(contact, 'donor'),
    recipientLabel: sideText(contact, 'recipient'),
  })),
)

// A selection is one surface of one contact, not a bare surface: a batch of
// contacts shares a single item surface, and each of those contacts still
// needs its own sample.
const selectionKey = (contact: Contact, surface: Surface) => `${contact.id}|${surface.id}`

function isSelected(contact: Contact, surface: Surface): boolean {
  return surfaceIds.value.includes(selectionKey(contact, surface))
}

function isPlanned(contact: Contact, side: ContactSide, surface: Surface): boolean {
  return isPlannedSampleSurface(contact, contactTemplateFor(contact), side, surface.id)
}

function toggleSurface(contact: Contact, surface: Surface) {
  const key = selectionKey(contact, surface)
  const next = new Set(surfaceIds.value)
  if (next.has(key)) next.delete(key)
  else next.add(key)
  surfaceIds.value = [...next]
}

// Every selection key of one side, for the header's select-all.
function sideKeys(side: ContactSide): string[] {
  return listedContacts.value.flatMap((contact) =>
    visibleSurfaces(contact, side).map((surface) => selectionKey(contact, surface)),
  )
}

function sideState(side: ContactSide): boolean | 'indeterminate' {
  const keys = sideKeys(side)
  const selected = keys.filter((key) => surfaceIds.value.includes(key)).length
  if (!selected) return false
  return selected === keys.length ? true : 'indeterminate'
}

function toggleSide(side: ContactSide) {
  const keys = sideKeys(side)
  const next = new Set(surfaceIds.value)
  if (sideState(side) === true) keys.forEach((key) => next.delete(key))
  else keys.forEach((key) => next.add(key))
  surfaceIds.value = [...next]
}

// The surfaces marked "To be sampled" in their contact template that have no sample yet.
const plannedKeys = computed(() =>
  scopedContacts.value.flatMap((contact) =>
    (['donor', 'recipient'] as const).flatMap((side) =>
      contactSideSurfaces(contact, side)
        .filter((surface) => isPlanned(contact, side, surface))
        .map((surface) => selectionKey(contact, surface))
        .filter((key) => !props.sampledKeys?.has(key)),
    ),
  ),
)

function selectPlanned() {
  surfaceIds.value = [...new Set([...surfaceIds.value, ...plannedKeys.value])]
}

const view = useTableView(rows, {
  searchFields: ['contactLabel', 'scenarioNames', 'donorLabel', 'recipientLabel'],
})

const columns: TableColumn<ContactRow>[] = [
  { id: 'contactLabel', accessorKey: 'contactLabel', header: sortHeader('Contact') },
  { id: 'scenario', header: 'Scenario' },
  { id: 'donor', header: 'Donor' },
  { id: 'recipient', header: 'Recipient' },
]

const sides = [
  { side: 'donor' as const, label: 'Donor' },
  { side: 'recipient' as const, label: 'Recipient' },
]
</script>

<template>
  <div class="flex flex-col gap-2">
    <div class="flex items-center justify-between gap-3">
      <UInput
        v-model="view.search"
        icon="i-lucide-search"
        placeholder="Keyword Search"
        class="w-full max-w-sm"
      />
      <div class="flex items-center gap-2">
        <UButton
          :label="`Select planned surfaces (${plannedKeys.length})`"
          icon="i-lucide-test-tube"
          variant="outline"
          :disabled="!plannedKeys.length"
          @click="selectPlanned"
        />
        <TableFilterDrawer
          :active-count="scenarioFilter === 'all' ? 0 : 1"
          @reset="scenarioFilter = 'all'"
        >
          <UFormField label="Scenario">
            <USelect v-model="scenarioFilter" :items="scenarioOptions" class="w-full" />
          </UFormField>
        </TableFilterDrawer>
      </div>
    </div>
    <div class="flex flex-wrap items-center justify-between gap-2">
      <p class="text-sm text-muted">
        <UIcon name="i-lucide-test-tube" class="align-middle" /> marks surfaces planned for sampling
        in their contact template.
        <template v-if="!listingAll">Only those are listed.</template>
      </p>
      <USwitch
        v-if="hasPlanned"
        v-model="showAll"
        :label="showAll ? 'Show other surfaces' : `Show other surfaces (${hiddenCount})`"
        size="sm"
      />
    </div>
    <div class="border border-default rounded-md overflow-hidden">
      <UTable
        v-model:sorting="view.sorting"
        :sorting-options="manualSorting"
        :data="view.rows"
        :columns="columns"
        :get-row-id="(row: ContactRow) => row.contact.id"
        :empty="
          scopedContacts.length
            ? 'No surfaces match.'
            : 'No surfaces yet. Add an actual contact first.'
        "
        sticky
        class="max-h-72"
      >
        <template #scenario-cell="{ row }"
          ><ScenarioBadges :names="scenarioNamesOf(row.original.contact)"
        /></template>
        <template v-for="{ side, label } in sides" :key="side" #[`${side}-header`]>
          <label class="flex items-center gap-2 cursor-pointer">
            <UCheckbox
              :model-value="sideState(side)"
              :disabled="!sideKeys(side).length"
              @update:model-value="toggleSide(side)"
            />
            <span class="font-semibold">{{ label }}</span>
          </label>
        </template>
        <template
          v-for="{ side } in sides"
          :key="side"
          #[`${side}-cell`]="{ row: { original: data } }"
        >
          <div class="flex flex-col gap-1">
            <span v-if="!visibleSurfaces(data.contact, side).length" class="text-muted">—</span>
            <label
              v-for="surface in visibleSurfaces(data.contact, side)"
              :key="surface.id"
              class="flex items-center gap-2 cursor-pointer"
            >
              <UCheckbox
                :model-value="isSelected(data.contact, surface)"
                @update:model-value="toggleSurface(data.contact, surface)"
              />
              <span class="flex items-center gap-1.5">
                <UIcon
                  v-if="surfaceInstanceIcon(surface)"
                  :name="surfaceInstanceIcon(surface)!"
                  class="shrink-0"
                />
                {{ surfaceText(data.contact, side, surface) }}
                <UTooltip v-if="isPlanned(data.contact, side, surface)" text="Planned for sampling">
                  <UIcon name="i-lucide-test-tube" class="shrink-0 text-primary" />
                </UTooltip>
              </span>
            </label>
          </div>
        </template>
      </UTable>
    </div>
    <TablePagination
      v-model:page="view.page"
      v-model:page-size="view.pageSize"
      :total="view.total"
    />
  </div>
</template>
