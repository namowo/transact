<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { RouterLink, RouterView, useRoute, useRouter } from 'vue-router'
import type { RouteRecordNormalized } from 'vue-router'
import type { NavigationMenuItem } from '@nuxt/ui'
import NotificationCenter from '@/components/NotificationCenter.vue'
import ThemeToggle from '@/components/ThemeToggle.vue'
import GlobalProgressBar from '@/components/GlobalProgressBar.vue'
import TourGuide from '@/components/tour/TourGuide.vue'
import { useAuthStore } from '@/stores/auth'
import { useTourStore } from '@/stores/tour'
import { usePendingRequests } from '@/composables/usePendingRequests'
import { currentDocLabel } from '@/docs/currentPage'

const router = useRouter()
const route = useRoute()
const auth = useAuthStore()
// The sidebar's slide-over menu on small screens. It must start closed:
// while open it's a modal layer that blocks pointer events on the rest of
// the page, even at desktop widths where it's hidden. Desktop collapsing is
// separate and persisted by UDashboardGroup.
const mobileMenuOpen = ref(false)
const tour = useTourStore()
const { labRequestCount, newLabRequestCount, load: loadPendingRequests } = usePendingRequests()

if (auth.isAuthenticated) loadPendingRequests()

const routeName = computed(() => route.name?.toString() ?? '')

// A study's pages (details, scenarios, data entry) are reached from several
// lists, so the list the user came from stays highlighted in the menu.
const studyLists = ['studies-all', 'studies-laboratory', 'studies-current', 'studies-quality-check']
const studyPages = ['studies-published', 'studies-edit', 'studies-new', 'data-entry']
const lastStudyList = ref<string | null>(null)
watch(
  routeName,
  (name) => {
    if (studyLists.includes(name)) lastStudyList.value = name
  },
  { immediate: true },
)
const isStudyPage = computed(
  () => studyPages.includes(routeName.value) || routeName.value.startsWith('scenarios'),
)
// The list highlighted for the current route.
const activeStudyList = computed(() => {
  if (studyLists.includes(routeName.value)) return routeName.value
  if (!isStudyPage.value) return null
  if (lastStudyList.value) return lastStudyList.value
  // Opened directly: the published version belongs to the public list,
  // everything else to the laboratory's own studies.
  if (routeName.value === 'studies-published' || !auth.user?.laboratoryId) return 'studies-all'
  return 'studies-laboratory'
})

// Tour targets for whole sections, by the heading that opens them.
const sectionTourClass: Record<string, string> = {
  Laboratory: 'tour-nav-laboratory',
  'Lab Admin': 'tour-nav-lab-admin',
  Review: 'tour-nav-quality',
  Admin: 'tour-nav-admin',
}

// Managing the user's own laboratory; each page needs its own permission.
const labAdminItems = computed<NavigationMenuItem[]>(() => [
  ...(auth.canAny('lab.manage_members', 'lab.manage_groups')
    ? [
        {
          label: 'Users & Groups',
          icon: 'i-lucide-users',
          to: { name: auth.isLabAdmin ? 'lab-users' : 'lab-groups' },
          active: routeName.value === 'lab-users' || routeName.value === 'lab-groups',
          badge: labRequestCount.value > 0 ? labRequestCount.value : undefined,
        },
      ]
    : []),
  ...(auth.can('lab.manage_settings')
    ? [{ label: 'Settings', icon: 'i-lucide-settings', to: { name: 'lab-settings' } }]
    : []),
])

// A compact sidebar: shorter links and section headings.
const navMenuUi = { link: 'py-1', label: 'pt-0 pb-0.5 text-muted' }

