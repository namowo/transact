<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getErrorMessage } from '@/api/errors'
import * as apiKeysApi from '@/api/apiKeys'
import type { ApiKey } from '@/api/types'

const apiKeys = ref<ApiKey[]>([])
const apiKeysLoading = ref(false)
const apiKeysError = ref('')
const showAddApiKeyDialog = ref(false)
const newApiKeyName = ref('')
const expirationOptions = [
  { label: '7 days', value: 7 },
  { label: '30 days', value: 30 },
  { label: '90 days', value: 90 },
  { label: '180 days', value: 180 },
  { label: '1 year', value: 365 },
]
const newApiKeyExpiresInDays = ref(30)
const newApiKeyExpiresOn = computed(() =>
  new Date(Date.now() + newApiKeyExpiresInDays.value * 86_400_000).toLocaleDateString(),
)
const canCreateApiKey = computed(() => newApiKeyName.value.trim().length > 0)

// The API base URL ends with "/api/v1/" (or is "/api/v1" in dev).
const apiBaseUrl = new URL(
  import.meta.env.VITE_API_BASE_URL ?? '/api/v1',
  window.location.origin,
).href.replace(/\/?$/, '/')
const apiDocsUrl = `${apiBaseUrl}docs`
const curlExample = `curl -H "Authorization: Bearer <your API key>" ${apiBaseUrl}users/me`
const creatingApiKey = ref(false)
const createdApiKeyToken = ref('')
const showNewApiKeyDialog = ref(false)

async function loadApiKeys() {
  apiKeysLoading.value = true
  apiKeysError.value = ''
  try {
    apiKeys.value = await apiKeysApi.listApiKeys()
  } catch (err) {
    apiKeysError.value = getErrorMessage(err, 'Could not load your API keys.')
  } finally {
    apiKeysLoading.value = false
  }
}

function openAddApiKeyDialog() {
  newApiKeyName.value = ''
  newApiKeyExpiresInDays.value = 30
  apiKeysError.value = ''
  showAddApiKeyDialog.value = true
}

async function onAddApiKey() {
  if (!canCreateApiKey.value) return
  creatingApiKey.value = true
  apiKeysError.value = ''
  try {
    const created = await apiKeysApi.createApiKey({
      name: newApiKeyName.value.trim(),
      expires_at: new Date(
        Date.now() + newApiKeyExpiresInDays.value * 86_400_000,
      ).toISOString(),
    })
    showAddApiKeyDialog.value = false
    createdApiKeyToken.value = created.token
    showNewApiKeyDialog.value = true
    await loadApiKeys()
  } catch (err) {
    apiKeysError.value = getErrorMessage(err, 'Could not create this API key.')
  } finally {
    creatingApiKey.value = false
  }
}

async function onRevokeApiKey(apiKey: ApiKey) {
  const label = apiKey.name || `Key ${apiKey.prefix}…`
  if (!confirm(`Revoke ${label}? Anything using this key will stop working immediately.`)) return

  apiKeysError.value = ''
  try {
    await apiKeysApi.revokeApiKey(apiKey.id)
    await loadApiKeys()
  } catch (err) {
    apiKeysError.value = getErrorMessage(err, 'Could not revoke this API key.')
  }
}

async function copyApiKeyToken() {
  try {
    await navigator.clipboard.writeText(createdApiKeyToken.value)
  } catch {
    // Clipboard access can fail silently (e.g. insecure context); the token
    // stays visible in the dialog so the user can copy it manually.
  }
}

onMounted(loadApiKeys)
</script>

