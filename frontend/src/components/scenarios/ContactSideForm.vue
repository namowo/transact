<script setup lang="ts">
import { computed, ref } from 'vue'
import { useConfirm } from '@/composables/useConfirm'
import { deleteSurfaceTemplate } from '@/api/surfaceTemplates'
import ItemSelect from './ItemSelect.vue'
import SurfaceTemplateForm from './SurfaceTemplateForm.vue'
import { useSurfaceSummary } from './surfaceSummary'
import {
  defaultSampled,
  emptyContactSideDraft,
  emptySurfaceSlotDraft,
} from './contactTemplateDraft'
import type { ContactSideDraft, SurfaceSlotDraft } from './contactTemplateDraft'
import type { ContactSide } from '@/api/types'

// One side (donor or recipient) of a contact template: an individual or an
// item, touched on one or more of its surfaces, each of which can be marked
// as planned for sampling.
const props = defineProps<{
  side: ContactSide
  label: string
  // Whether this contact template ends its chain; decides the default marks.
  chainEnd: boolean
}>()

const draft = defineModel<ContactSideDraft>({ required: true })

const confirm = useConfirm()

const kindOptions = [
  { label: 'Individual', value: 'individual' as const, icon: 'i-lucide-user' },
  { label: 'Item', value: 'item' as const, icon: 'i-lucide-package' },
]

// Locked once a surface of this side has been saved - switching
// Individual/Item on saved records would leave stale data in the other
// kind's fields. To change it, all surfaces must be removed first.
const locked = computed(
  () => draft.value.kind !== null && draft.value.surfaces.some((slot) => slot.id !== null),
)

// Derived from the selected item, not persisted on the draft - scopes the
// item part pickers to that item's category.
const itemCategoryId = ref<string | null>(null)

const { surfaceSummary, refreshNames } = useSurfaceSummary()

// The surface whose details are open in the drawer. Surfaces are listed as
// one-line summaries; their fields are edited in the drawer.
const editingKey = ref<string | null>(null)
const editingIndex = computed(() =>
  draft.value.surfaces.findIndex((slot) => slot.key === editingKey.value),
)
const editingSlot = computed(() => draft.value.surfaces[editingIndex.value] ?? null)
const drawerOpen = computed({
  get: () => editingSlot.value !== null,
  set: (open) => {
    if (open) return
    editingKey.value = null
    // A category may have been added inline; show its name in the row.
    void refreshNames()
  },
})

function surfaceTitle(index: number): string {
  return draft.value.surfaces.length > 1 ? `Surface ${index + 1}` : 'Surface'
}

function addSurface() {
  const slot = emptySurfaceSlotDraft(
    draft.value.sampledTouched
      ? draft.value.surfaces.some((s) => s.sampled)
      : defaultSampled(props.side, props.chainEnd),
  )
  draft.value.surfaces.push(slot)
  editingKey.value = slot.key
}

function setSampled(slot: SurfaceSlotDraft, value: boolean) {
  slot.sampled = value
  draft.value.sampledTouched = true
}

function removeSlot(slot: SurfaceSlotDraft) {
  if (editingKey.value === slot.key) editingKey.value = null
  const remaining = draft.value.surfaces.filter((s) => s.key !== slot.key)
  // Removing the last surface resets the side, so a different kind can be chosen.
  if (remaining.length) draft.value.surfaces = remaining
  else draft.value = emptyContactSideDraft()
}

function confirmRemove(slot: SurfaceSlotDraft, index: number) {
  if (!slot.id) {
    removeSlot(slot)
    return
  }
  const last = draft.value.surfaces.length === 1
  confirm.require({
    message: last
      ? `Delete surface ${index + 1}? With no surface left, you'll be able to choose Individual or Item again.`
      : `Delete surface ${index + 1} of the ${props.label.toLowerCase()}?`,
    header: 'Delete surface',
    rejectLabel: 'Cancel',
    acceptLabel: 'Delete',
    acceptColor: 'error',
    accept: async () => {
      await deleteSurfaceTemplate(slot.id!)
      removeSlot(slot)
    },
  })
}
</script>

