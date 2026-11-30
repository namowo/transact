<script setup lang="ts">
import { computed, onMounted } from 'vue'
import { useSiteSettingsStore } from '@/stores/siteSettings'

const siteSettings = useSiteSettingsStore()

onMounted(async () => {
  await siteSettings.load()
  const settings = siteSettings.settings
  if (settings?.sitePrintMode === 'url' && settings.sitePrintUrl) {
    window.location.href = settings.sitePrintUrl
  }
})

const isRedirecting = computed(
  () => siteSettings.settings?.sitePrintMode === 'url' && !!siteSettings.settings.sitePrintUrl,
)
</script>

<template>
  <div class="flex flex-col gap-4">
    <h1 class="text-2xl font-bold text-surface-900 dark:text-surface-0">Site Print</h1>

    <div v-if="siteSettings.loading" class="flex flex-col gap-3" aria-busy="true">
      <USkeleton class="h-4 w-full" />
      <USkeleton class="h-4 w-11/12" />
      <USkeleton class="h-4 w-4/5" />
      <USkeleton class="h-4 w-2/3" />
    </div>

    <p v-else-if="isRedirecting" class="text-sm text-muted">
      Redirecting to
      <a :href="siteSettings.settings!.sitePrintUrl!" class="text-primary">{{
        siteSettings.settings!.sitePrintUrl
      }}</a>
    </p>

    <div
      v-else-if="siteSettings.settings?.sitePrintText"
      class="legal-content text-surface-700 dark:text-surface-200"
      v-html="siteSettings.settings.sitePrintText"
    />

    <p v-else class="text-sm text-muted">No Site Print has been set up yet.</p>
  </div>
</template>
