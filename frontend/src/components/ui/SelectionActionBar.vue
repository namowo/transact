<script setup lang="ts">
// A bar at the bottom of the screen in a table's selection mode, with the
// actions for the selected rows. Not teleported: inside a hidden tab it
// stays hidden.
const props = defineProps<{
  // Selection mode is on (see useRowSelection's `active`).
  active: boolean
  count: number
  // How many rows match the current search and filters.
  total: number
  // Singular/plural noun for the rows, e.g. ['sample', 'samples'].
  noun: [string, string]
  allSelected: boolean
}>()

const emit = defineEmits<{ selectAll: []; clear: []; done: [] }>()

const label = (n: number) => `${n} ${n === 1 ? props.noun[0] : props.noun[1]}`
</script>

<template>
  <!-- Keeps the end of the page (e.g. pagination) from hiding behind the bar. -->
  <div v-if="props.active" class="h-16" aria-hidden="true" />
  <Transition
    enter-active-class="transition duration-150 ease-out"
    enter-from-class="opacity-0 translate-y-4"
    leave-active-class="transition duration-100 ease-in"
    leave-to-class="opacity-0 translate-y-4"
  >
    <div
      v-if="props.active"
      role="toolbar"
      :aria-label="`Actions for ${label(props.count)}`"
      class="fixed inset-x-0 z-40 flex justify-center px-4 pointer-events-none bottom-[calc(1rem+env(safe-area-inset-bottom,0px))]"
    >
      <div
        class="pointer-events-auto flex max-w-full flex-wrap items-center gap-2 rounded-lg bg-default px-3 py-2 shadow-lg ring ring-default"
      >
        <span class="px-1 text-sm font-medium">
          {{
            props.count
              ? `${label(props.count)} selected`
              : `Select ${props.noun[1]} to act on them`
          }}
        </span>
        <UButton
          v-if="!props.allSelected && props.total > props.count"
          :label="`Select all ${props.total}`"
          color="neutral"
          variant="link"
          size="sm"
          @click="emit('selectAll')"
        />
        <USeparator orientation="vertical" class="h-6" />
        <slot />
        <USeparator orientation="vertical" class="h-6" />
        <UButton
          v-if="props.count"
          label="Clear selection"
          icon="i-lucide-x"
          color="neutral"
          variant="ghost"
          size="sm"
          @click="emit('clear')"
        />
        <UButton label="Done" color="neutral" variant="outline" size="sm" @click="emit('done')" />
      </div>
    </div>
  </Transition>
</template>
