<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { DropdownMenuItem, TableColumn } from '@nuxt/ui'
import { useToast } from '@nuxt/ui/composables'
import { useConfirm } from '@/composables/useConfirm'
import LaboratorySelect from '@/components/auth/LaboratorySelect.vue'
import UserGroupsModal from '@/components/groups/UserGroupsModal.vue'
import UserGroupBadges from '@/components/groups/UserGroupBadges.vue'
import {
  deleteUser,
  listAllUsers,
  resendInvitation,
  resetTwoFactor,
  setLaboratory,
  unlockUser,
} from '@/api/users'
import { getErrorMessage } from '@/api/errors'
import InviteUserModal from '@/components/users/InviteUserModal.vue'
import { listLaboratories } from '@/api/laboratories'
import { listUserGroups } from '@/api/userGroups'
import type { Laboratory, User, UserGroup } from '@/api/types'
import { useAuthStore } from '@/stores/auth'
import { manualSorting, useTableView } from '@/composables/useTableView'
import { sortHeader } from '@/composables/tableColumns'
import TableFilterDrawer from '@/components/ui/TableFilterDrawer.vue'
import TablePagination from '@/components/ui/TablePagination.vue'
import TableLoadingSkeleton from '@/components/ui/TableLoadingSkeleton.vue'

const auth = useAuthStore()
const confirm = useConfirm()
const toast = useToast()
const users = ref<User[]>([])
const laboratories = ref<Laboratory[]>([])
const groups = ref<UserGroup[]>([])
const loading = ref(false)
const loadError = ref('')
const actionError = ref('')

const labDialogVisible = ref(false)
const labDialogUser = ref<User | null>(null)
const labDialogValue = ref<string | null>(null)
const labDialogSaving = ref(false)

const inviteDialogVisible = ref(false)

const groupsDialogVisible = ref(false)
const groupsDialogUser = ref<User | null>(null)

const view = useTableView(users, {
  searchFields: ['firstName', 'lastName', 'email', 'laboratory.laboratoryName'],
  filters: {
    firstName: { field: 'firstName' },
    lastName: { field: 'lastName' },
    email: { field: 'email' },
    laboratory: { field: 'laboratory.laboratoryName', mode: 'equals' },
  },
  sortAccessors: { laboratory: 'laboratory.laboratoryName' },
})

const columns: TableColumn<User>[] = [
  { id: 'firstName', accessorKey: 'firstName', header: sortHeader('First name') },
  { id: 'lastName', accessorKey: 'lastName', header: sortHeader('Last name') },
  { id: 'email', accessorKey: 'email', header: sortHeader('Email') },
  { id: 'laboratory', header: sortHeader('Laboratory') },
  { id: 'groups', header: 'Groups', meta: { class: { td: 'w-56 whitespace-normal' } } },
  { id: 'actions', header: '', meta: { class: { td: 'w-12' } } },
]

async function load() {
  loading.value = true
  loadError.value = ''
  try {
    const [loadedUsers, loadedLabs, loadedGroups] = await Promise.all([
      listAllUsers(),
      listLaboratories(),
      listUserGroups(),
    ])
    users.value = loadedUsers
    laboratories.value = loadedLabs
    groups.value = loadedGroups
  } catch {
    loadError.value = 'Could not load users.'
  } finally {
    loading.value = false
  }
}

onMounted(load)

function applyUpdate(updated: User) {
  users.value = users.value.map((u) => (u.id === updated.id ? updated : u))
}

function openGroupsDialog(user: User) {
  actionError.value = ''
  groupsDialogUser.value = user
  groupsDialogVisible.value = true
}

function rowMenuItems(user: User): DropdownMenuItem[] {
  const items: DropdownMenuItem[] = [
    {
      label: 'Groups',
      icon: 'i-lucide-shield',
      onSelect: () => openGroupsDialog(user),
    },
    {
      label: 'Edit lab',
      icon: 'i-lucide-building-2',
      onSelect: () => openLabDialog(user),
    },
  ]
  if (user.isLocked) {
    items.push({
      label: 'Unlock account',
      icon: 'i-lucide-lock-open',
      onSelect: () => unlock(user),
    })
  }
  if (!user.invitationPending && user.id !== auth.user?.id) {
    items.push({
      label: 'Reset two-factor',
      icon: 'i-lucide-shield-off',
      onSelect: () => confirmResetTwoFactor(user),
    })
  }
  if (user.invitationPending && auth.config.invitationsEnabled) {
    items.push({
      label: 'Resend invitation',
      icon: 'i-lucide-send',
      onSelect: () => resendInvitationTo(user),
    })
  }
  if (user.invitationPending) {
    items.push(
      { type: 'separator' },
      {
        label: 'Withdraw invitation',
        icon: 'i-lucide-user-x',
        color: 'error',
        onSelect: () => confirmWithdrawInvitation(user),
      },
    )
  } else if (user.id !== auth.user?.id) {
    items.push(
      { type: 'separator' },
      {
        label: 'Delete account',
        icon: 'i-lucide-trash-2',
        color: 'error',
        onSelect: () => confirmDeleteUser(user),
      },
    )
  }
  return items
}

