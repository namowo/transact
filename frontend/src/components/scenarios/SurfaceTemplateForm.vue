<script setup lang="ts">
import CategorySelect from './CategorySelect.vue'
import ItemPartSelect from './ItemPartSelect.vue'
import {
  bodyPartConditionCategoryApi,
  conditionOfItemPartCategoryApi,
  itemSurfaceMaterialCategoryApi,
  locationOfBodyCategoryApi,
  sourceOfDnaCategoryApi,
  surfaceMaterialCategoryApi,
} from '@/api/categories'
import type { SurfaceKind, SurfaceTemplateDraft } from './surfaceTemplateDraft'

// The fields of one surface of a contact template side. The side's kind
// and item are chosen once in ContactSideForm.
const props = defineProps<{
  kind: SurfaceKind
  // The side's item category, scoping the item part picker.
  itemCategoryId: string | null
  // True for an item side without an item yet.
  disabled?: boolean
}>()

const draft = defineModel<SurfaceTemplateDraft>({ required: true })

const backgroundDnaId = `bg-dna-${crypto.randomUUID()}`
</script>

<template>
  <div class="flex flex-col gap-4">
    <template v-if="props.kind === 'individual'">
      <CategorySelect
        v-model="draft.locationOfBodyCategoryId"
        label="Location on body"
        :api="locationOfBodyCategoryApi"
      />
      <CategorySelect
        v-model="draft.bodyPartConditionCategoryId"
        label="Body part condition"
        :api="bodyPartConditionCategoryApi"
      />
      <CategorySelect
        v-model="draft.sourceOfDnaCategoryIds"
        label="Source of DNA"
        multiple
        :api="sourceOfDnaCategoryApi"
      />
      <CategorySelect
        v-model="draft.surfaceMaterialCategoryId"
        label="Surface material"
        :api="surfaceMaterialCategoryApi"
      />
    </template>

    <template v-else>
      <ItemPartSelect
        v-model="draft.itemPartsCategoryId"
        :item-category-id="props.itemCategoryId"
        :disabled="props.disabled"
      />
      <CategorySelect
        v-model="draft.conditionOfItemPartCategoryId"
        label="Condition of item part"
        :api="conditionOfItemPartCategoryApi"
        :disabled="props.disabled"
      />
      <CategorySelect
        v-model="draft.itemSurfaceMaterialCategoryId"
        label="Surface material"
        :api="itemSurfaceMaterialCategoryApi"
        :disabled="props.disabled"
      />
    </template>

    <div class="flex items-center gap-2">
      <USwitch :id="backgroundDnaId" v-model="draft.backgroundDna" />
      <label :for="backgroundDnaId" class="text-sm">Background DNA present</label>
    </div>

    <UFormField label="Further description" hint="Optional">
      <UTextarea v-model="draft.furtherDescription" :rows="2" class="w-full" />
    </UFormField>
  </div>
</template>
