<script setup lang="ts">
import GroupsManager from '@/components/groups/GroupsManager.vue'
</script>

<template>
  <div class="flex flex-col gap-6">
    <p class="text-sm text-muted">
      Groups bundle permissions; users get everything their groups grant. Assign groups on the Users
      tab.
    </p>
    <GroupsManager />
  </div>
</template>
