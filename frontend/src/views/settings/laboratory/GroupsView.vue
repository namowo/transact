<script setup lang="ts">
import GroupsManager from '@/components/groups/GroupsManager.vue'
import { useAuthStore } from '@/stores/auth'

const auth = useAuthStore()
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="text-sm text-muted">
      Groups bundle permissions within your laboratory; members get everything their groups grant.
    </p>
    <GroupsManager v-if="auth.user?.laboratory_id" :laboratory-id="auth.user.laboratory_id" />
  </div>
</template>
