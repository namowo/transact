<script setup lang="ts">
import { computed } from 'vue'
import type { NavigationMenuItem } from '@nuxt/ui'
import { useMethodsLaboratory } from '@/composables/useMethodsLaboratory'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()

const { laboratoryId, laboratoryOptions, isOwnLaboratory, canPickLaboratory, canManage } =
  useMethodsLaboratory()

// Switching between method types keeps the picked laboratory.
const laboratoryQuery = computed(() =>
  isOwnLaboratory.value ? {} : { laboratory: laboratoryId.value ?? undefined },
)

function toMenuItem(label: string, name: string): NavigationMenuItem {
  return { label, to: { name, query: laboratoryQuery.value } }
}

const menuItems = computed<NavigationMenuItem[]>(() => [
  toMenuItem('Extraction', 'settings-methods-extraction'),
  toMenuItem('PCR', 'settings-methods-pcr'),
  toMenuItem('CE', 'settings-methods-ce'),
  toMenuItem('Quantification', 'settings-methods-quantification'),
  toMenuItem('EPG Analysis', 'settings-methods-epg-analysis'),
  toMenuItem('EPG Interpretation', 'settings-methods-epg-interpretation'),
  toMenuItem('Post-PCR Treatment', 'settings-methods-post-pcr-treatment'),
  toMenuItem('Sampling', 'settings-methods-sampling'),
])

const laboratoryItems = computed(() =>
  laboratoryOptions.value.map((lab) => ({
    label: lab.laboratoryName,
    value: lab.id,
    description: lab.id === auth.user?.laboratoryId ? 'Your laboratory' : undefined,
  })),
)
</script>

<template>
  <div class="flex flex-col gap-6">
    <div v-if="canPickLaboratory" class="flex flex-col gap-3">
      <UFormField
        label="Laboratory"
        description="Set up the methods of another laboratory, e.g. to enter a study on its behalf."
        class="max-w-md"
      >
        <USelectMenu
          v-model="laboratoryId"
          :items="laboratoryItems"
          value-key="value"
          icon="i-lucide-building-2"
          placeholder="Select a laboratory"
          class="w-full"
        />
      </UFormField>
      <UAlert
        v-if="!isOwnLaboratory && !canManage"
        color="warning"
        variant="subtle"
        icon="i-lucide-lock"
        description="This laboratory doesn't let platform admins edit its data, so you can only view its methods."
      />
    </div>
    <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
      <UNavigationMenu :items="menuItems" orientation="vertical" class="w-full lg:w-56 shrink-0" />
      <div class="flex-1 min-w-0">
        <router-view />
      </div>
    </div>
  </div>
</template>
