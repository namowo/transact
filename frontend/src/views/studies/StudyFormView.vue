<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { useFieldArray, useForm } from 'vee-validate'
import * as yup from 'yup'
import type { StepperItem } from '@nuxt/ui'
import { useConfirm } from '@/composables/useConfirm'
import { doiSchema, normalizeDoi } from '@/constants/doi'
import { createStudy, deleteStudy, getStudy, updateStudy } from '@/api/studies'
import { listLaboratories } from '@/api/laboratories'
import { useAuthStore } from '@/stores/auth'
import { useTourStore } from '@/stores/tour'
import {
  canEditStudy,
  canEnterStudyData,
  isStudyLocked,
  provideStudyLaboratory,
  provideStudyReadOnly,
  provideStudyVersion,
} from '@/composables/useStudyAccess'
import ScenariosList from '@/components/scenarios/ScenariosList.vue'
import PlanningChecklistModal from '@/components/studies/PlanningChecklistModal.vue'
import StudyReviewPanel from '@/components/studies/review/StudyReviewPanel.vue'
import { reviewStatusLabels } from '@/components/studies/review/reviewLabels'
import { useUnlockStudy } from '@/components/studies/review/useUnlockStudy'
import { getStudyReview } from '@/api/studyReview'
import { getErrorMessage } from '@/api/errors'
import DataEntryView from '@/views/data/DataEntryView.vue'
import type {
  Laboratory,
  Study,
  StudyCreate,
  StudyReview,
  StudyUpdate,
  StudyVersion,
} from '@/api/types'

const props = defineProps<{ id?: string; version?: StudyVersion }>()

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()
const confirm = useConfirm()
const tour = useTourStore()

const editingId = computed(() => props.id ?? null)
const loadingStudy = ref(false)
const loadError = ref('')
const loadedStudy = ref<Study | null>(null)

// The published version (All studies): the data as it passed its quality
// check, for everyone - read-only. The details are always the current ones.
const published = computed(() => props.version === 'published')
provideStudyVersion(computed(() => (published.value ? 'published' : 'current')))
const hasPublishedVersion = computed(
  () => !!loadedStudy.value?.published && !!loadedStudy.value.qualityCheckPassed,
)
// Who may open the study as it is now, from its published version.
const canOpenCurrent = computed(
  () =>
    !!loadedStudy.value &&
    (canEditStudy(loadedStudy.value, auth.user) || auth.canSeeCurrentStudies),
)

// Studies of other laboratories can be opened but not changed.
const otherLaboratory = computed(
  () =>
    editingId.value !== null && !!loadedStudy.value && !canEditStudy(loadedStudy.value, auth.user),
)
const readOnly = computed(() => published.value || otherLaboratory.value)
// A study that passed its quality check has its data locked until its
// laboratory starts a new version. Its details stay editable: corrections
// to them are minor edits, which go public right away.
const locked = computed(() => editingId.value !== null && isStudyLocked(loadedStudy.value))
// No planning, data entry, purpose switch or deleting.
const viewOnly = computed(() => readOnly.value || locked.value)
// Outsiders don't see the data of a new version in progress (only its
// published version); a published version needs one.
const dataHidden = computed(() =>
  published.value
    ? !!loadedStudy.value && !hasPublishedVersion.value
    : loadedStudy.value?.dataVisible === false,
)
// Admins with "Edit data of all laboratories" can create a study for
// another laboratory (to prepare its data); everyone else creates studies
// for their own laboratory.
const canPickLaboratory = computed(
  () => editingId.value === null && auth.can('laboratories.edit_all_data'),
)
const targetLaboratoryId = ref<string | null>(
  typeof route.query.laboratoryId === 'string'
    ? route.query.laboratoryId
    : (auth.user?.laboratoryId ?? null),
)
const laboratoryOptions = ref<Laboratory[]>([])
watch(
  canPickLaboratory,
  async (canPick) => {
    if (!canPick || laboratoryOptions.value.length) return
    try {
      const all = await listLaboratories()
      laboratoryOptions.value = all.filter(
        (lab) =>
          lab.id === auth.user?.laboratoryId ||
          (lab.allowAdminDataEntry && lab.approvalStatus === 'approved'),
      )
    } catch {
      laboratoryOptions.value = []
    }
  },
  { immediate: true },
)

// Data entry offers the methods of the study's laboratory.
provideStudyLaboratory(computed(() => loadedStudy.value?.laboratoryId ?? null))

