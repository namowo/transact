<script setup lang="ts">
// Renders a documentation page from src/docs (see README.md there).
import { computed, nextTick, onUnmounted, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { docPages, docRoute, findDocPage } from '@/docs'
import { currentDocLabel } from '@/docs/currentPage'

const route = useRoute()
const router = useRouter()

// Styles the HTML rendered from Markdown.
const contentClass = [
  'flex flex-col gap-4 text-default',
  '[&_h2]:m-0 [&_h2]:mt-4 [&_h2]:text-lg [&_h2]:font-semibold [&_h2]:text-highlighted [&_h2]:scroll-mt-4',
  '[&_h3]:m-0 [&_h3]:mt-2 [&_h3]:font-semibold [&_h3]:text-highlighted [&_h3]:scroll-mt-4',
  '[&_p]:m-0',
  '[&_ul]:m-0 [&_ul]:ps-5 [&_ul]:list-disc [&_ul]:flex [&_ul]:flex-col [&_ul]:gap-1.5',
  '[&_ol]:m-0 [&_ol]:ps-5 [&_ol]:list-decimal [&_ol]:flex [&_ol]:flex-col [&_ol]:gap-1.5',
  '[&_strong]:font-semibold [&_strong]:text-highlighted',
  '[&_a]:text-primary [&_a]:underline [&_a]:underline-offset-2 [&_a:hover]:no-underline',
  '[&_code]:rounded [&_code]:bg-elevated [&_code]:px-1 [&_code]:py-0.5 [&_code]:text-sm',
  '[&_pre]:m-0 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-elevated [&_pre]:p-3 [&_pre]:text-xs',
  '[&_pre_code]:bg-transparent [&_pre_code]:p-0',
  '[&_table]:w-full [&_table]:border-collapse [&_table]:text-sm',
  '[&_th]:border-b [&_th]:border-default [&_th]:px-2 [&_th]:py-1.5 [&_th]:text-start [&_th]:align-top [&_th]:font-semibold [&_th]:text-highlighted',
  '[&_td]:border-b [&_td]:border-default [&_td]:px-2 [&_td]:py-1.5 [&_td]:text-start [&_td]:align-top',
  '[&_blockquote]:m-0 [&_blockquote]:border-s-4 [&_blockquote]:border-primary/40 [&_blockquote]:ps-3 [&_blockquote]:text-muted',
]
const page = computed(() => findDocPage(route.params.slug as string | undefined))
watch(page, (current) => (currentDocLabel.value = current?.label ?? null), { immediate: true })
onUnmounted(() => (currentDocLabel.value = null))

const cards = computed(() =>
  page.value?.slug === 'index' ? docPages.filter((p) => p.card) : [],
)

// Links inside the Markdown are plain <a> tags: send the app's own through
// the router instead of reloading the page.
function onClick(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return
  const link = (event.target as HTMLElement).closest('a')
  const href = link?.getAttribute('href')
  if (!link || !href || link.target) return
  if (href.startsWith('#')) {
    event.preventDefault()
    router.push({ hash: href })
  } else if (href.startsWith('/')) {
    event.preventDefault()
    router.push(href)
  }
}

function scrollToHash() {
  nextTick(() => {
    const id = decodeURIComponent(route.hash.slice(1))
    const target = id ? document.getElementById(id) : null
    target?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  })
}

watch(() => [route.params.slug, route.hash], scrollToHash, { immediate: true })
</script>

<template>
  <article v-if="page" class="flex flex-col gap-6">
    <header class="flex flex-col gap-2">
      <h1 class="m-0 text-2xl font-bold text-highlighted">{{ page.title }}</h1>
      <p v-if="page.description && page.slug === 'index'" class="m-0 text-muted">
        {{ page.description }}
      </p>
    </header>

    <!-- eslint-disable vue/no-v-html -- our own Markdown files, bundled at build time -->
    <div
      v-if="page.html.trim()"
      :class="contentClass"
      @click="onClick"
      v-html="page.html"
    />

    <div v-if="cards.length" class="grid grid-cols-1 sm:grid-cols-2 gap-4">
      <UPageCard
        v-for="card in cards"
        :key="card.slug"
        :title="card.label"
        :description="card.description"
        :icon="card.icon"
        :to="docRoute(card)"
        variant="subtle"
      />
    </div>
  </article>

  <UAlert
    v-else
    color="neutral"
    variant="subtle"
    icon="i-lucide-file-question"
    title="Page not found"
    description="This documentation page doesn't exist (anymore)."
    :actions="[{ label: 'Documentation overview', to: { name: 'docs' }, color: 'neutral', variant: 'outline' }]"
  />
</template>

