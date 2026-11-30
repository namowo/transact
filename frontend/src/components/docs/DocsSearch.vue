<script setup lang="ts">
// Searches every documentation page and its "##" sections. Opens with the
// button or Ctrl/⌘ K.
import { computed, ref } from 'vue'
import { useRouter } from 'vue-router'
import type { CommandPaletteGroup, CommandPaletteItem } from '@nuxt/ui'
import { defineShortcuts } from '@nuxt/ui/composables'
import { detectPlatform } from '@/composables/usePlatform'
import { docPages, docRoute } from '@/docs'

const router = useRouter()
const open = ref(false)
const platform = detectPlatform()

defineShortcuts({ meta_k: () => (open.value = !open.value) })

type SearchItem = CommandPaletteItem & { text: string }

const groups = computed<CommandPaletteGroup<SearchItem>[]>(() => [
  {
    id: 'docs',
    label: 'Documentation',
    items: docPages.flatMap((page) =>
      page.sections.map((section) => ({
        id: `${page.slug}#${section.id}`,
        label: section.title,
        suffix: section.id ? page.label : undefined,
        icon: section.id ? 'i-lucide-hash' : page.icon,
        text: section.text,
        onSelect: () => {
          open.value = false
          router.push(docRoute(page, section.id))
        },
      })),
    ),
  },
])
</script>

<template>
  <UModal v-model:open="open" title="Search documentation" :ui="{ content: 'sm:max-w-2xl' }">
    <UButton
      color="neutral"
      variant="outline"
      icon="i-lucide-search"
      block
      class="justify-start text-muted"
      aria-label="Search documentation"
    >
      <span class="flex-1 text-start">Search…</span>
      <span class="hidden sm:flex items-center gap-0.5">
        <template v-if="platform === 'unknown'">
          <UKbd value="Ctrl" size="sm" />/<UKbd value="⌘" size="sm" />
        </template>
        <UKbd v-else :value="platform === 'mac' ? '⌘' : 'Ctrl'" size="sm" />
        <UKbd value="K" size="sm" />
      </span>
    </UButton>

    <template #content>
      <UCommandPalette
        :groups="groups"
        placeholder="Search documentation…"
        :fuse="{
          fuseOptions: {
            keys: [
              { name: 'label', weight: 3 },
              { name: 'suffix', weight: 1 },
              { name: 'text', weight: 1 },
            ],
            ignoreLocation: true,
            threshold: 0.3,
          },
          resultLimit: 20,
        }"
        close
        class="h-96"
        @update:open="open = $event"
      />
    </template>
  </UModal>
</template>