// Planning and data entry below also need permission to enter study data.
provideStudyReadOnly(
  computed(
    () =>
      published.value ||
      (editingId.value !== null &&
        !!loadedStudy.value &&
        !canEnterStudyData(loadedStudy.value, auth.user)),
  ),
)

// Which step to open, e.g. from the study list card's "Plan" / "Add data"
// buttons deep-linking via ?step=planning or ?step=data-entry. Kept in sync
// both ways: the URL seeds the initial step (so reloading or sharing a link
// re-opens the same step), and switching steps in the UI updates the URL.
const validSteps = ['details', 'planning', 'data-entry'] as const
type StepName = (typeof validSteps)[number]
const stepToPanel: Record<StepName, string> = { details: '1', planning: '2', 'data-entry': '3' }
const panelToStep: Record<string, StepName> = { '1': 'details', '2': 'planning', '3': 'data-entry' }

function stepFromQuery(): StepName {
  const step = route.query.step
  if (step === 'data-entry' && purpose.value !== 'repository') return 'details'
  return (validSteps as readonly string[]).includes(step as string) ? (step as StepName) : 'details'
}

const activeStep = computed<string>({
  get: () => stepToPanel[stepFromQuery()],
  set: (value) => {
    router.replace({ query: { ...route.query, step: panelToStep[value] ?? 'details' } })
  },
})

// Steps mount on their first visit and then stay mounted while the page is open.
// A link to the planning or data step of a study whose data is hidden
// opens its details instead.
watch(dataHidden, (hidden) => {
  if (hidden && activeStep.value !== '1') activeStep.value = '1'
})
const visitedSteps = ref(new Set<string>())
watch(activeStep, (step) => visitedSteps.value.add(step), { immediate: true })
// Bumped when the planning step changes scenarios, so the kept-alive data
// entry step reloads instead of showing the old ones.
const dataEntryKey = ref(0)

const stepItems = computed<StepperItem[]>(() => [
  { value: '1', title: 'Study details' },
  { value: '2', title: 'Planning', disabled: editingId.value === null || dataHidden.value },
  ...(purpose.value === 'repository'
    ? [{ value: '3', title: 'Add data', disabled: editingId.value === null || dataHidden.value }]
    : []),
])

const authorTitleOptions = ['Dr.', 'Prof.', 'Prof. Dr.']

const purposeOptions: { label: string; value: 'transfer' | 'repository' }[] = [
  { label: 'Plan a transfer experiment', value: 'transfer' },
  { label: 'Add data to repository', value: 'repository' },
]

interface AuthorFormValue {
  title: string | null
  firstName: string
  lastName: string
}

function emptyAuthor(): AuthorFormValue {
  return { title: null, firstName: '', lastName: '' }
}

function formatAuthorName(author: AuthorFormValue): string {
  return [author.title, author.firstName, author.lastName].filter(Boolean).join(' ').trim()
}

function authorHasName(author: AuthorFormValue): boolean {
  return !!author.firstName.trim() && !!author.lastName.trim()
}

const authorSchema = yup.object({
  title: yup.string().trim().nullable().defined(),
  firstName: yup.string().trim().required('First name is required.'),
  lastName: yup.string().trim().required('Last name is required.'),
})

const MIN_YEAR = 1900
const MAX_YEAR = new Date().getFullYear() + 1

const schema = yup.object({
  title: yup.string().trim().required('Title is required.'),
  doi: doiSchema(),
  journal: yup.string().trim().defined(),
  year: yup
    .number()
    .nullable()
    .transform((value, original) => (original === '' || original == null ? null : value))
    .typeError('Year must be a number.')
    .integer('Year must be a whole number.')
    .test(
      'four-digits',
      'Year must be a 4-digit number.',
      (value) => value == null || (value >= 1000 && value <= 9999),
    )
    .min(MIN_YEAR, `Year must be ${MIN_YEAR} or later.`)
    .max(MAX_YEAR, `Year must not be later than ${MAX_YEAR}.`),
  abstract: yup.string().trim().defined(),
  description: yup.string().trim().defined(),
  authors: yup.array().of(authorSchema).min(1, 'Please add at least one author.'),
  correspondingAuthorIndex: yup.number().nullable().defined(),
  correspondingAuthorEmail: yup
    .string()
    .trim()
    .email('Please enter a valid email address.')
    .defined(),
  purpose: yup
    .string()
    .nullable()
    .required('Please choose either "Plan a transfer experiment" or "Add data to repository".'),
})

