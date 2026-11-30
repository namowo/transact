<script setup lang="ts">
import type { MinorEdit } from '@/api/types'
import { formatDateTime, formatValue, userName } from './reviewLabels'

// Corrections to the details of a published study (title, authors, ...).
// They went public without another quality check, so quality checkers can
// look them over here.
defineProps<{ edits: MinorEdit[] }>()
</script>

<template>
  <div class="flex flex-col gap-4">
    <UAlert
      color="neutral"
      variant="subtle"
      icon="i-lucide-info"
      description="Corrections to the study's details went public without another quality check. Changes to its data need a new version."
    />

    <p v-if="!edits.length" class="text-sm text-muted py-6 text-center">No minor edits.</p>

    <section v-for="edit in edits" :key="edit.id" class="flex flex-col gap-2">
      <p class="text-xs text-muted">{{ userName(edit.edited_by) }} · {{ formatDateTime(edit.edited_at) }}</p>
      <div class="rounded-lg border border-default p-2 overflow-x-auto">
        <table class="w-full text-sm">
          <tbody>
            <tr v-for="change in edit.changes" :key="change.key" class="align-top">
              <td class="py-1 pr-3 text-muted whitespace-nowrap">{{ change.label }}</td>
              <td class="py-1 pr-3">
                <span class="line-through text-error">{{ formatValue(change.old) }}</span>
              </td>
              <td class="py-1">
                <span class="text-success">{{ formatValue(change.new) }}</span>
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    </section>
  </div>
</template>