// Sections are always expanded: a heading followed by its links.
const navGroups = computed<NavigationMenuItem[][]>(() =>
  auth.isAuthenticated
    ? [
        [
          {
            label: 'Dashboard',
            icon: 'i-lucide-layout-dashboard',
            to: { name: 'dashboard' },
            // '/' is a prefix of every route, so match the dashboard route exactly.
            active: routeName.value === 'dashboard',
          },
          {
            label: 'Studies',
            icon: 'i-lucide-book-open',
            to: { name: 'studies-all' },
            active: activeStudyList.value === 'studies-all',
            class: 'tour-nav-studies',
          },
          {
            label: 'Data download',
            icon: 'i-lucide-download',
            to: { name: 'data-models' },
            class: 'tour-nav-data',
          },
        ],
        [
          { label: 'Laboratory', type: 'label' },
          ...(auth.user?.laboratoryId
            ? [
                {
                  label: 'Studies',
                  icon: 'i-lucide-book-marked',
                  to: { name: 'studies-laboratory' },
                  active: activeStudyList.value === 'studies-laboratory',
                },
              ]
            : []),
          {
            label: 'Methods',
            icon: 'i-lucide-flask-conical',
            to: { name: 'settings-methods-extraction' },
            active: routeName.value.startsWith('settings-methods-'),
          },
        ],
        ...(labAdminItems.value.length
          ? [[{ label: 'Lab Admin', type: 'label' as const }, ...labAdminItems.value]]
          : []),
        ...(auth.canQualityCheck
          ? [
              [
                { label: 'Review', type: 'label' as const },
                {
                  label: 'Quality Check',
                  icon: 'i-lucide-square-check',
                  to: { name: 'studies-quality-check' },
                  active: activeStudyList.value === 'studies-quality-check',
                },
              ],
            ]
          : []),
        ...(auth.isAdmin || auth.canSeeCurrentStudies
          ? [
              [
                { label: 'Admin', type: 'label' as const },
                ...(auth.canSeeCurrentStudies
                  ? [
                      {
                        label: 'Current studies',
                        icon: 'i-lucide-book-dashed',
                        to: { name: 'studies-current' },
                        active: activeStudyList.value === 'studies-current',
                      },
                    ]
                  : []),
                ...(auth.canAny('users.manage', 'groups.manage')
                  ? [
                      {
                        label: 'Users & Groups',
                        icon: 'i-lucide-users',
                        to: { name: auth.can('users.manage') ? 'admin-users' : 'admin-groups' },
                        active:
                          routeName.value === 'admin-users' || routeName.value === 'admin-groups',
                      },
                    ]
                  : []),
                ...(auth.can('laboratories.manage')
                  ? [
                      {
                        label: 'Laboratories',
                        icon: 'i-lucide-building-2',
                        to: { name: 'laboratories' },
                        badge: newLabRequestCount.value > 0 ? newLabRequestCount.value : undefined,
                      },
                    ]
                  : []),
                ...(auth.canAny('catalog.edit', 'catalog.delete')
                  ? [
                      {
                        label: 'Item Catalog',
                        icon: 'i-lucide-package',
                        to: { name: 'admin-item-catalog' },
                      },
                    ]
                  : []),
                ...(auth.can('site_settings.manage')
                  ? [{ label: 'Legal Pages', icon: 'i-lucide-scale', to: { name: 'admin-legal' } }]
                  : []),
              ],
            ]
          : []),
      ]
    : [
        [
          { label: 'Studies', icon: 'i-lucide-book-open', to: { name: 'studies-all' } },
          { label: 'Data download', icon: 'i-lucide-download', to: { name: 'data-models' } },
        ],
      ],
)

const userMenuItems = computed(() => [
  [
    {
      label: 'Edit profile',
      icon: 'i-lucide-user-pen',
      onSelect: () => router.push({ name: 'profile' }),
    },
    {
      label: 'Take the tour',
      icon: 'i-lucide-map',
      onSelect: () => tour.start('onboarding', { force: true }),
    },
  ],
  [
    {
      label: 'Log out',
      icon: 'i-lucide-log-out',
      onSelect: async () => {
        await auth.logout()
        router.push({ name: 'login' })
      },
    },
  ],
])

function initials(firstName?: string, lastName?: string) {
  return `${firstName?.[0] ?? ''}${lastName?.[0] ?? ''}`.toUpperCase()
}

type Crumb = { label: string; name: string | undefined }

function trail(matched: RouteRecordNormalized[]): Crumb[] {
  // A page in a sidebar section starts its trail at that section's heading.
  const sectionIndex = matched.map((r) => !!r.meta.section).lastIndexOf(true)
  return [
    ...(sectionIndex >= 0
      ? [{ label: matched[sectionIndex]!.meta.section as string, name: undefined }]
      : []),
    ...matched
      .slice(Math.max(sectionIndex, 0))
      .filter((r) => r.meta.breadcrumb)
      .map((r) => ({ label: r.meta.breadcrumb as string, name: r.name as string | undefined })),
  ]
}

const breadcrumbItems = computed(() => {
  let items = trail(route.matched)

  // A study's pages start with the trail of the list the user came from
  // (e.g. "Laboratory › Studies"), in place of the generic "Studies".
  const studiesIndex = route.matched.findIndex((r) => r.name === 'studies')
  if (isStudyPage.value && activeStudyList.value && studiesIndex >= 0) {
    items = [
      ...trail(router.resolve({ name: activeStudyList.value }).matched),
      ...trail(route.matched.slice(studiesIndex + 1)),
    ]
  }

  if (route.name === 'docs-page') {
    // "Documentation" links back to the overview.
    items[items.length - 1]!.name = 'docs'
    if (currentDocLabel.value) items.push({ label: currentDocLabel.value, name: undefined })
  }

  if (route.name === 'dashboard' && !auth.isAuthenticated) {
    items[items.length - 1] = { label: 'Startpage', name: 'dashboard' }
  }

  return [
    { label: '', icon: 'i-lucide-house', to: { name: 'dashboard' } },
    ...items.map((item) => ({
      label: item.label,
      to: item.name ? { name: item.name } : undefined,
    })),
  ]
})

