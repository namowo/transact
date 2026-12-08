import { computed, type Ref } from 'vue'
import type { RouteLocationRaw } from 'vue-router'
import { useAuthStore } from '@/stores/auth'
import { useStudyLaboratory } from '@/composables/useStudyAccess'

type Method = { id: string; laboratoryId?: string | null }

// The methods offered while entering a study's data: those of the study's
// laboratory (and methods not tied to any), plus any the study's records
// already use. Outside a study page every method is offered.
export function useStudyMethods() {
  const auth = useAuthStore()
  const laboratoryId = useStudyLaboratory()

  function ofStudyLaboratory<T extends Method>(
    methods: Ref<T[]>,
    inUse: () => Iterable<string | null | undefined>,
  ) {
    return computed(() => {
      const labId = laboratoryId.value
      if (!labId) return methods.value
      const used = new Set(inUse())
      return methods.value.filter(
        (method) => !method.laboratoryId || method.laboratoryId === labId || used.has(method.id),
      )
    })
  }

  // Settings → Methods, opened on the study's laboratory.
  function settingsLink(name: string): RouteLocationRaw {
    const labId = laboratoryId.value
    return labId && labId !== auth.user?.laboratoryId
      ? { name, query: { laboratory: labId } }
      : { name }
  }

  return { ofStudyLaboratory, settingsLink }
}
