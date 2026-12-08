import { computed, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { listLaboratories } from '@/api/laboratories'
import { useAuthStore } from '@/stores/auth'
import type { Laboratory } from '@/api/types'

// Settings → Methods shows the methods of one laboratory: the user's own,
// unless they may set up methods for other laboratories too and picked
// another one (kept in the `laboratory` query param, so links from a
// study's data entry can open the study's laboratory). Mirrors
// assert_manages_methods in backend app/core/permissions.py.

const laboratories = ref<Laboratory[]>([])
let loaded: Promise<void> | null = null

function loadLaboratories() {
  loaded ??= listLaboratories()
    .then((all) => {
      laboratories.value = all
    })
    .catch(() => {
      loaded = null
    })
  return loaded
}

export function useMethodsLaboratory() {
  const route = useRoute()
  const router = useRouter()
  const auth = useAuthStore()

  const ownLaboratoryId = computed(() => auth.user?.laboratoryId ?? null)
  const managesAll = computed(() => auth.can('methods.manage'))
  // Admins preparing data for laboratories that let them.
  const actsForLaboratories = computed(() => auth.can('laboratories.edit_all_data'))

  const canPickLaboratory = computed(() => managesAll.value || actsForLaboratories.value)

  watch(
    canPickLaboratory,
    (canPick) => {
      if (canPick) void loadLaboratories()
    },
    { immediate: true },
  )

  function actsFor(laboratory: Laboratory | undefined) {
    return actsForLaboratories.value && !!laboratory?.allowAdminDataEntry
  }

  // The laboratories whose methods the user may see here: their own, and
  // those they may set up methods for.
  const laboratoryOptions = computed(() =>
    laboratories.value
      .filter(
        (lab) =>
          lab.id === ownLaboratoryId.value ||
          (lab.approvalStatus === 'approved' && (managesAll.value || actsFor(lab))),
      )
      .sort((a, b) => a.laboratoryName.localeCompare(b.laboratoryName)),
  )

  const laboratoryId = computed<string | null>({
    get: () => {
      const requested = route.query.laboratory
      if (typeof requested === 'string' && canPickLaboratory.value) return requested
      return ownLaboratoryId.value
    },
    set: (id) => {
      const laboratory = id && id !== ownLaboratoryId.value ? id : undefined
      router.replace({ query: { ...route.query, laboratory, entry: undefined } })
    },
  })

  const laboratory = computed(() =>
    laboratories.value.find((lab) => lab.id === laboratoryId.value),
  )
  const isOwnLaboratory = computed(() => laboratoryId.value === ownLaboratoryId.value)

  // Whether the user may add, edit and delete the shown laboratory's methods.
  const canManage = computed(() => {
    if (!laboratoryId.value) return false
    if (managesAll.value) return true
    if (isOwnLaboratory.value && auth.can('lab.manage_methods')) return true
    return actsFor(laboratory.value)
  })

  return {
    laboratoryId,
    laboratory,
    laboratoryOptions,
    isOwnLaboratory,
    canPickLaboratory,
    canManage,
  }
}
