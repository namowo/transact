<script setup lang="ts">
import { computed, nextTick, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFieldArray, useForm } from 'vee-validate'
import * as yup from 'yup'
import { useToast } from '@nuxt/ui/composables'
import type { StepperItem } from '@nuxt/ui'
import CategorySelect from '@/components/scenarios/CategorySelect.vue'
import ContactTemplateChainEditor from '@/components/scenarios/ContactTemplateChainEditor.vue'
import ContactTemplateCard from '@/components/scenarios/ContactTemplateCard.vue'
import PersistenceCard from '@/components/scenarios/PersistenceCard.vue'
import PersistencePickerDialog from '@/components/scenarios/PersistencePickerDialog.vue'
import { scenarioCategoryApi } from '@/api/categories'
import { getScenario, listScenarios, createScenario, updateScenario } from '@/api/scenarios'
import { getErrorMessage } from '@/api/errors'
import {
  clonePersistenceDraftForDuplication,
  emptyPersistenceDraft,
  isBlankPersistenceDraft,
  isPersistenceEditable,
  persistenceDraftFromPersistence,
  savePersistenceDraft,
} from '@/components/scenarios/persistenceDraft'
import type { PersistenceDraft } from '@/components/scenarios/persistenceDraft'
import type { Persistence, Scenario } from '@/api/types'
import {
  cloneContactTemplateDraftForDuplication,
  cloneContactTemplateDraftsForDuplication,
  contactTemplateChainHasCycle,
  moveContactTemplateInChain,
  saveContactTemplateChain,
  unlinkContactTemplateDraft,
  contactTemplateDraftFromContactTemplate,
  emptyContactTemplateDraft,
  isBlankContactTemplateDraft,
  isContactTemplateChainEnd,
  contactTemplateChainPosition,
  saveContactTemplateDraft,
} from '@/components/scenarios/contactTemplateDraft'
import type { ChainSlot, ContactTemplateDraft } from '@/components/scenarios/contactTemplateDraft'

const props = defineProps<{ studyId: string; id?: string }>()

const route = useRoute()
const router = useRouter()
const toast = useToast()

const studyId = computed(() => props.studyId)
const editingId = computed(() => props.id ?? null)

// When arriving from "Duplicate scenario from another study", this holds the
// source scenario's id - only meaningful in create mode. The form is
// pre-filled from it, but every id is stripped from the drafts first so
// saving creates independent copies rather than editing the original.
const duplicateFromId = computed(() => {
  if (editingId.value !== null) return null
  const raw = route.query.duplicateFrom
  return typeof raw === 'string' && raw ? raw : null
})

const loading = ref(false)
const loadError = ref('')
const submitting = ref(false)
const submitError = ref('')

// Only the study that originally created a scenario may edit it; other
// studies can only link/unlink it via ScenariosList, since it's a shared
// record they don't own.
const owningStudyId = ref<string | null>(null)
const isEditable = computed(
  () => owningStudyId.value === null || owningStudyId.value === studyId.value,
)

// Which step to open, kept in the URL like the study workflow's stepper so
// deep links and reloads land on the same step.
const validSteps = ['details', 'persistence', 'contact-templates'] as const
type StepName = (typeof validSteps)[number]
const stepToPanel: Record<StepName, string> = {
  details: '1',
  persistence: '2',
  'contact-templates': '3',
}
const panelToStep: Record<string, StepName> = {
  '1': 'details',
  '2': 'persistence',
  '3': 'contact-templates',
}

function stepFromQuery(): StepName {
  const step = route.query.step
  return (validSteps as readonly string[]).includes(step as string) ? (step as StepName) : 'details'
}

const activeStep = computed<string>({
  get: () => stepToPanel[stepFromQuery()],
  set: (value) => {
    router.replace({ query: { ...route.query, step: panelToStep[value] ?? 'details' } })
  },
})

const stepItems = computed<StepperItem[]>(() => [
  { value: '1', title: 'Details', slot: '1' },
  { value: '2', title: 'Persistence', slot: '2' },
  {
    value: '3',
    title: `Contact templates (${contactTemplateFields.value.length})`,
    slot: '3',
  },
])

interface ScenarioFormValues {
  realistic: boolean
  scenarioCategoryId: string | null
  persistencies: PersistenceDraft[]
  contactTemplates: ContactTemplateDraft[]
}