const { defineField, errors, handleSubmit, setValues, submitCount } = useForm({
  validationSchema: schema,
  initialValues: {
    title: '',
    doi: '',
    journal: '',
    year: null as number | null,
    abstract: '',
    description: '',
    authors: [emptyAuthor()],
    correspondingAuthorIndex: null as number | null,
    correspondingAuthorEmail: '',
    purpose: null as 'transfer' | 'repository' | null,
  },
})

const [title, titleAttrs] = defineField('title')

const checklistOpen = ref(false)
const [doi, doiAttrs] = defineField('doi')
const [journal, journalAttrs] = defineField('journal')
const [year, yearAttrs] = defineField('year')
const [abstractField, abstractAttrs] = defineField('abstract')
const [description, descriptionAttrs] = defineField('description')
const [correspondingAuthorIndex] = defineField('correspondingAuthorIndex')
const [correspondingEmail, correspondingEmailAttrs] = defineField('correspondingAuthorEmail')
const [purpose] = defineField('purpose')

const {
  fields: authorFields,
  push: pushAuthor,
  remove: removeAuthorField,
} = useFieldArray<AuthorFormValue>('authors')

function addAuthor() {
  pushAuthor(emptyAuthor())
}

function removeAuthor(index: number) {
  removeAuthorField(index)
  if (correspondingAuthorIndex.value === index) {
    clearCorrespondingAuthor()
  } else if (
    correspondingAuthorIndex.value !== null &&
    correspondingAuthorIndex.value !== undefined &&
    correspondingAuthorIndex.value > index
  ) {
    correspondingAuthorIndex.value -= 1
  }
}

// Only authors with both a first and last name can be picked as the
// corresponding author - a blank/half-filled row isn't a real author yet.
const correspondingAuthorOptions = computed(() =>
  authorFields.value
    .map((field, index) => ({ field, index }))
    .filter(({ field }) => authorHasName(field.value))
    .map(({ field, index }) => ({
      label: formatAuthorName(field.value),
      value: index,
    })),
)

function clearCorrespondingAuthor() {
  correspondingAuthorIndex.value = null
  correspondingEmail.value = ''
}

function onCorrespondingAuthorChange(value: number | null | undefined) {
  // Clearing the select can report undefined as well as null.
  if (value == null) {
    clearCorrespondingAuthor()
  }
}

// If the row backing the selected corresponding author stops qualifying
// (e.g. its name gets cleared), drop the now-invalid selection.
watch(correspondingAuthorOptions, (options) => {
  if (
    correspondingAuthorIndex.value !== null &&
    correspondingAuthorIndex.value !== undefined &&
    !options.some((option) => option.value === correspondingAuthorIndex.value)
  ) {
    clearCorrespondingAuthor()
  }
})

function showAuthorError(index: number, field: 'firstName' | 'lastName'): string | undefined {
  if (!submitCount.value) return undefined
  return errors.value[`authors[${index}].${field}`]
}

onMounted(async () => {
  if (editingId.value === null) {
    const queryPurpose = route.query.purpose
    if (queryPurpose !== 'transfer' && queryPurpose !== 'repository') {
      router.replace({ name: 'studies-laboratory' })
      return
    }
    purpose.value = queryPurpose
    // First study: guide the user through the form and the next steps.
    tour.start('new-study')
    return
  }

  loadingStudy.value = true
  try {
    const study = await getStudy(editingId.value)
    loadedStudy.value = study
    const authors = study.authors.length
      ? study.authors.map((author) => ({
          title: author.title ?? null,
          firstName: author.firstName,
          lastName: author.lastName,
        }))
      : [emptyAuthor()]
    const correspondingIndex = study.correspondingAuthorName
      ? authors.findIndex((author) => formatAuthorName(author) === study.correspondingAuthorName)
      : -1
    setValues({
      title: study.title ?? '',
      doi: study.doi ?? '',
      journal: study.journal ?? '',
      year: study.year ? Number(study.year) : null,
      abstract: study.abstract ?? '',
      description: study.description ?? '',
      authors,
      correspondingAuthorIndex: correspondingIndex >= 0 ? correspondingIndex : null,
      correspondingAuthorEmail: study.correspondingAuthorEmail ?? '',
      purpose: study.planATransferExperiment
        ? 'transfer'
        : study.addDataToRepository
          ? 'repository'
          : null,
    })
    loadReview()
  } catch {
    loadError.value = 'Could not load this study.'
  } finally {
    loadingStudy.value = false
  }
})

