<script setup lang="ts">
import { computed, watch } from 'vue'
import IndividualSelect from '@/components/scenarios/IndividualSelect.vue'
import CategorySelect from '@/components/scenarios/CategorySelect.vue'
import EntitySelect from '@/components/scenarios/EntitySelect.vue'
import { conditionOfItemPartCategoryApi } from '@/api/categories'
import { surfaceInstanceDetail, surfaceLabel, surfacePartLabel } from './contactTemplateLabel'
import { emptySurfaceInstanceDraft, surfaceInstanceDraftAt } from './surfaceInstanceDraft'
import type { SideInstanceDraft } from './surfaceInstanceDraft'
import type { ContactTemplateSurfaceTemplate, Surface } from '@/api/types'

// One side of an actual contact: the individual (or the template's item)
// and, for each of the side's surfaces, whether a new surface is created or
// one from an earlier contact is reused.
const props = defineProps<{
  studyId: string
  label: string
  // The template's surfaces on this side, in order.
  links: ContactTemplateSurfaceTemplate[]
  // Surfaces already created for earlier contacts in this study that match
  // this side's kind (item vs individual) - offered for reuse so e.g. the
  // item a donor touched can be chained on as a recipient's surface in a
  // later contact, instead of always creating a new instance.
  existingSurfaces?: Surface[]
  // Limits the individual picker to individuals of this scenario.
  scenarioId?: string | null
}>()

const draft = defineModel<SideInstanceDraft>({ required: true })

const reusableSurfaces = computed(() => props.existingSurfaces ?? [])

const firstTemplate = computed(() => props.links[0]?.surfaceTemplate ?? null)
const isItemSide = computed(() => !!firstTemplate.value?.itemId)

const slots = computed(() =>
  props.links.map((link, index) => ({
    link,
    index,
    slot: draft.value.surfaces[index] ?? emptySurfaceInstanceDraft(),
  })),
)

// The individual is only needed while a surface is created new.
const needsIndividual = computed(
  () => !isItemSide.value && slots.value.some(({ slot }) => !slot.existingSurfaceId),
)

function surfaceTitle(link: ContactTemplateSurfaceTemplate, index: number): string {
  const part = surfacePartLabel(link.surfaceTemplate)
  const name = props.links.length > 1 ? `Surface ${index + 1}` : 'Surface'
  return part ? `${name}: ${part}` : name
}

function modeOf(index: number): 'new' | 'existing' {
  return draft.value.surfaces[index]?.existingSurfaceId ? 'existing' : 'new'
}

function setMode(index: number, value: 'new' | 'existing') {
  const slot = surfaceInstanceDraftAt(draft.value, index)
  if (value === 'new') slot.existingSurfaceId = null
  else {
    slot.conditionOfItemPartCategoryId = null
    // Picked below; a placeholder keeps the radio on "existing" until then.
    slot.existingSurfaceId = reusableSurfaces.value[0]?.id ?? null
  }
}

// One draft per surface of the template's side. Switching templates (e.g.
// going back and picking a different one) can leave stale picks pointing at
// surfaces that no longer match - start over then.
watch(
  () => props.links,
  (links, previous) => {
    if (previous) draft.value.surfaces = []
    links.forEach((_, index) => surfaceInstanceDraftAt(draft.value, index))
  },
  { immediate: true },
)
</script>

<template>
  <div class="flex flex-col gap-4 p-4 border border-default rounded-lg">
    <h4 class="font-medium">{{ props.label }}</h4>

    <p v-if="!props.links.length" class="text-sm text-muted">
      This contact template has no {{ props.label.toLowerCase() }} defined.
    </p>

    <template v-else>
      <p class="text-sm text-muted">{{ surfaceLabel(firstTemplate) }}</p>

      <IndividualSelect
        v-if="needsIndividual"
        v-model="draft.individualId"
        :study-id="props.studyId"
        :scenario-id="props.scenarioId"
      />

      <div
        v-for="{ link, index, slot } in slots"
        :key="link.surfaceTemplateId"
        class="flex flex-col gap-3"
        :class="{ 'pt-3 border-t border-default': props.links.length > 1 }"
      >
        <div
          v-if="props.links.length > 1 || reusableSurfaces.length || isItemSide"
          class="flex items-center gap-2 text-sm font-medium"
        >
          {{ surfaceTitle(link, index) }}
          <UBadge
            v-if="link.sampled"
            label="To be sampled"
            icon="i-lucide-test-tube"
            color="primary"
            variant="subtle"
            size="sm"
          />
        </div>

        <URadioGroup
          v-if="reusableSurfaces.length"
          :model-value="modeOf(index)"
          orientation="horizontal"
          :items="[
            { label: 'New', value: 'new' },
            { label: 'Reuse an existing surface from this study', value: 'existing' },
          ]"
          @update:model-value="setMode(index, $event as 'new' | 'existing')"
        />

        <template v-if="slot.existingSurfaceId">
          <EntitySelect
            v-model="slot.existingSurfaceId"
            label="Existing surface"
            :options="reusableSurfaces"
            :option-label="(s: Surface) => surfaceInstanceDetail(s)"
          />
          <p class="text-sm text-muted -mt-2">
            Chains this contact onto a surface already created for an earlier contact.
          </p>
        </template>

        <CategorySelect
          v-else-if="isItemSide"
          v-model="slot.conditionOfItemPartCategoryId"
          label="Condition of item part"
          hint="Optional, overrides the template"
          :api="conditionOfItemPartCategoryApi"
        />
      </div>
    </template>
  </div>
</template>
