<script setup lang="ts">
import { ref } from 'vue'
import { useForm } from 'vee-validate'
import { useToast } from '@nuxt/ui/composables'
import * as yup from 'yup'
import PasswordField from '@/components/auth/PasswordField.vue'
import { useAuthStore } from '@/stores/auth'
import { getErrorMessage } from '@/api/errors'

const auth = useAuthStore()
const toast = useToast()

const passwordSchema = yup.object({
  currentPassword: yup.string().required('Current password is required.'),
  newPassword: yup
    .string()
    .required('New password is required.')
    .min(8, 'Password must be at least 8 characters.')
    .matches(/\d/, 'Password must contain a number.')
    .matches(/[A-Z]/, 'Password must contain an uppercase letter.')
    .matches(/[^a-zA-Z0-9]/, 'Password must contain a special character.'),
  confirmPassword: yup
    .string()
    .required('Please confirm your new password.')
    .oneOf([yup.ref('newPassword')], 'Passwords do not match.'),
})

const passwordLoading = ref(false)
const passwordErrorMessage = ref('')
const modalOpen = ref(false)
const showPasswordCurrentPassword = ref(false)
const showConfirmPassword = ref(false)

const {
  defineField: definePasswordField,
  errors: passwordErrors,
  handleSubmit: handlePasswordSubmit,
  resetForm: resetPasswordForm,
} = useForm({
  validationSchema: passwordSchema,
  initialValues: { currentPassword: '', newPassword: '', confirmPassword: '' },
})

const [passwordCurrentPassword] = definePasswordField('currentPassword')
const [newPassword] = definePasswordField('newPassword')
const [confirmPassword] = definePasswordField('confirmPassword')

function openModal() {
  passwordErrorMessage.value = ''
  showPasswordCurrentPassword.value = false
  showConfirmPassword.value = false
  resetPasswordForm({ values: { currentPassword: '', newPassword: '', confirmPassword: '' } })
  modalOpen.value = true
}

const onPasswordSubmit = handlePasswordSubmit(async (values) => {
  passwordLoading.value = true
  passwordErrorMessage.value = ''
  try {
    await auth.changeMyPassword({
      current_password: values.currentPassword,
      new_password: values.newPassword,
    })
    modalOpen.value = false
    toast.add({ title: 'Password updated.', color: 'success' })
  } catch (err) {
    passwordErrorMessage.value = getErrorMessage(err, 'Could not update your password. Please try again.')
  } finally {
    passwordLoading.value = false
  }
})
</script>

<template>
  <UCard>
    <div class="flex items-center justify-between gap-4">
      <div class="flex items-start gap-3">
        <UIcon name="i-lucide-key-round" class="size-5 shrink-0 mt-0.5 text-muted" />
        <div class="flex flex-col">
          <span class="text-sm font-medium text-highlighted">Password</span>
          <span class="text-sm text-muted">Change the password you sign in with.</span>
        </div>
      </div>
      <UButton
        label="Change password"
        color="neutral"
        variant="outline"
        size="sm"
        class="shrink-0"
        @click="openModal"
      />
    </div>

    <UModal
      v-model:open="modalOpen"
      title="Change password"
      :ui="{ content: 'max-w-md', footer: 'justify-end' }"
    >
      <template #body>
        <form id="change-password-form" class="flex flex-col gap-4" @submit.prevent="onPasswordSubmit">
          <div class="flex flex-col gap-2">
            <label for="password-current-password" class="font-medium text-sm">Current password</label>
            <UInput
              id="password-current-password"
              v-model="passwordCurrentPassword"
              :type="showPasswordCurrentPassword ? 'text' : 'password'"
              :color="passwordErrors.currentPassword ? 'error' : undefined"
              class="w-full"
              :ui="{ trailing: 'pe-1' }"
            >
              <template #trailing>
                <UButton
                  color="neutral"
                  variant="link"
                  size="sm"
                  :icon="showPasswordCurrentPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  :aria-label="showPasswordCurrentPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showPasswordCurrentPassword"
                  @click="showPasswordCurrentPassword = !showPasswordCurrentPassword"
                />
              </template>
            </UInput>
            <UAlert
              v-if="passwordErrors.currentPassword"
              color="error"
              variant="subtle"
              :description="passwordErrors.currentPassword"
            />
          </div>

          <div class="flex flex-col gap-2">
            <label for="new-password" class="font-medium text-sm">New password</label>
            <PasswordField
              id="new-password"
              v-model="newPassword"
              :invalid="!!passwordErrors.newPassword"
            />
            <UAlert
              v-if="passwordErrors.newPassword"
              color="error"
              variant="subtle"
              :description="passwordErrors.newPassword"
            />
          </div>

          <div class="flex flex-col gap-2">
            <label for="confirm-password" class="font-medium text-sm">Confirm new password</label>
            <UInput
              id="confirm-password"
              v-model="confirmPassword"
              :type="showConfirmPassword ? 'text' : 'password'"
              :color="passwordErrors.confirmPassword ? 'error' : undefined"
              class="w-full"
              :ui="{ trailing: 'pe-1' }"
            >
              <template #trailing>
                <UButton
                  color="neutral"
                  variant="link"
                  size="sm"
                  :icon="showConfirmPassword ? 'i-lucide-eye-off' : 'i-lucide-eye'"
                  :aria-label="showConfirmPassword ? 'Hide password' : 'Show password'"
                  :aria-pressed="showConfirmPassword"
                  @click="showConfirmPassword = !showConfirmPassword"
                />
              </template>
            </UInput>
            <UAlert
              v-if="passwordErrors.confirmPassword"
              color="error"
              variant="subtle"
              :description="passwordErrors.confirmPassword"
            />
          </div>

          <UAlert
            v-if="passwordErrorMessage"
            color="error"
            variant="outline"
            :description="passwordErrorMessage"
          />
          <!-- Submit on Enter. -->
          <button type="submit" hidden />
        </form>
      </template>
      <template #footer>
        <UButton label="Cancel" icon="i-lucide-x" variant="ghost" @click="modalOpen = false" />
        <UButton
          type="submit"
          form="change-password-form"
          label="Update password"
          :loading="passwordLoading"
        />
      </template>
    </UModal>
  </UCard>
</template>