// UInputNumber emits NaN (not null) when cleared, so every optional numeric
// field needs this transform before its other checks run - otherwise
// clearing the field makes yup's nullable() type check fail with a
// confusing "must be a number" error on a field the user left empty.
const nanToNull = (value: unknown) =>
  typeof value === 'number' && Number.isNaN(value) ? null : value

const persistenceSchema = yup.object({
  intervalOfPersistence: yup
    .number()
    .transform(nanToNull)
    .nullable()
    .min(0, 'Interval of persistence must be zero or greater.'),
  temperature: yup.number().transform(nanToNull).nullable().defined(),
  humidity: yup
    .number()
    .transform(nanToNull)
    .nullable()
    .min(0, 'Humidity must be between 0 and 100%.')
    .max(1, 'Humidity must be between 0 and 100%.'),
  uvIrradiation: yup
    .number()
    .transform(nanToNull)
    .nullable()
    .min(0, 'UV irradiation must be zero or greater.'),
  indoors: yup.boolean().defined(),
  changeOverTime: yup.boolean().defined(),
  descriptionOfDisturbance: yup.string().nullable().defined(),
  geographicLocationCategoryId: yup.string().nullable().defined(),
})

const schema = yup.object({
  realistic: yup.boolean().defined(),
  scenarioCategoryId: yup.string().nullable().required('Please select a scenario category.'),
  persistencies: yup.array().of(persistenceSchema),
  contactTemplates: yup.array().of(
    yup.object({
      duration: yup
        .number()
        .transform(nanToNull)
        .nullable()
        .min(0, 'Duration must be zero or greater.'),
      contactArea: yup
        .number()
        .transform(nanToNull)
        .nullable()
        .min(0, 'Contact area must be zero or greater.'),
      temperature: yup.number().transform(nanToNull).nullable().defined(),
      humidity: yup
        .number()
        .transform(nanToNull)
        .nullable()
        .min(0, 'Humidity must be between 0 and 100%.')
        .max(1, 'Humidity must be between 0 and 100%.'),
      uvIrradiation: yup
        .number()
        .transform(nanToNull)
        .nullable()
        .min(0, 'UV irradiation must be zero or greater.'),
    }),
  ),
})

const { defineField, errors, handleSubmit, setValues, values } = useForm<ScenarioFormValues>({
  validationSchema: schema,
  initialValues: {
    realistic: true,
    scenarioCategoryId: null,
    persistencies: [],
    contactTemplates: [emptyContactTemplateDraft()],
  },
})

const [realistic] = defineField('realistic')
const [scenarioCategoryId] = defineField('scenarioCategoryId')

const {
  fields: persistenceFields,
  push: pushPersistence,
  remove: removePersistenceField,
} = useFieldArray<PersistenceDraft>('persistencies')

const {
  fields: contactTemplateFields,
  push: pushContactTemplate,
  remove: removeContactTemplateField,
} = useFieldArray<ContactTemplateDraft>('contactTemplates')

const collapsedPersistencies = ref<boolean[]>([])
const collapsedContactTemplates = ref<boolean[]>([false])

const studyScenarios = ref<Scenario[]>([])
const studyScenariosLoading = ref(false)
const persistencePickerVisible = ref(false)

// The picker browses this study's scenarios, then the persistencies on
// whichever one is opened - only those already belonging to this study, and
// not already used on the current draft, since picking one duplicates it
// below (so editing the copy never silently changes another scenario's
// data).
const pickableScenarios = computed(() => {
  const usedIds = new Set(values.persistencies.map((p) => p.id).filter((id): id is string => !!id))
  return studyScenarios.value
    .filter((scenario) => scenario.id !== editingId.value)
    .map((scenario) => ({
      ...scenario,
      persistencies: scenario.persistencies.filter(
        (p) => p.owningStudyId === studyId.value && !usedIds.has(p.id),
      ),
    }))
})

const hasPickablePersistencies = computed(() =>
  pickableScenarios.value.some((scenario) => scenario.persistencies.length > 0),
)