// The breadcrumb is hidden below `lg` (navbar center slot), so show at least the page title there.
const pageTitle = computed(() => breadcrumbItems.value.at(-1)?.label || undefined)

const secondaryNavGroup = [
  { label: 'Documentation', icon: 'i-lucide-file-text', to: { name: 'docs' } },
  {
    label: 'Report a bug',
    icon: 'i-lucide-message-circle',
    to: 'https://github.com/namowo/transact/issues',
    target: '_blank',
  },
]

const appVersion = __APP_VERSION__

const footerLinks = [
  {
    label: 'Documentation',
    to: { name: 'docs' },
  },
  {
    label: 'Site Print',
    to: { name: 'site-print' },
  },
  {
    label: 'Privacy Policy',
    to: { name: 'privacy-policy' },
  },
]
</script>

<template>
  <UDashboardGroup unit="rem" storage="local">
    <UDashboardSidebar
      id="app-sidebar"
      v-model:open="mobileMenuOpen"
      collapsible
      resizable
      class="bg-elevated/25"
      :ui="{
        body: 'gap-3',
        root: 'transition-[width] duration-200 ease-in-out data-[dragging=true]:transition-none',
      }"
    >
      <template #header="{ collapsed }">
        <RouterLink :to="{ name: 'dashboard' }" class="flex items-center gap-2 px-1 min-w-0">
          <img src="/transact_logo_dark.png" alt="TransAct" class="size-6 shrink-0 dark:hidden" />
          <img
            src="/transact_logo_light.png"
            alt="TransAct"
            class="size-6 shrink-0 hidden dark:block"
          />
          <span v-if="!collapsed" class="font-semibold text-sm truncate">TransAct Repository</span>
        </RouterLink>
      </template>

      <template #default="{ collapsed }">
        <UNavigationMenu
          v-for="(group, index) in navGroups"
          :key="index"
          :collapsed="collapsed"
          :items="group"
          orientation="vertical"
          tooltip
          popover
          :ui="navMenuUi"
          :class="sectionTourClass[group[0]?.label ?? '']"
        />

        <UNavigationMenu
          :collapsed="collapsed"
          :items="[secondaryNavGroup]"
          orientation="vertical"
          tooltip
          popover
          :ui="navMenuUi"
          class="mt-auto"
          data-tour="nav-docs"
        />
      </template>

      <template #footer="{ collapsed }">
        <UDropdownMenu
          v-if="auth.isAuthenticated"
          :items="userMenuItems"
          :content="{ align: 'center' }"
        >
          <UButton
            data-tour="user-menu"
            color="neutral"
            variant="ghost"
            block
            :square="collapsed"
            class="data-[state=open]:bg-elevated"
          >
            <UAvatar :text="initials(auth.user?.firstName, auth.user?.lastName)" size="xs" />
            <span v-if="!collapsed" class="truncate"
              >{{ auth.user?.firstName }} {{ auth.user?.lastName }}</span
            >
          </UButton>
        </UDropdownMenu>
        <UButton
          v-else
          :label="collapsed ? undefined : 'Log in'"
          icon="i-lucide-log-in"
          color="primary"
          block
          :square="collapsed"
          :to="{ name: 'login' }"
        />
      </template>
    </UDashboardSidebar>

    <!-- Reserve the scrollbar's space so content doesn't shift sideways when
         moving between short and long pages. -->
    <UDashboardPanel id="app-content" :ui="{ body: '[scrollbar-gutter:stable]' }">
      <template #header>
        <UDashboardNavbar
          :title="pageTitle"
          :ui="{ root: 'relative', right: 'gap-2', title: 'lg:hidden' }"
        >
          <template #leading>
            <UDashboardSidebarCollapse />
          </template>

          <template #default>
            <UBreadcrumb :items="breadcrumbItems" />
            <!-- Drawn over the navbar's bottom border. -->
            <GlobalProgressBar class="absolute inset-x-0 -bottom-px z-10" />
          </template>

          <template #right>
            <div v-if="auth.isAuthenticated" data-tour="notifications" class="flex">
              <NotificationCenter />
            </div>
            <ThemeToggle />
          </template>
        </UDashboardNavbar>
      </template>

      <template #body>
        <div class="max-w-6xl w-full mx-auto flex flex-col flex-1">
          <RouterView />
        </div>

        <UFooter :ui="{ root: 'border-t border-default mt-8' }">
          <template #left>
            <span class="text-sm text-muted"
              >&copy; {{ new Date().getFullYear() }} namowo GmbH</span
            >
          </template>

          <UNavigationMenu :items="footerLinks" variant="link" />

          <template #right>
            <span class="text-sm text-muted">{{ appVersion }}</span>
          </template>
        </UFooter>
      </template>
    </UDashboardPanel>

    <TourGuide v-if="auth.isAuthenticated" />
  </UDashboardGroup>
</template>
