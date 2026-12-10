<script setup lang="ts">
import { useProjectsStore } from '~/stores/projects.store'

// Self-fetching: renders once in the breadcrumb and owns its read of the project list,
// which nests each project's repositories. The store shares the request with other readers.
const projectsStore = useProjectsStore()
await callOnce('projects:list:switcher', projectsStore.fetchProjects, { mode: 'navigation' })

const {
  projectSlug, repoSlug, project, repository, notFound,
} = useRunScope()
const items = computed(() => [
  {
    key: 'all',
    label: 'All repos',
    to: `/${projectSlug.value}/runs`,
  },
  ...(project.value?.repositories ?? []).map(item => ({
    key: item.slug,
    label: item.fullName,
    to: `/${projectSlug.value}/${item.slug}/runs`,
  })),
])
// An unknown slug is never echoed: the URL is invalid, so the label says so.
const label = computed(() => {
  if (!repoSlug.value) {
    return 'All repos'
  }
  return repository.value?.fullName ?? (notFound.value ? 'Not found' : 'Repository')
})
</script>

<template>
  <ShellSwitcher
    v-if="project"
    :label="label"
    description="Switch repository"
    :items="items"
    :active-key="repoSlug ?? 'all'"
  />
</template>