onMounted(async () => {
  studyScenariosLoading.value = true
  listScenarios()
    .then((data) => {
      studyScenarios.value = data.filter((scenario) =>
        scenario.studies.some((s) => s.id === studyId.value),
      )
    })
    .finally(() => (studyScenariosLoading.value = false))

  if (editingId.value !== null) {
    loading.value = true
    try {
      const scenario = await getScenario(editingId.value)
      owningStudyId.value = scenario.owningStudyId ?? null
      const persistencies = scenario.persistencies.map((p) => persistenceDraftFromPersistence(p))
      const contactTemplates = scenario.contactTemplates.length
        ? scenario.contactTemplates.map(contactTemplateDraftFromContactTemplate)
        : [emptyContactTemplateDraft()]
      setValues({
        realistic: !!scenario.realistic,
        scenarioCategoryId: scenario.scenarioCategoryId ?? null,
        persistencies,
        contactTemplates,
      })
      // Existing entries start collapsed so the form doesn't open on a wall of
      // fields; freshly-added ones start expanded.
      collapsedPersistencies.value = persistencies.map(() => true)
      collapsedContactTemplates.value = contactTemplates.map(
        () => scenario.contactTemplates.length > 0,
      )
    } catch {
      loadError.value = 'Could not load this scenario.'
    } finally {
      loading.value = false
    }
    return
  }

  if (duplicateFromId.value === null) return

  loading.value = true
  try {
    const scenario = await getScenario(duplicateFromId.value)
    const persistencies = scenario.persistencies.map((p) =>
      clonePersistenceDraftForDuplication(persistenceDraftFromPersistence(p)),
    )
    const contactTemplates = scenario.contactTemplates.length
      ? cloneContactTemplateDraftsForDuplication(
          scenario.contactTemplates.map(contactTemplateDraftFromContactTemplate),
        )
      : [emptyContactTemplateDraft()]
    setValues({
      realistic: !!scenario.realistic,
      scenarioCategoryId: scenario.scenarioCategoryId ?? null,
      persistencies,
      contactTemplates,
    })
    collapsedPersistencies.value = persistencies.map(() => true)
    collapsedContactTemplates.value = contactTemplates.map(
      () => scenario.contactTemplates.length > 0,
    )
  } catch {
    loadError.value = 'Could not load the source scenario to duplicate.'
  } finally {
    loading.value = false
  }
})

function addPersistence() {
  collapsedPersistencies.value = collapsedPersistencies.value.map(() => true)
  pushPersistence(emptyPersistenceDraft())
  collapsedPersistencies.value.push(false)
}

// Duplicated, not linked: this scenario gets its own independent copy, so
// editing it here can't silently change the persistence on another scenario
// that also uses it.
function addExistingPersistence(persistence: Persistence) {
  collapsedPersistencies.value = collapsedPersistencies.value.map(() => true)
  pushPersistence(clonePersistenceDraftForDuplication(persistenceDraftFromPersistence(persistence)))
  collapsedPersistencies.value.push(false)
}

function removePersistence(index: number) {
  removePersistenceField(index)
  collapsedPersistencies.value.splice(index, 1)
}

// Opens a contact template's card (from the chain overview) and scrolls to it.
function openContactTemplate(uid: string) {
  const index = contactTemplateFields.value.findIndex((f) => f.value.uid === uid)
  if (index === -1) return
  collapsedContactTemplates.value[index] = false
  void nextTick(() =>
    document
      .getElementById(`contact-template-${uid}`)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' }),
  )
}

function addContactTemplate() {
  collapsedContactTemplates.value = collapsedContactTemplates.value.map(() => true)
  pushContactTemplate(emptyContactTemplateDraft())
  collapsedContactTemplates.value.push(false)
}

function moveInChain(payload: { uid: string; slot: ChainSlot }) {
  moveContactTemplateInChain(
    contactTemplateFields.value.map((f) => f.value),
    payload.uid,
    payload.slot,
  )
}

function removeContactTemplate(index: number) {
  const removed = contactTemplateFields.value[index]?.value
  if (removed)
    unlinkContactTemplateDraft(
      contactTemplateFields.value.map((f) => f.value),
      removed.uid,
    )
  removeContactTemplateField(index)
  collapsedContactTemplates.value.splice(index, 1)
}

// Copies this card's own values into a new card in the same scenario - a
// quick way to reuse one contact template as the starting point for a
// near-identical one, without round-tripping through another study.
function duplicateContactTemplate(index: number) {
  collapsedContactTemplates.value = collapsedContactTemplates.value.map(() => true)
  pushContactTemplate(
    cloneContactTemplateDraftForDuplication(contactTemplateFields.value[index]!.value),
  )
  collapsedContactTemplates.value.push(false)
}