// Quality review: the laboratory submits the study, quality checkers comment
// and decide. Only offered to those taking part (the endpoint refuses others).
// ?review=1 opens the panel, e.g. from the notification mails.
const review = ref<StudyReview | null>(null)
const reviewOpen = computed<boolean>({
  get: () => route.query.review === '1',
  set: (value) => {
    router.replace({ query: { ...route.query, review: value ? '1' : undefined } })
  },
})
const reviewStatus = computed(() => (review.value ? reviewStatusLabels[review.value.status] : null))
const unresolvedComments = computed(() =>
  review.value ? review.value.progress.open + review.value.progress.addressed : 0,
)

async function loadReview() {
  // The review is about the current version.
  if (editingId.value === null || published.value) return
  try {
    review.value = await getStudyReview(editingId.value)
  } catch {
    review.value = null
  }
}

function onReviewChanged(value: StudyReview) {
  review.value = value
  const study = loadedStudy.value
  if (!study || study.reviewStatus === value.status) return
  // Passing publishes and locks the study, unlocking withdraws both.
  loadedStudy.value = { ...study, reviewStatus: value.status }
  getStudy(study.id)
    .then((fresh) => {
      if (loadedStudy.value?.id === fresh.id) loadedStudy.value = fresh
    })
    .catch(() => {})
}

const { unlocking, requestUnlock } = useUnlockStudy()

function unlock() {
  if (editingId.value !== null) requestUnlock(String(editingId.value), onReviewChanged)
}

const submitting = ref(false)
const submitError = ref('')

const continueAfterSubmit = ref(false)

// While the new-study guide waits on the save button, a failed save would
// leave the user stuck behind the dimmed page - send the guide back to the
// first field that still needs to be filled in.
function onInvalidSubmit({ errors: invalid }: { errors: Partial<Record<string, string>> }) {
  if (tour.tourId !== 'new-study') return
  const fields = Object.keys(invalid)
  if (fields.includes('title')) {
    tour.goTo('title', 'Enter a title to save the study.')
  } else if (fields.some((field) => field.startsWith('authors'))) {
    tour.goTo('authors', 'Enter the first and last name of at least one author.')
  } else if (fields.includes('year') || fields.includes('doi')) {
    tour.goTo('publication', 'Please correct the publication details.')
  } else if (fields.includes('correspondingAuthorEmail')) {
    tour.goTo('contact', 'Please enter a valid email address.')
  }
}

const onSubmit = handleSubmit(async (values) => {
  submitting.value = true
  submitError.value = ''
  try {
    const correspondingAuthor =
      values.correspondingAuthorIndex != null
        ? values.authors[values.correspondingAuthorIndex]
        : undefined

    const shared = {
      title: values.title.trim(),
      doi: normalizeDoi(values.doi) || null,
      journal: values.journal.trim() || null,
      year: values.year != null ? String(values.year) : null,
      abstract: values.abstract.trim() || null,
      description: values.description.trim() || null,
      correspondingAuthorName: correspondingAuthor
        ? formatAuthorName(correspondingAuthor) || null
        : null,
      correspondingAuthorEmail: values.correspondingAuthorEmail.trim() || null,
      planATransferExperiment: values.purpose === 'transfer',
      addDataToRepository: values.purpose === 'repository',
      authors: values.authors.map((author) => ({
        title: author.title?.trim() || null,
        firstName: author.firstName.trim(),
        lastName: author.lastName.trim(),
      })),
    }

    if (editingId.value === null) {
      const laboratoryId =
        (canPickLaboratory.value && targetLaboratoryId.value) || auth.user!.laboratoryId!
      const payload: StudyCreate = { ...shared, laboratoryId }
      const created = await createStudy(payload)
      router.push({ name: 'studies-edit', params: { id: created.id }, query: { step: 'planning' } })
    } else {
      const payload: StudyUpdate = shared
      loadedStudy.value = await updateStudy(editingId.value, payload)
      if (continueAfterSubmit.value) {
        activeStep.value = '2'
        // Corrections to a published study show up in its review.
        loadReview()
      } else {
        router.push({ name: 'studies-laboratory' })
      }
    }
  } catch (error) {
    console.error(error)
    submitError.value = getErrorMessage(error, 'Could not save the study. Please try again.')
  } finally {
    submitting.value = false
    continueAfterSubmit.value = false
  }
}, onInvalidSubmit)

function onSaveAndContinue() {
  continueAfterSubmit.value = true
  onSubmit()
}

function onCancel() {
  router.push({ name: readOnly.value ? 'studies-all' : 'studies-laboratory' })
}

