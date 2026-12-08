<script setup lang="ts">
// A card whose body folds away under its header. Clicking anywhere on the
// header toggles it; the chevron button is the keyboard-accessible control.
import { useTemplateRef, watch } from 'vue'

const props = defineProps<{
  // Scroll the card's top into view after it expands, so as much of it as
  // possible is visible.
  scrollOnExpand?: boolean
}>()

const collapsed = defineModel<boolean>('collapsed', { default: false })

const root = useTemplateRef<{ $el: HTMLElement }>('root')

// The body unfolds with a height animation starting at 0. Scrolling before
// it has finished does nothing for a card near the bottom, as the page isn't
// tall enough yet - so scroll once the animation ends (or after a fallback
// delay, e.g. with reduced motion and no animation at all).
watch(collapsed, (isCollapsed, wasCollapsed) => {
  const el = root.value?.$el
  if (!props.scrollOnExpand || isCollapsed || !wasCollapsed || !el) return
  let done = false
  const scroll = () => {
    if (done) return
    done = true
    el.removeEventListener('animationend', onAnimationEnd)
    el.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }
  const onAnimationEnd = (event: AnimationEvent) => {
    if (event.animationName.includes('collapsible-down')) scroll()
  }
  el.addEventListener('animationend', onAnimationEnd)
  window.setTimeout(scroll, 400)
})

function onHeaderClick(event: MouseEvent) {
  // Leave clicks on other interactive elements placed in the header alone.
  const target = event.target as HTMLElement
  const interactive = target.closest('a, button, input, select, textarea, label, [role="button"]')
  if (interactive && !interactive.hasAttribute('data-collapsible-toggle')) return
  collapsed.value = !collapsed.value
}
</script>

<template>
  <UCard ref="root" :ui="{ header: 'p-0 sm:p-0', body: collapsed ? 'p-0 sm:p-0' : undefined }">
    <template #header>
      <div
        class="flex items-center justify-between gap-2 px-4 py-3 sm:px-6 cursor-pointer select-none"
        @click="onHeaderClick"
      >
        <div class="flex min-w-0 flex-wrap items-center gap-2">
          <slot name="header" />
        </div>
        <UButton
          data-collapsible-toggle
          icon="i-lucide-chevron-down"
          color="neutral"
          variant="ghost"
          size="sm"
          square
          :aria-label="collapsed ? 'Expand' : 'Collapse'"
          :aria-expanded="!collapsed"
          :ui="{ leadingIcon: ['transition-transform', collapsed ? '-rotate-90' : ''] }"
        />
      </div>
    </template>

    <UCollapsible :open="!collapsed" :unmount-on-hide="false">
      <template #content>
        <slot />
      </template>
    </UCollapsible>
  </UCard>
</template>