async function resendInvitationTo(user: User) {
  actionError.value = ''
  try {
    applyUpdate(await resendInvitation(user.id))
    toast.add({
      color: 'success',
      title: 'Invitation sent',
      description: `We emailed a new link to ${user.email}.`,
    })
  } catch (err) {
    actionError.value = getErrorMessage(err, 'Could not resend the invitation. Please try again.')
  }
}

async function unlock(user: User) {
  actionError.value = ''
  try {
    applyUpdate(await unlockUser(user.id))
    toast.add({
      color: 'success',
      title: 'Account unlocked',
      description: `${user.email} can sign in again.`,
    })
  } catch (err) {
    actionError.value = getErrorMessage(err, 'Could not unlock this account.')
  }
}

function confirmResetTwoFactor(user: User) {
  confirm.require({
    message: `Remove the authenticator app and all passkeys of ${user.firstName} ${user.lastName} (${user.email})? Use this when they lost them. They sign in with their password alone${auth.config.twoFactorRequired ? ' and then have to set up a new second factor' : ''}.`,
    header: 'Reset two-factor authentication',
    rejectLabel: 'Cancel',
    acceptLabel: 'Reset',
    acceptColor: 'error',
    accept: () => resetTwoFactorConfirmed(user),
  })
}

async function resetTwoFactorConfirmed(user: User) {
  actionError.value = ''
  try {
    applyUpdate(await resetTwoFactor(user.id))
    toast.add({
      color: 'success',
      title: 'Two-factor authentication reset',
      description: `${user.email} can now set up a new second factor.`,
    })
  } catch (err) {
    actionError.value = getErrorMessage(err, 'Could not reset two-factor authentication.')
  }
}

function confirmWithdrawInvitation(user: User) {
  confirm.require({
    message: `Withdraw the invitation for ${user.firstName} ${user.lastName} (${user.email})? Their invitation link stops working.`,
    header: 'Withdraw invitation',
    rejectLabel: 'Cancel',
    acceptLabel: 'Withdraw',
    acceptColor: 'error',
    accept: () => withdrawInvitation(user),
  })
}

async function withdrawInvitation(user: User) {
  actionError.value = ''
  try {
    await deleteUser(user.id)
    users.value = users.value.filter((u) => u.id !== user.id)
  } catch (err) {
    actionError.value = getErrorMessage(err, 'Could not withdraw the invitation. Please try again.')
  }
}

function onInvited(user: User) {
  users.value = [...users.value, user]
  toast.add({
    color: 'success',
    title: 'Invitation sent',
    description: `${user.firstName} ${user.lastName} gets an email to activate their account.`,
  })
}

function openLabDialog(user: User) {
  actionError.value = ''
  labDialogUser.value = user
  labDialogValue.value = user.laboratoryId
  labDialogVisible.value = true
}

async function saveLabDialog() {
  const user = labDialogUser.value
  if (!user) return
  const nextLaboratoryId = labDialogValue.value
  const isReset = nextLaboratoryId === null

  const perform = async () => {
    labDialogSaving.value = true
    actionError.value = ''
    try {
      const updated = await setLaboratory(user.id, nextLaboratoryId)
      applyUpdate(updated)
      labDialogVisible.value = false
    } catch {
      actionError.value = 'Could not update this user. Please try again.'
    } finally {
      labDialogSaving.value = false
    }
  }

  if (isReset && user.laboratoryId !== null) {
    confirm.require({
      message: `Remove ${user.firstName} ${user.lastName} from ${user.laboratory?.laboratoryName ?? 'their laboratory'}?`,
      header: 'Reset laboratory',
      rejectLabel: 'Cancel',
      acceptLabel: 'Remove',
      acceptColor: 'error',
      accept: perform,
    })
    return
  }

  confirm.require({
    message: `Change ${user.firstName} ${user.lastName}'s laboratory?`,
    header: 'Change laboratory',
    rejectLabel: 'Cancel',
    acceptLabel: 'Change',
    accept: perform,
  })
}

function confirmDeleteUser(user: User) {
  confirm.require({
    message: `Permanently delete ${user.firstName} ${user.lastName} (${user.email})? This cannot be undone.`,
    header: 'Delete account',
    rejectLabel: 'Cancel',
    acceptLabel: 'Delete',
    acceptColor: 'error',
    accept: () => deleteUserConfirmed(user),
  })
}

