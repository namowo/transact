<script setup lang="ts">
import type { NavigationMenuItem } from '@nuxt/ui'
import DocsSearch from '@/components/docs/DocsSearch.vue'
import { docPages, docRoute } from '@/docs'

const menuItems: NavigationMenuItem[] = docPages.map((page) => ({
  label: page.label,
  icon: page.icon,
  to: docRoute(page),
  exact: page.slug === 'index',
}))
</script>

<template>
  <div class="flex flex-col gap-6 lg:flex-row lg:items-start">
    <nav aria-label="Documentation" class="flex w-full flex-col gap-3 lg:w-56 shrink-0 lg:sticky lg:top-0">
      <DocsSearch />
      <UNavigationMenu :items="menuItems" orientation="vertical" />
    </nav>
    <div class="flex-1 min-w-0 max-w-2xl">
      <router-view />
    </div>
  </div>
</template>