// The workflow mirrors the study stepper: details, persistence, contact
// templates. Saving is only allowed once each step has real content -
// otherwise the user is nudged back to whichever step is still empty.
function firstIncompleteStep(): { step: StepName; message: string } | null {
  if (!values.scenarioCategoryId) {
    return { step: 'details', message: 'Please choose a scenario category before saving.' }
  }
  if (!values.persistencies.some((p) => !isBlankPersistenceDraft(p))) {
    return {
      step: 'persistence',
      message: 'Add at least one persistence before saving this scenario.',
    }
  }
  if (!values.contactTemplates.some((c) => !isBlankContactTemplateDraft(c))) {
    return {
      step: 'contact-templates',
      message: 'Add at least one contact template before saving this scenario.',
    }
  }
  if (contactTemplateChainHasCycle(values.contactTemplates)) {
    return {
      step: 'contact-templates',
      message: 'The contact chain loops back on itself. Rearrange the chain.',
    }
  }
  return null
}

const onSubmit = handleSubmit(async (formValues) => {
  if (!isEditable.value) return

  const incomplete = firstIncompleteStep()
  if (incomplete) {
    activeStep.value = stepToPanel[incomplete.step]
    toast.add({
      color: 'warning',
      title: 'Scenario incomplete',
      description: incomplete.message,
      duration: 5000,
    })
    return
  }

  submitting.value = true
  submitError.value = ''
  try {
    const persistenceIds: string[] = []
    for (const persistence of formValues.persistencies) {
      const persistenceId = await savePersistenceDraft(persistence, studyId.value)
      if (persistenceId) persistenceIds.push(persistenceId)
    }

    const payload = {
      realistic: formValues.realistic,
      scenarioCategoryId: formValues.scenarioCategoryId,
      persistenceIds: Array.from(new Set(persistenceIds)),
      // Links are only set on create; on edit, sending them would unlink the
      // scenario from other studies that reuse it.
      ...(editingId.value === null
        ? { owningStudyId: studyId.value, studyIds: [studyId.value] }
        : {}),
    }

    const scenario = editingId.value
      ? await updateScenario(editingId.value, payload)
      : await createScenario(payload)

    const contactTemplateIds: string[] = []
    for (const contactTemplate of formValues.contactTemplates) {
      contactTemplateIds.push(await saveContactTemplateDraft(contactTemplate, scenario.id))
    }
    await updateScenario(scenario.id, { contactTemplateIds })
    await saveContactTemplateChain(formValues.contactTemplates, contactTemplateIds)

    router.push({
      name: 'studies-edit',
      params: { id: studyId.value },
      query: { step: 'planning' },
    })
  } catch (err) {
    // E.g. the study already has a scenario with this name.
    submitError.value = getErrorMessage(err, 'Could not save the scenario. Please try again.')
  } finally {
    submitting.value = false
  }
})

