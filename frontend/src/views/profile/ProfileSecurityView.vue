<script setup lang="ts">
import ChangePasswordCard from '@/components/profile/ChangePasswordCard.vue'
import TwoFactorSettings from '@/components/profile/TwoFactorSettings.vue'
</script>

<template>
  <div class="flex flex-col gap-6">
    <ChangePasswordCard />
    <TwoFactorSettings />
  </div>
</template>
