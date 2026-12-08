<script setup lang="ts">
import { computed, watch } from 'vue'
import CollapsibleCard from '@/components/ui/CollapsibleCard.vue'
import ContactSideForm from './ContactSideForm.vue'
import CategorySelect from './CategorySelect.vue'
import DurationValueInput from './DurationValueInput.vue'
import FieldLabel from './FieldLabel.vue'
import { applyDefaultSampling } from './contactTemplateDraft'
import { usePercentModel } from './percent'
import {
  activityCategoryApi,
  pressureEstimateApi,
  frictionAppliedEstimateApi,
} from '@/api/categories'
import type { ContactSideDraft, ContactTemplateDraft } from './contactTemplateDraft'
import type { TabsItem } from '@nuxt/ui'

const props = defineProps<{
  index: number
  removable: boolean
  // Whether no other contact template follows this one in its chain.
  chainEnd: boolean
  // Its step in a chain, or null when it isn't chained.
  chainPosition: { step: number; length: number } | null
  errors: Partial<Record<string, string | undefined>>
}>()

const emit = defineEmits<{ remove: []; duplicate: [] }>()

const draft = defineModel<ContactTemplateDraft>({ required: true })
const collapsed = defineModel<boolean>('collapsed', { default: false })

const humidityPercent = usePercentModel(
  computed({
    get: () => draft.value.humidity,
    set: (value) => (draft.value.humidity = value),
  }),
)

function errorFor(field: string): string | undefined {
  return props.errors[`contactTemplates[${props.index}].${field}`]
}

// Short side summary for the collapsed header, e.g. "Individual (2 surfaces)".
function sideSummary(side: ContactSideDraft): string {
  if (side.kind === null) return '—'
  const kind = side.kind === 'individual' ? 'Individual' : 'Item'
  const count = side.surfaces.length
  return count > 1 ? `${kind} (${count} surfaces)` : kind
}

const indoorsId = `indoors-${crypto.randomUUID()}`

const toBeSampledCount = computed(
  () =>
    [draft.value.donor, draft.value.recipient]
      .flatMap((side) => (side.kind === null ? [] : side.surfaces))
      .filter((slot) => slot.sampled).length,
)

// Fields are split over tabs; a tab with an error shows a badge so the error
// isn't hidden behind another tab.
const tabErrorCount = (fields: string[]) => fields.filter((f) => errorFor(f)).length

const tabs = computed<TabsItem[]>(() => {
  const contactErrors = tabErrorCount(['duration', 'contactArea'])
  const conditionErrors = tabErrorCount(['humidity', 'uvIrradiation'])
  return [
    {
      label: 'Donor & recipient',
      value: 'sides',
      slot: 'sides' as const,
      icon: 'i-lucide-arrow-right-left',
    },
    {
      label: 'Contact',
      value: 'contact',
      slot: 'contact' as const,
      icon: 'i-lucide-hand',
      badge: contactErrors ? { label: String(contactErrors), color: 'error' as const } : undefined,
    },
    {
      label: 'Conditions',
      value: 'conditions',
      slot: 'conditions' as const,
      icon: 'i-lucide-thermometer',
      badge: conditionErrors
        ? { label: String(conditionErrors), color: 'error' as const }
        : undefined,
    },
  ]
})

// Until the user sets them, the "To be sampled" marks follow the chain: the
// recipient of a chain's last contact template is sampled by default.
watch(
  () => [props.chainEnd, draft.value.donor.kind, draft.value.recipient.kind] as const,
  () => applyDefaultSampling(draft.value, props.chainEnd),
  { immediate: true },
)
</script>