async function deleteUserConfirmed(user: User) {
  actionError.value = ''
  try {
    await deleteUser(user.id)
    users.value = users.value.filter((u) => u.id !== user.id)
  } catch {
    actionError.value = 'Could not delete this user. Please try again.'
  }
}
</script>

<template>
  <div class="flex flex-col gap-6">
    <div class="flex flex-wrap items-start justify-between gap-3">
      <p class="text-sm text-muted">
        What users may do comes from their groups. Define groups on the Groups &amp; Permissions
        tab.
      </p>
      <UButton
        v-if="auth.config.invitationsEnabled"
        label="Invite user"
        icon="i-lucide-user-plus"
        @click="inviteDialogVisible = true"
      />
    </div>

    <UAlert v-if="loadError" color="error" variant="outline" :description="loadError" />
    <UAlert v-if="actionError" color="error" variant="outline" :description="actionError" />

    <div class="flex flex-col gap-3">
      <div class="flex flex-wrap items-center justify-between gap-3">
        <UInput
          v-model="view.search"
          icon="i-lucide-search"
          placeholder="Keyword Search"
          class="w-full max-w-sm"
        />
        <TableFilterDrawer :active-count="view.activeFilterCount" @reset="view.resetFilters()">
          <UFormField label="First name">
            <UInput
              v-model="view.filters.firstName"
              placeholder="Search by first name"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Last name">
            <UInput
              v-model="view.filters.lastName"
              placeholder="Search by last name"
              class="w-full"
            />
          </UFormField>
          <UFormField label="Email">
            <UInput v-model="view.filters.email" placeholder="Search by email" class="w-full" />
          </UFormField>
          <UFormField label="Laboratory">
            <USelectMenu
              v-model="view.filters.laboratory"
              :items="laboratories"
              label-key="laboratoryName"
              value-key="laboratoryName"
              placeholder="Any laboratory"
              clear
              class="w-full"
            />
          </UFormField>
        </TableFilterDrawer>
      </div>

      <UTable
        v-model:sorting="view.sorting"
        :sorting-options="manualSorting"
        :data="view.rows"
        :columns="columns"
        :loading="loading"
        :get-row-id="(user: User) => user.id"
        empty="No users found."
      >
        <template #loading>
          <TableLoadingSkeleton />
        </template>
        <template #email-cell="{ row }">
          <div class="flex items-center gap-2">
            <span>{{ row.original.email }}</span>
            <UBadge
              v-if="row.original.invitationPending"
              label="Invited"
              color="warning"
              variant="subtle"
              size="sm"
            />
            <UBadge
              v-if="row.original.isLocked"
              label="Locked"
              icon="i-lucide-lock"
              color="error"
              variant="subtle"
              size="sm"
            />
          </div>
        </template>
        <template #laboratory-cell="{ row }">
          {{ row.original.laboratory?.laboratoryName ?? '—' }}
        </template>
        <template #groups-cell="{ row }">
          <UserGroupBadges :user="row.original" />
        </template>
        <template #actions-cell="{ row }">
          <div class="flex justify-end">
            <UDropdownMenu :items="rowMenuItems(row.original)" :content="{ align: 'end' }">
              <UButton
                icon="i-lucide-ellipsis-vertical"
                variant="ghost"
                color="neutral"
                square
                aria-label="User actions"
              />
            </UDropdownMenu>
          </div>
        </template>
      </UTable>
      <TablePagination
        v-model:page="view.page"
        v-model:page-size="view.pageSize"
        :total="view.total"
      />
    </div>

    <UModal
      v-model:open="labDialogVisible"
      title="Edit lab"
      :ui="{ content: 'max-w-md', footer: 'justify-end' }"
    >
      <template #body>
        <div v-if="labDialogUser" class="flex flex-col gap-4">
          <p class="text-sm text-surface-600 dark:text-surface-300">
            {{ labDialogUser.firstName }} {{ labDialogUser.lastName }} ({{ labDialogUser.email }})
          </p>
          <LaboratorySelect v-model="labDialogValue" />
        </div>
      </template>
      <template #footer>
        <UButton
          label="Cancel"
          icon="i-lucide-x"
          variant="ghost"
          @click="labDialogVisible = false"
        />
        <UButton
          label="Save"
          icon="i-lucide-save"
          :loading="labDialogSaving"
          @click="saveLabDialog"
        />
      </template>
    </UModal>

    <InviteUserModal
      v-model:open="inviteDialogVisible"
      :groups="groups"
      choose-laboratory
      @invited="onInvited"
    />

    <UserGroupsModal
      v-model:open="groupsDialogVisible"
      :user="groupsDialogUser"
      :groups="groups"
      @saved="applyUpdate"
    />
  </div>
</template>