const switchingPurpose = ref(false)
const switchPurposeError = ref('')

const otherPurposeOption = computed(() =>
  purposeOptions.find((option) => option.value !== purpose.value),
)

async function switchPurpose(newPurpose: 'transfer' | 'repository') {
  if (editingId.value === null) return
  switchingPurpose.value = true
  switchPurposeError.value = ''
  try {
    await updateStudy(editingId.value, {
      planATransferExperiment: newPurpose === 'transfer',
      addDataToRepository: newPurpose === 'repository',
    })
    purpose.value = newPurpose
  } catch {
    switchPurposeError.value = 'Could not switch the study purpose. Please try again.'
  } finally {
    switchingPurpose.value = false
  }
}

function confirmSwitchPurpose(newPurpose: 'transfer' | 'repository') {
  if (newPurpose === purpose.value) return
  const label = purposeOptions.find((option) => option.value === newPurpose)?.label ?? newPurpose
  confirm.require({
    message: `Switch this study's purpose to "${label}"?`,
    header: 'Switch study purpose',
    rejectLabel: 'Cancel',
    acceptLabel: 'Switch',
    acceptColor: 'error',
    accept: () => switchPurpose(newPurpose),
  })
}

const deleting = ref(false)
const deleteError = ref('')

async function removeStudy() {
  if (editingId.value === null) return
  deleting.value = true
  deleteError.value = ''
  try {
    await deleteStudy(editingId.value)
    router.push({ name: 'studies-laboratory' })
  } catch {
    deleteError.value = 'Could not delete this study. Please try again.'
  } finally {
    deleting.value = false
  }
}

