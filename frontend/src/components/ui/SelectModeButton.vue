<script setup lang="ts">
// Switches a table's selection mode on and off (see useRowSelection).
const active = defineModel<boolean>({ required: true })
</script>

<template>
  <UButton
    :label="active ? 'Cancel selection' : 'Select'"
    :icon="active ? 'i-lucide-x' : 'i-lucide-list-checks'"
    color="neutral"
    :variant="active ? 'soft' : 'outline'"
    :aria-pressed="active"
    @click="active = !active"
  />
</template>