<template>
  <UCard>
    <template #header>
      <div class="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 class="text-lg font-semibold text-highlighted">API keys</h2>
          <p class="text-sm text-muted">
            Use an API key to authenticate requests to the API instead of signing in.
          </p>
        </div>
        <div class="flex gap-2 shrink-0">
          <UButton
            label="API documentation"
            icon="i-lucide-book-open"
            color="neutral"
            variant="outline"
            size="sm"
            :to="apiDocsUrl"
            target="_blank"
          />
          <UButton label="Create API key" icon="i-lucide-plus" size="sm" @click="openAddApiKeyDialog" />
        </div>
      </div>
    </template>

    <div class="flex flex-col gap-4">
          <UAlert
            v-if="apiKeysError"
            color="error"
            variant="outline"
            :description="apiKeysError"
          />

          <div v-if="apiKeysLoading && apiKeys.length === 0" class="flex flex-col gap-2" aria-busy="true">
            <USkeleton v-for="n in 2" :key="n" class="h-14 w-full" />
          </div>

          <p v-else-if="apiKeys.length === 0" class="text-sm text-surface-500 dark:text-surface-400">
            No API keys yet.
          </p>

          <ul v-else class="flex flex-col gap-2 list-none p-0 m-0">
            <li
              v-for="apiKey in apiKeys"
              :key="apiKey.id"
              class="flex items-center justify-between gap-4 py-2 border-b border-surface-200 dark:border-surface-700 last:border-b-0"
            >
              <div class="flex flex-col">
                <span class="text-sm font-medium text-surface-900 dark:text-surface-0">
                  {{ apiKey.name || 'Unnamed key' }}
                  <code class="text-xs text-surface-500 dark:text-surface-400">{{ apiKey.prefix }}…</code>
                </span>
                <span class="text-xs text-surface-500 dark:text-surface-400">
                  Created {{ new Date(apiKey.created_at).toLocaleDateString() }}
                  <template v-if="apiKey.last_used_at">
                    · Last used {{ new Date(apiKey.last_used_at).toLocaleDateString() }}
                  </template>
                  <template v-if="apiKey.expires_at">
                    · Expires {{ new Date(apiKey.expires_at).toLocaleDateString() }}
                  </template>
                </span>
              </div>
              <UButton
                icon="i-lucide-trash-2"
                color="error"
                variant="ghost"
                aria-label="Revoke API key"
                @click="onRevokeApiKey(apiKey)"
              />
            </li>
          </ul>

          <USeparator />

          <div class="flex flex-col gap-2">
            <span class="text-sm font-medium text-highlighted">Using a key</span>
            <p class="m-0 text-sm text-muted">
              Send the key in the <code>Authorization</code> header. To try requests in the API
              documentation, click <strong>Authorize</strong> there and paste the key.
            </p>
            <pre
              class="m-0 overflow-x-auto rounded-md bg-elevated p-3 text-xs"
            ><code>{{ curlExample }}</code></pre>
          </div>
    </div>

    <UModal
      v-model:open="showAddApiKeyDialog"
      title="Create API key"
      :ui="{ content: 'max-w-md', footer: 'justify-end' }"
    >
      <template #body>
      <form id="create-api-key-form" class="flex flex-col gap-4" @submit.prevent="onAddApiKey">
        <div class="flex flex-col gap-2">
          <label for="api-key-name" class="font-medium text-sm">Name</label>
          <UInput
            id="api-key-name"
            v-model="newApiKeyName"
            placeholder="e.g. CI pipeline"
            required
            maxlength="100"
            autofocus
            class="w-full"
          />
        </div>
        <div class="flex flex-col gap-2">
          <label for="api-key-expiration" class="font-medium text-sm">Expiration</label>
          <USelect
            id="api-key-expiration"
            v-model="newApiKeyExpiresInDays"
            :items="expirationOptions"
            class="w-full"
          />
          <p class="m-0 text-sm text-muted">The key stops working on {{ newApiKeyExpiresOn }}.</p>
        </div>
        <UAlert
          v-if="apiKeysError"
          color="error"
          variant="outline"
          :description="apiKeysError"
        />
      </form>
      </template>
      <template #footer>
        <UButton label="Cancel" icon="i-lucide-x" variant="ghost" @click="showAddApiKeyDialog = false" />
        <UButton
          type="submit"
          form="create-api-key-form"
          label="Create"
          icon="i-lucide-check"
          :loading="creatingApiKey"
          :disabled="!canCreateApiKey"
        />
      </template>
    </UModal>

    <UModal
      v-model:open="showNewApiKeyDialog"
      title="API key created"
      :ui="{ content: 'max-w-md', footer: 'justify-end' }"
    >
      <template #body>
      <div class="flex flex-col gap-4">
        <UAlert
          color="warning"
          variant="outline"
          description="Copy this key now. You won't be able to see it again."
        />
        <UInput :model-value="createdApiKeyToken" readonly class="w-full font-mono text-xs">
          <template #trailing>
            <UButton
              icon="i-lucide-copy"
              color="neutral"
              variant="link"
              size="sm"
              aria-label="Copy API key"
              @click="copyApiKeyToken"
            />
          </template>
        </UInput>
      </div>
      </template>
      <template #footer>
        <UButton label="Done" icon="i-lucide-check" @click="showNewApiKeyDialog = false" />
      </template>
    </UModal>
  </UCard>
</template>
