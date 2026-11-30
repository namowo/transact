<script setup lang="ts">
import { ref } from 'vue'
import { useForm } from 'vee-validate'
import * as yup from 'yup'
import { useAuthStore } from '@/stores/auth'
import { getErrorMessage } from '@/api/errors'

const auth = useAuthStore()

const emailSchema = yup.object({
  currentPassword: yup.string().required('Current password is required.'),
  newEmail: yup.string().trim().email('Enter a valid email address.').required('New email is required.'),
})

const emailLoading = ref(false)
const emailErrorMessage = ref('')
const emailSuccessMessage = ref('')
const showEmailCurrentPassword = ref(false)

const {
  defineField: defineEmailField,
  errors: emailErrors,
  handleSubmit: handleEmailSubmit,
  resetForm: resetEmailForm,
} = useForm({
  validationSchema: emailSchema,
  initialValues: { currentPassword: '', newEmail: '' },
})

const [emailCurrentPassword] = defineEmailField('currentPassword')
const [newEmail] = defineEmailField('newEmail')

const onEmailSubmit = handleEmailSubmit(async (values) => {
  emailLoading.value = true
  emailErrorMessage.value = ''
  emailSuccessMessage.value = ''
  try {
    await auth.changeMyEmail({
      current_password: values.currentPassword,
      new_email: values.newEmail.trim(),
    })
    emailSuccessMessage.value = 'Email address updated.'
    resetEmailForm({ values: { currentPassword: '', newEmail: '' } })
  } catch (err) {
    emailErrorMessage.value = getErrorMessage(err, 'Could not update your email address. Please try again.')
  } finally {
    emailLoading.value = false
  }
})
</script>

<template>
  <UCard>
    <template #header>
      <h2 class="text-lg font-semibold text-highlighted">Email address</h2>
      <p class="text-sm text-muted">The address you sign in with and receive emails at.</p>
    </template>
    <form class="flex flex-col gap-4" @submit.prevent="onEmailSubmit">
      <div class="flex flex-col gap-2">
        <label class="font-medium text-sm">Current email</label>
        <UInput :model-value="auth.user?.email" disabled class="w-full" />
      </div>

      <div class="flex flex-col gap-2">
        <label for="new-email" class="font-medium text-sm">New email</label>
        <UInput
          id="new-email"
          v-model="newEmail"
          :color="emailErrors.newEmail ? 'error' : undefined"
          class="w-full"
        />
        <UAlert
          v-if="emailErrors.newEmail"
          color="error"
          variant="subtle"
          :description="emailErrors.newEmail"
        />
      </div>

      <div class="flex flex-col gap-2">
        <label for="email-current-password" class="font-medium text-sm">Current password</label>
        <UInput
          id="email-current-password"
          v-model="emailCurrentPassword"
          :type="showEmailCurrentPassword ? 'text' : 'password'"
          :color="emailErrors.currentPassword ? 'error' : undefined"
          class="w-full"
          :ui="{ trailing: 'pe-1' }"
        >
          <template #trailing>
            <UButton
              color="neutral"
              variant="link"
              size="sm"
              :icon="showEmailCurrentPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
              :aria-label="showEmailCurrentPassword ? 'Hide password' : 'Show password'"
              :aria-pressed="showEmailCurrentPassword"
              @click="showEmailCurrentPassword = !showEmailCurrentPassword"
            />
          </template>
        </UInput>
        <UAlert
          v-if="emailErrors.currentPassword"
          color="error"
          variant="subtle"
          :description="emailErrors.currentPassword"
        />
      </div>

      <UAlert
        v-if="emailErrorMessage"
        color="error"
        variant="outline"
        :description="emailErrorMessage"
      />
      <UAlert
        v-if="emailSuccessMessage"
        color="success"
        variant="outline"
        :description="emailSuccessMessage"
      />

      <UButton
        type="submit"
        label="Update email"
        :loading="emailLoading"
        class="self-start"
      />
    </form>
  </UCard>
</template>