<template>
  <div class="flex flex-col gap-4 p-4 border border-default rounded-lg">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h4 class="font-medium">{{ props.label }}</h4>
      <URadioGroup
        v-model="draft.kind"
        :items="kindOptions"
        indicator="hidden"
        orientation="horizontal"
        variant="table"
        :disabled="locked"
      />
    </div>

    <p v-if="locked" class="text-sm text-muted">
      Individual/Item can't be changed after saving. Delete all surfaces of this side to start over
      with a different kind.
    </p>

    <p v-if="draft.kind === null" class="text-sm text-muted">
      Choose Individual or Item to continue.
    </p>

    <template v-else>
      <p v-if="draft.kind === 'individual'" class="text-sm text-muted">
        The individual itself is chosen later, during data entry.
      </p>
      <template v-else>
        <ItemSelect v-model="draft.itemId" v-model:item-category-id="itemCategoryId" />
        <p v-if="!draft.itemId" class="text-sm text-muted">Select an item above to continue.</p>
      </template>

      <ul class="flex flex-col divide-y divide-default border border-default rounded-md">
        <li
          v-for="(slot, index) in draft.surfaces"
          :key="slot.key"
          class="flex items-center gap-2 px-3 py-2 cursor-pointer hover:bg-elevated/50"
          @click="editingKey = slot.key"
        >
          <div class="flex min-w-0 flex-1 flex-col">
            <span class="text-sm font-medium">{{ surfaceTitle(index) }}</span>
            <span class="truncate text-sm text-muted">
              {{ surfaceSummary(slot.surface, draft.kind) }}
            </span>
          </div>
          <USwitch
            :model-value="slot.sampled"
            label="To be sampled"
            size="sm"
            @click.stop
            @update:model-value="setSampled(slot, $event)"
          />
          <UButton
            icon="i-lucide-pencil"
            color="neutral"
            variant="ghost"
            size="sm"
            :aria-label="`Edit ${surfaceTitle(index).toLowerCase()}`"
            @click.stop="editingKey = slot.key"
          />
        </li>
      </ul>

      <UButton
        label="Add surface"
        icon="i-lucide-plus"
        variant="outline"
        size="sm"
        class="self-start"
        @click="addSurface"
      />
    </template>
    <USlideover
      v-model:open="drawerOpen"
      :title="editingSlot ? `${props.label} · ${surfaceTitle(editingIndex)}` : ''"
      :description="
        draft.kind === 'individual'
          ? 'A part of the individual touched in this contact.'
          : 'A part of the item touched in this contact.'
      "
      :ui="{ footer: 'justify-between' }"
    >
      <template #body>
        <div v-if="editingSlot && draft.kind" class="flex flex-col gap-4">
          <USwitch
            :model-value="editingSlot.sampled"
            label="To be sampled"
            description="Samples are planned on this surface; it can be selected in one step when recording samples."
            @update:model-value="setSampled(editingSlot, $event)"
          />
          <USeparator />
          <SurfaceTemplateForm
            v-model="editingSlot.surface"
            :kind="draft.kind"
            :item-category-id="itemCategoryId"
            :disabled="draft.kind === 'item' && !draft.itemId"
          />
        </div>
      </template>
      <template #footer>
        <UButton
          v-if="editingSlot && (draft.surfaces.length > 1 || editingSlot.id)"
          :label="editingSlot.id ? 'Delete surface' : 'Remove surface'"
          icon="i-lucide-trash-2"
          color="error"
          variant="outline"
          @click="confirmRemove(editingSlot, editingIndex)"
        />
        <span v-else />
        <UButton label="Done" icon="i-lucide-check" @click="drawerOpen = false" />
      </template>
    </USlideover>
  </div>
</template>
