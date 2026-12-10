<script setup lang="ts">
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
    key: ALL_PROJECTS_SLUG,
    label: 'All projects',
    to: `/projects/${ALL_PROJECTS_SLUG}/runs`,
  },
  ...(allProjects.value ?? []).map(item => ({
    key: item.slug,
    label: item.name,
    to: `/projects/${item.slug}/runs`,
  })),
])
// An unknown slug is never echoed: the URL is invalid, so the label says so.
const label = computed(() => isAll.value ? 'All projects' : project.value?.name ?? (notFound.value ? 'Not found' : 'Project'))
</script>

<template>
  <ShellSwitcher
    :label="label"
    description="Switch project"
    :items="items"
    :active-key="slug"
  />
</template>