function confirmDeleteStudy() {
  confirm.require({
    message: 'Delete this study permanently? This cannot be undone.',
    header: 'Delete study',
    rejectLabel: 'Cancel',
    acceptLabel: 'Delete',
    acceptColor: 'error',
    accept: removeStudy,
  })
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div v-if="editingId === null" class="flex items-center justify-between gap-3">
      <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">
        {{ purposeOptions.find((option) => option.value === purpose)?.label ?? 'Add study' }}
      </h1>
      <UButton
        label="Guide me"
        icon="i-lucide-circle-help"
        color="neutral"
        variant="ghost"
        @click="tour.start('new-study', { force: true })"
      />
    </div>

    <!-- Existing study: restart the guide from the step that's open. The data
         entry step has its own guide and button. -->
    <div
      v-if="editingId !== null && !loadingStudy && (review || (!viewOnly && activeStep !== '3'))"
      class="flex flex-wrap items-center justify-end gap-2 -mb-4"
    >
      <UButton
        v-if="review && reviewStatus"
        data-tour="study-review"
        :icon="reviewStatus.icon"
        :color="reviewStatus.color"
        variant="outline"
        @click="reviewOpen = true"
      >
        Quality review
        <UBadge
          v-if="unresolvedComments"
          :label="String(unresolvedComments)"
          :color="reviewStatus.color"
          variant="solid"
          size="sm"
        />
        <span v-else class="text-muted font-normal">· {{ reviewStatus.label }}</span>
      </UButton>
      <UButton
        v-if="!viewOnly && activeStep !== '3'"
        label="Guide me"
        icon="i-lucide-circle-help"
        color="neutral"
        variant="ghost"
        @click="tour.start('new-study', { force: true })"
      />
    </div>

    <UAlert
      v-if="published && hasPublishedVersion"
      color="success"
      variant="subtle"
      icon="i-lucide-badge-check"
      title="Published version"
      description="The study's data as it passed its quality check."
      :actions="
        canOpenCurrent
          ? [
              {
                label: 'Open current version',
                icon: 'i-lucide-pencil',
                color: 'neutral',
                variant: 'outline',
                to: { name: 'studies-edit', params: { id: editingId }, query: route.query },
              },
            ]
          : undefined
      "
    />
    <UAlert
      v-else-if="published && loadedStudy"
      color="neutral"
      variant="subtle"
      icon="i-lucide-file-clock"
      title="Not published yet"
      description="This study has not passed its quality check yet, so there is no published version of its data."
      :actions="
        canOpenCurrent
          ? [
              {
                label: 'Open current version',
                icon: 'i-lucide-pencil',
                color: 'neutral',
                variant: 'outline',
                to: { name: 'studies-edit', params: { id: editingId } },
              },
            ]
          : undefined
      "
    />

    <UAlert
      v-if="otherLaboratory && !published"
      color="neutral"
      variant="subtle"
      icon="i-lucide-eye"
      title="View only"
      :description="`This study belongs to ${loadedStudy?.laboratory?.laboratoryName ?? 'another laboratory'}. Only members of that laboratory can edit it.`"
    />

    <UAlert
      v-if="dataHidden && !published"
      color="info"
      variant="subtle"
      icon="i-lucide-git-branch"
      title="New version in preparation"
      description="The laboratory is preparing a new version of this study's data, which has to pass the quality check before it is shown. The checked version stays available."
      :actions="[
        {
          label: 'View published version',
          icon: 'i-lucide-badge-check',
          to: { name: 'studies-published', params: { id: editingId } },
        },
      ]"
    />

    <UAlert
      v-if="locked && !readOnly"
      color="success"
      variant="subtle"
      icon="i-lucide-lock"
      title="Published - data locked"
      description="This study passed its quality check. You can still correct its details (title, authors, ...): those corrections go public right away and are shown to quality checkers. To change its data, start a new version - the checked version stays published until the new one passes the quality check."
      :actions="[
        {
          label: 'Start new version',
          icon: 'i-lucide-git-branch-plus',
          color: 'warning',
          variant: 'outline',
          loading: unlocking,
          onClick: unlock,
        },
      ]"
    />

    <UAlert
      v-if="review?.status === 'changes_requested' && review.canRespond"
      color="warning"
      variant="subtle"
      icon="i-lucide-message-square-warning"
      title="Changes requested"
      :description="`A quality checker asks for changes to this study${
        review.progress.open
          ? ` (${review.progress.open} open comment${review.progress.open === 1 ? '' : 's'})`
          : ''
      }. Address them, then resubmit the study.`"
      :actions="[
        {
          label: 'Open review',
          icon: 'i-lucide-messages-square',
          onClick: () => (reviewOpen = true),
        },
      ]"
    />
    <UAlert
      v-else-if="review?.status === 'in_review' && review.canReview"
      color="info"
      variant="subtle"
      icon="i-lucide-search-check"
      title="Waiting for quality check"
      :description="`Submitted for round ${review.rounds.at(-1)?.number ?? 1}. Comment on the study and compare what changed since the last round.`"
      :actions="[
        {
          label: 'Open review',
          icon: 'i-lucide-messages-square',
          onClick: () => (reviewOpen = true),
        },
      ]"
    />

    <StudyReviewPanel
      v-if="editingId !== null && review"
      v-model:open="reviewOpen"
      :study-id="String(editingId)"
      :study-title="title"
      @changed="onReviewChanged"
    />

    <div v-if="loadingStudy" class="flex flex-col gap-6" aria-busy="true">
      <USkeleton class="h-8 w-full max-w-xl" />
      <div v-for="n in 4" :key="n" class="flex flex-col gap-2">
        <USkeleton class="h-4 w-32" />
        <USkeleton class="h-10 w-full" />
      </div>
    </div>

    <UAlert v-else-if="loadError" color="error" variant="outline" :description="loadError" />

    <!-- The stepper only renders the header; the steps are rendered below so
         each one stays mounted (keeping its loaded data) after its first
         visit, instead of being rebuilt every time the user switches steps. -->
    <div v-else class="flex flex-col gap-4">
      <UStepper
        v-model="activeStep"
        data-tour="study-stepper"
        :items="stepItems"
        :linear="false"
        class="bg-transparent!"
      />
      <div v-if="visitedSteps.has('1')" v-show="activeStep === '1'">
        <form class="flex flex-col gap-4 w-full max-w-2xl mx-auto" @submit.prevent="onSubmit">
          <fieldset :disabled="readOnly" class="contents">
            <UFormField
              v-if="canPickLaboratory"
              label="Laboratory"
              description="Prepare a study on behalf of another laboratory. Its members can take it over later."
            >
              <USelectMenu
                v-model="targetLaboratoryId"
                :items="laboratoryOptions"
                label-key="laboratoryName"
                value-key="id"
                class="w-full"
              />
            </UFormField>

            <UFormField label="Title" :error="errors.title" data-tour="study-title">
              <UInput
                id="study-title"
                v-model="title"
                v-bind="titleAttrs"
                class="w-full"
                autofocus
              />
            </UFormField>

            <UFormField label="Description" hint="Optional" data-tour="study-description">
              <UTextarea
                id="study-description"
                v-model="description"
                v-bind="descriptionAttrs"
                :rows="3"
                class="w-full"
              />
            </UFormField>

            <div class="flex flex-col gap-2" data-tour="study-authors">
              <div class="flex items-center justify-between">
                <label class="font-medium text-sm">Authors</label>
                <UButton
                  v-if="!readOnly"
                  label="Add author"
                  icon="i-lucide-plus"
                  variant="ghost"
                  size="sm"
                  @click="addAuthor"
                />
              </div>
              <div
                v-for="(field, index) in authorFields"
                :key="field.key"
                class="flex flex-col sm:flex-row gap-2 sm:items-start"
              >
                <USelectMenu
                  v-model="field.value.title"
                  :items="authorTitleOptions"
                  placeholder="Title"
                  clear
                  class="w-full sm:w-28 sm:shrink-0"
                />
                <UFormField class="flex-1" :error="showAuthorError(index, 'firstName')">
                  <UInput v-model="field.value.firstName" placeholder="First name" class="w-full" />
                </UFormField>
                <UFormField class="flex-1" :error="showAuthorError(index, 'lastName')">
                  <UInput v-model="field.value.lastName" placeholder="Last name" class="w-full" />
                </UFormField>
                <UButton
                  v-if="!readOnly"
                  icon="i-lucide-trash-2"
                  color="error"
                  variant="ghost"
                  aria-label="Remove author"
                  :disabled="authorFields.length === 1"
                  @click="removeAuthor(index)"
                />
              </div>
            </div>

            <div
              v-if="purpose === 'repository'"
              class="flex flex-col gap-4"
              data-tour="study-publication"
            >
              <UFormField label="Journal" hint="Optional">
                <UInput id="study-journal" v-model="journal" v-bind="journalAttrs" class="w-full" />
              </UFormField>

              <div class="grid grid-cols-2 gap-4">
                <UFormField label="Year" hint="Optional" :error="errors.year">
                  <UInputNumber
                    id="study-year"
                    v-model="year"
                    v-bind="yearAttrs"
                    :min="MIN_YEAR"
                    :max="MAX_YEAR"
                    :format-options="{ useGrouping: false }"
                    orientation="vertical"
                    class="w-full"
                  />
                </UFormField>
                <UFormField label="DOI" hint="Optional" :error="errors.doi">
                  <UInput
                    id="study-doi"
                    v-model="doi"
                    v-bind="doiAttrs"
                    class="w-full"
                    @blur="doi = normalizeDoi(doi ?? '')"
                  />
                </UFormField>
              </div>

              <UFormField label="Abstract" hint="Optional">
                <UTextarea
                  id="study-abstract"
                  v-model="abstractField"
                  v-bind="abstractAttrs"
                  :rows="3"
                  class="w-full"
                />
              </UFormField>
            </div>

            <div class="flex flex-col gap-4" data-tour="study-contact">
              <UFormField label="Corresponding author contact" hint="Optional">
                <USelectMenu
                  id="study-contact-author"
                  v-model="correspondingAuthorIndex"
                  :items="correspondingAuthorOptions"
                  value-key="value"
                  :placeholder="
                    correspondingAuthorOptions.length
                      ? 'Select an author'
                      : 'Add an author with a first and last name first'
                  "
                  :disabled="!correspondingAuthorOptions.length"
                  clear
                  class="w-full"
                  @update:model-value="onCorrespondingAuthorChange"
                />
              </UFormField>

              <UFormField label="Email" hint="Optional" :error="errors.correspondingAuthorEmail">
                <UInput
                  id="study-contact-email"
                  v-model="correspondingEmail"
                  v-bind="correspondingEmailAttrs"
                  :disabled="correspondingAuthorIndex == null"
                  type="email"
                  class="w-full"
                />
              </UFormField>
            </div>
          </fieldset>

          <UAlert v-if="submitError" color="error" variant="outline" :description="submitError" />

          <div v-if="readOnly" class="flex gap-2 mt-4">
            <UButton
              label="Back to studies"
              icon="i-lucide-arrow-left"
              variant="ghost"
              type="button"
              @click="onCancel"
            />
            <UButton
              v-if="!dataHidden"
              label="Next step"
              trailing-icon="i-lucide-arrow-right"
              variant="ghost"
              type="button"
              class="ml-auto"
              @click="activeStep = '2'"
            />
          </div>

          <template v-else>
            <div v-if="editingId !== null" class="flex justify-end mt-2">
              <UButton
                data-tour="study-save-continue"
                label="Save & continue"
                trailing-icon="i-lucide-arrow-right"
                variant="ghost"
                type="button"
                :loading="submitting && continueAfterSubmit"
                @click="onSaveAndContinue"
              />
            </div>

            <div class="flex gap-2 mt-4">
              <UButton
                type="submit"
                data-tour="study-submit"
                :icon="editingId === null ? undefined : 'i-lucide-save'"
                :trailing-icon="editingId === null ? 'i-lucide-arrow-right' : undefined"
                :label="editingId === null ? 'Add study & continue' : 'Save changes'"
                :loading="submitting"
              />
              <UButton
                label="Cancel"
                icon="i-lucide-x"
                variant="ghost"
                type="button"
                @click="onCancel"
              />
            </div>
          </template>
        </form>

        <template v-if="editingId !== null && !viewOnly">
          <div class="w-full max-w-2xl mx-auto pt-16">
            <div class="flex items-center gap-2 mb-3">
              <UIcon name="i-lucide-triangle-alert" class="text-error size-4" />
              <h2 class="text-sm font-semibold text-error">Danger zone</h2>
            </div>

            <div class="rounded-lg border border-error/30 divide-y divide-error/20">
              <div class="flex items-center justify-between gap-4 p-4">
                <div class="flex flex-col gap-1">
                  <span class="font-medium text-sm">Switch study purpose</span>
                  <p class="text-sm text-surface-500 dark:text-surface-400">
                    Currently
                    <span class="font-medium text-surface-700 dark:text-surface-200">{{
                      purposeOptions.find((option) => option.value === purpose)?.label
                    }}</span>. This affects how this study is used elsewhere.
                  </p>
                  <UAlert
                    v-if="switchPurposeError"
                    color="error"
                    variant="subtle"
                    :description="switchPurposeError"
                    class="mt-1"
                  />
                </div>
                <UButton
                  v-if="otherPurposeOption"
                  type="button"
                  icon="i-lucide-repeat"
                  :label="`Switch to: ${otherPurposeOption.label}`"
                  color="neutral"
                  variant="outline"
                  class="shrink-0"
                  :loading="switchingPurpose"
                  @click="confirmSwitchPurpose(otherPurposeOption.value)"
                />
              </div>

              <div class="flex items-center justify-between gap-4 p-4">
                <div class="flex flex-col gap-1">
                  <span class="font-medium text-sm">Delete study</span>
                  <p class="text-sm text-surface-500 dark:text-surface-400">
                    This action is permanent and cannot be undone.
                  </p>
                  <UAlert
                    v-if="deleteError"
                    color="error"
                    variant="subtle"
                    :description="deleteError"
                    class="mt-1"
                  />
                </div>
                <UButton
                  label="Delete"
                  icon="i-lucide-trash-2"
                  color="error"
                  class="shrink-0"
                  :loading="deleting"
                  @click="confirmDeleteStudy"
                />
              </div>
            </div>
          </div>
        </template>
      </div>

      <div v-if="visitedSteps.has('2')" v-show="activeStep === '2'">
        <div v-if="editingId !== null && !published" class="flex justify-end mb-2">
          <UButton
            data-tour="planning-checklist"
            label="Planning checklist"
            icon="i-lucide-list-checks"
            variant="outline"
            size="sm"
            @click="checklistOpen = true"
          />
          <PlanningChecklistModal
            v-model:open="checklistOpen"
            :study-id="String(editingId)"
            :study-title="title"
          />
        </div>
        <ScenariosList v-if="editingId !== null" :study-id="editingId" @changed="dataEntryKey++" />
        <div class="flex justify-between mt-4">
          <UButton
            label="Previous step"
            icon="i-lucide-arrow-left"
            variant="ghost"
            type="button"
            @click="activeStep = '1'"
          />
          <UButton
            v-if="purpose === 'repository'"
            data-tour="study-add-data"
            label="Next step"
            trailing-icon="i-lucide-arrow-right"
            variant="ghost"
            type="button"
            @click="activeStep = '3'"
          />
        </div>
      </div>

      <div v-if="purpose === 'repository' && visitedSteps.has('3')" v-show="activeStep === '3'">
        <DataEntryView
          v-if="editingId !== null"
          :key="dataEntryKey"
          :study-id="String(editingId)"
        />
        <div class="flex justify-start mt-4">
          <UButton
            label="Previous step"
            icon="i-lucide-arrow-left"
            variant="ghost"
            type="button"
            @click="activeStep = '2'"
          />
        </div>
      </div>
    </div>
  </div>
</template>