function onCancel() {
  router.push({
    name: 'studies-edit',
    params: { id: studyId.value },
    query: { step: 'planning' },
  })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-1">
      <UButton
        label="Back to study"
        icon="i-lucide-arrow-left"
        variant="ghost"
        size="sm"
        class="self-start -ml-3!"
        @click="onCancel"
      />
      <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">
        {{
          editingId !== null
            ? 'Edit scenario'
            : duplicateFromId !== null
              ? 'Duplicate scenario'
              : 'Add scenario'
        }}
      </h1>
    </div>

    <UAlert
      v-if="duplicateFromId !== null && !loading && !loadError"
      color="info"
      variant="outline"
      description="Review and adjust the duplicated data below, then save to create it as a new scenario in this study."
    />

    <div v-if="loading" class="flex flex-col gap-6" aria-busy="true">
      <USkeleton class="h-8 w-full max-w-xl" />
      <div v-for="n in 4" :key="n" class="flex flex-col gap-2">
        <USkeleton class="h-4 w-32" />
        <USkeleton class="h-10 w-full" />
      </div>
    </div>

    <UAlert v-else-if="loadError" color="error" variant="outline" :description="loadError" />

    <UAlert
      v-else-if="!isEditable"
      color="info"
      variant="outline"
      description="This scenario was created for another study, so it can only be edited there. You can still view it here, or remove it from this study on the scenarios list."
    />

    <form v-else class="flex flex-col gap-4" @submit.prevent="onSubmit">
      <UStepper v-model="activeStep" :items="stepItems" :linear="false" class="bg-transparent!">
        <template #1>
          <div class="flex flex-col gap-4 max-w-2xl">
            <div class="flex flex-col gap-2">
              <CategorySelect
                v-model="scenarioCategoryId"
                label="Scenario category"
                description="Use the label that you are also using in the sheet 'Activity Scenarios'. Provide the corresponding reference profiles in the sheet 'Reference Profiles'."
                :api="scenarioCategoryApi"
              />
              <UAlert
                v-if="errors.scenarioCategoryId"
                color="error"
                variant="subtle"
                :description="errors.scenarioCategoryId"
              />
            </div>

            <div class="flex items-center gap-2">
              <USwitch v-model="realistic" id="realistic" />
              <label for="realistic" class="text-sm">Realistic scenario</label>
            </div>

            <div class="flex justify-end mt-2">
              <UButton
                label="Continue"
                trailing-icon="i-lucide-arrow-right"
                @click="activeStep = '2'"
              />
            </div>
          </div>
        </template>

        <template #2>
          <div class="flex flex-col gap-4">
            <p
              v-if="persistenceFields.length === 0"
              class="text-sm text-surface-500 dark:text-surface-400"
            >
              No persistence linked yet.
            </p>

            <PersistenceCard
              v-for="(persistenceField, index) in persistenceFields"
              :key="persistenceField.key"
              v-model="persistenceField.value"
              :errors="errors"
              :index="index"
              :collapsed="collapsedPersistencies[index]"
              :removable="true"
              :editable="isPersistenceEditable(persistenceField.value, studyId)"
              @update:collapsed="collapsedPersistencies[index] = $event"
              @remove="removePersistence(index)"
            />

            <div class="flex gap-2">
              <UButton
                label="Add new persistence"
                icon="i-lucide-plus"
                variant="outline"
                @click="addPersistence"
              />
              <UButton
                label="Duplicate a persistence from this study"
                icon="i-lucide-copy"
                variant="outline"
                :loading="studyScenariosLoading"
                :disabled="!hasPickablePersistencies"
                @click="persistencePickerVisible = true"
              />
            </div>

            <PersistencePickerDialog
              v-model:visible="persistencePickerVisible"
              :scenarios="pickableScenarios"
              @select="addExistingPersistence"
            />

            <div class="flex justify-between mt-2">
              <UButton
                label="Back"
                icon="i-lucide-arrow-left"
                variant="ghost"
                @click="activeStep = '1'"
              />
              <UButton
                label="Continue"
                trailing-icon="i-lucide-arrow-right"
                @click="activeStep = '3'"
              />
            </div>
          </div>
        </template>

        <template #3>
          <div class="flex flex-col gap-4">
            <ContactTemplateChainEditor
              v-if="contactTemplateFields.length > 0"
              :drafts="contactTemplateFields.map((f) => f.value)"
              @move="moveInChain"
              @select="openContactTemplate"
            />
            <ContactTemplateCard
              v-for="(contactTemplateField, index) in contactTemplateFields"
              :key="contactTemplateField.key"
              v-model="contactTemplateField.value"
              :errors="errors"
              :index="index"
              :collapsed="collapsedContactTemplates[index]"
              :id="`contact-template-${contactTemplateField.value.uid}`"
              :removable="contactTemplateFields.length > 1"
              :chain-position="
                contactTemplateChainPosition(
                  contactTemplateFields.map((f) => f.value),
                  contactTemplateField.value.uid,
                )
              "
              :chain-end="
                isContactTemplateChainEnd(
                  contactTemplateFields.map((f) => f.value),
                  contactTemplateField.value.uid,
                )
              "
              @update:collapsed="collapsedContactTemplates[index] = $event"
              @remove="removeContactTemplate(index)"
              @duplicate="duplicateContactTemplate(index)"
            />

            <UButton
              label="Add contact template"
              icon="i-lucide-plus"
              variant="outline"
              class="self-start"
              @click="addContactTemplate"
            />

            <div class="flex justify-start mt-2">
              <UButton
                label="Back"
                icon="i-lucide-arrow-left"
                variant="ghost"
                @click="activeStep = '2'"
              />
            </div>
          </div>
        </template>
      </UStepper>

      <USeparator />

      <UAlert v-if="submitError" color="error" variant="outline" :description="submitError" />

      <div class="flex gap-2 mt-2">
        <UButton
          type="submit"
          :label="editingId === null ? 'Add scenario' : 'Save changes'"
          :loading="submitting"
        />
        <UButton label="Cancel" variant="ghost" type="button" @click="onCancel" />
      </div>
    </form>
  </div>
</template>
