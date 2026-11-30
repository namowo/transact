<script setup lang="ts">
import { computed } from 'vue'
import { RouterView, useRoute, useRouter } from 'vue-router'
import type { TabsItem } from '@nuxt/ui'
import { useAuthStore } from '@/stores/auth'

// Users and their groups (which carry the permissions) on one page, for the
// own laboratory or the whole platform.
const props = defineProps<{ area: 'lab' | 'admin' }>()

const route = useRoute()
const router = useRouter()
const auth = useAuthStore()

const tabs = computed<TabsItem[]>(() =>
  props.area === 'lab'
    ? [
        ...(auth.isLabAdmin
          ? [{ label: 'Users', icon: 'i-lucide-users', value: 'lab-users' }]
          : []),
        ...(auth.can('lab.manage_groups')
          ? [{ label: 'Groups', icon: 'i-lucide-users-round', value: 'lab-groups' }]
          : []),
      ]
    : [
        ...(auth.can('users.manage')
          ? [{ label: 'Users', icon: 'i-lucide-users', value: 'admin-users' }]
          : []),
        ...(auth.can('groups.manage')
          ? [{ label: 'Groups & Permissions', icon: 'i-lucide-key-round', value: 'admin-groups' }]
          : []),
      ],
)

const activeTab = computed({
  get: () => route.name?.toString(),
  set: (name) => {
    if (name) router.push({ name })
  },
})
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-col gap-3">
      <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">
        {{ props.area === 'lab' ? 'Laboratory Users & Groups' : 'Users & Groups' }}
      </h1>
      <UTabs
        v-if="tabs.length > 1"
        v-model="activeTab"
        :items="tabs"
        :content="false"
        variant="link"
      />
    </div>
    <RouterView />
  </div>
</template>