<template>
  <CollapsibleCard v-model:collapsed="collapsed" scroll-on-expand class="scroll-mt-4">
    <template #header>
      <span class="font-semibold">{{ draft.name || `Contact template #${props.index + 1}` }}</span>
      <UBadge
        v-if="props.chainPosition"
        :label="`Chain step ${props.chainPosition.step} of ${props.chainPosition.length}`"
        icon="i-lucide-link"
        color="primary"
        variant="subtle"
      />
      <span class="text-sm text-muted">
        {{ sideSummary(draft.donor) }} → {{ sideSummary(draft.recipient) }}
      </span>
      <UBadge
        v-if="toBeSampledCount"
        :label="`${toBeSampledCount} to be sampled`"
        icon="i-lucide-test-tube"
        color="neutral"
        variant="outline"
      />
    </template>

    <div class="flex flex-col gap-4">
      <UFormField label="Name" hint="Optional">
        <UInput v-model="draft.name" placeholder="e.g. Handshake" class="w-full" />
      </UFormField>

      <UTabs
        :items="tabs"
        default-value="sides"
        variant="link"
        :unmount-on-hide="false"
        class="w-full"
      >
        <template #sides>
          <div class="pt-4">
            <div class="flex flex-col gap-1">
              <div class="grid grid-cols-1 md:grid-cols-2 gap-4">
                <ContactSideForm
                  v-model="draft.donor"
                  side="donor"
                  label="Donor"
                  :chain-end="props.chainEnd"
                />
                <ContactSideForm
                  v-model="draft.recipient"
                  side="recipient"
                  label="Recipient"
                  :chain-end="props.chainEnd"
                />
              </div>
              <p class="text-sm text-muted">
                Add a surface for each part of the individual or item the contact touches. Mark the
                surfaces you plan to take samples from as "To be sampled"; this lets you select them
                in one step when recording samples. By default, the recipient of the last contact
                template in a chain is marked.
              </p>
            </div>
          </div>
        </template>
        <template #contact>
          <div class="flex flex-col gap-4 pt-4">
            <UFormField label="Duration" hint="Optional" :error="errorFor('duration')">
              <DurationValueInput v-model="draft.duration" :invalid="!!errorFor('duration')" />
            </UFormField>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <CategorySelect
                v-model="draft.pressureEstimateId"
                label="Pressure estimate"
                hint="Optional"
                :api="pressureEstimateApi"
                :allow-add="false"
              />
              <CategorySelect
                v-model="draft.frictionAppliedEstimateId"
                label="Friction applied estimate"
                hint="Optional"
                :api="frictionAppliedEstimateApi"
                :allow-add="false"
              />
            </div>

            <UFormField label="Contact area" :error="errorFor('contactArea')">
              <UFieldGroup>
                <UInputNumber
                  v-model="draft.contactArea"
                  :step="0.01"
                  orientation="vertical"
                  class="w-full"
                />
                <UBadge color="neutral" variant="outline" size="lg" label="cm²" />
              </UFieldGroup>
            </UFormField>

            <CategorySelect
              v-model="draft.activityCategoryId"
              label="Activity"
              :api="activityCategoryApi"
            />

            <UFormField label="Description of contact" hint="Optional">
              <UTextarea v-model="draft.descriptionOfContact" :rows="2" class="w-full" />
            </UFormField>
          </div>
        </template>
        <template #conditions>
          <div class="flex flex-col gap-4 pt-4">
            <div class="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <UFormField label="Temperature">
                <UFieldGroup>
                  <UInputNumber v-model="draft.temperature" orientation="vertical" class="w-full" />
                  <UBadge color="neutral" variant="outline" size="lg" label="°C" />
                </UFieldGroup>
              </UFormField>
              <UFormField label="Humidity" :error="errorFor('humidity')">
                <UFieldGroup>
                  <UInputNumber
                    v-model="humidityPercent"
                    orientation="vertical"
                    :min="0"
                    :max="100"
                    class="w-full"
                  />
                  <UBadge color="neutral" variant="outline" size="lg" label="%" />
                </UFieldGroup>
              </UFormField>
              <UFormField :error="errorFor('uvIrradiation')">
                <template #label>
                  <FieldLabel
                    label="UV irradiation"
                    description="Record UV radiation exposure (type and intensity in mW/cm²) during contact. For orientation: no direct light (ambient indoor lighting like fluorescent or LED bulbs with minimal UV exposure, no direct sunlight): mostly UVA 0.0001–0.02 mW/cm²; sunlight exposure (direct or indirect exposure to natural sunlight (outdoors), intensity varies with time of day, geography, and weather condition): UVA and UVB (natural solar) 0.5–10+ mW/cm²."
                  />
                </template>
                <UFieldGroup>
                  <UInputNumber
                    v-model="draft.uvIrradiation"
                    :step="0.0001"
                    orientation="vertical"
                    class="w-full"
                  />
                  <UBadge color="neutral" variant="outline" size="lg" label="mW/cm²" />
                </UFieldGroup>
              </UFormField>
            </div>
            <div class="flex items-center gap-2">
              <USwitch :id="indoorsId" v-model="draft.indoors" />
              <label :for="indoorsId" class="text-sm">Indoors</label>
            </div>
          </div>
        </template>
      </UTabs>

      <USeparator />

      <div class="flex gap-2">
        <UButton
          label="Duplicate this contact template"
          icon="i-lucide-copy-plus"
          variant="outline"
          @click="emit('duplicate')"
        />
        <UButton
          label="Remove contact template"
          icon="i-lucide-trash-2"
          color="error"
          variant="outline"
          :disabled="!props.removable"
          @click="emit('remove')"
        />
      </div>
    </div>
  </CollapsibleCard>
</template>
