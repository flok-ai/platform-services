<script setup lang="ts">
import { Check, ChevronsUpDown } from '@lucide/vue'
import { ALL_PROJECTS_SLUG } from '#shared/utils/zod-schemas/project-read.schema'
import { storeToRefs } from 'pinia'
import { useProjectsStore } from '~/stores/projects.store'

// Self-fetching: renders once in the breadcrumb and owns its project list read.
// The store shares the request with any page that needs the same list.
const projectsStore = useProjectsStore()
const { allProjects } = storeToRefs(projectsStore)
await callOnce('projects:list:switcher', projectsStore.fetchProjects, { mode: 'navigation' })

const {
  slug, isAll, project, notFound,
} = useProjectScope()
const items = computed(() => [
  {
    slug: ALL_PROJECTS_SLUG,
    name: 'All projects',
  },
  ...(allProjects.value ?? []),
])
// An unknown slug is never echoed: the URL is invalid, so the label says so.
const label = computed(() => isAll.value ? 'All projects' : project.value?.name ?? (notFound.value ? 'Not found' : 'Project'))
</script>

<template>
  <UiDropdownMenu>
    <UiDropdownMenuTrigger as-child>
      <UiButton
        variant="ghost"
        size="sm"
        class="h-7 gap-1 px-2 font-normal"
        :aria-label="`Switch project, current: ${label}`"
      >
        {{ label }}
        <ChevronsUpDown
          class="size-3.5 text-muted-foreground"
          aria-hidden="true"
        />
      </UiButton>
    </UiDropdownMenuTrigger>
    <UiDropdownMenuContent align="start">
      <UiDropdownMenuItem
        v-for="item in items"
        :key="item.slug"
        as-child
      >
        <NuxtLink :to="`/projects/${item.slug}/runs`">
          <Check
            :class="item.slug === slug ? '' : 'invisible'"
            aria-hidden="true"
          />
          {{ item.name }}
        </NuxtLink>
      </UiDropdownMenuItem>
    </UiDropdownMenuContent>
  </UiDropdownMenu>
</template>
