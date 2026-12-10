<script setup lang="ts">
import { FolderGit2, House, ListChecks } from '@lucide/vue'
import { useSidebar } from '~/components/ui/sidebar'

const route = useRoute()
const { setOpenMobile } = useSidebar()
const links = [
  {
    label: 'Home',
    to: '/',
    icon: House,
  },
  {
    label: 'Runs',
    to: '/runs',
    icon: ListChecks,
    // Runs also live under /{projectSlug}/...
    active: () => route.path === '/runs' || route.params.projectSlug !== undefined,
  },
  {
    label: 'Projects',
    to: '/projects',
    icon: FolderGit2,
  },
]
</script>

<template>
  <UiSidebar collapsible="icon">
    <UiSidebarHeader>
      <NuxtLink
        to="/"
        aria-label="Flok home"
        class="flex h-8 items-center rounded-md px-1.5 outline-hidden focus-visible:ring-2 focus-visible:ring-sidebar-ring"
        @click="setOpenMobile(false)"
      >
        <BrandWordmark compact />
      </NuxtLink>
    </UiSidebarHeader>

    <UiSidebarContent class="px-2 pt-2">
      <nav aria-label="Platform navigation">
        <UiSidebarMenu>
          <UiSidebarMenuItem
            v-for="link in links"
            :key="link.to"
          >
            <UiSidebarMenuButton
              as-child
              :is-active="link.active ? link.active() : (route.path === link.to || route.path.startsWith(`${link.to}/`))"
              :tooltip="link.label"
            >
              <NuxtLink
                :to="link.to"
                @click="setOpenMobile(false)"
              >
                <component
                  :is="link.icon"
                  aria-hidden="true"
                />
                <span class="group-data-[collapsible=icon]:sr-only">{{ link.label }}</span>
              </NuxtLink>
            </UiSidebarMenuButton>
          </UiSidebarMenuItem>
        </UiSidebarMenu>
      </nav>
    </UiSidebarContent>

    <UiSidebarFooter>
      <slot name="account" />
    </UiSidebarFooter>
  </UiSidebar>
</template>
