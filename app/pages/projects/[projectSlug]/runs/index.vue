<script setup lang="ts">
import { useProjectsStore } from '~/stores/projects.store'
import { useRunsStore } from '~/stores/runs.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Runs',
})
useHead({ title: 'Runs | Flok' })
useResponseHeader('Cache-Control').value = 'no-store'

const projectsStore = useProjectsStore()
const runsStore = useRunsStore()
const {
  slug, isAll, project, notFound,
} = useProjectScope()

const runs = computed(() => isAll.value
  ? runsStore.allRuns
  : project.value && runsStore.getRunsByProjectId(project.value.id))
const isLoading = computed(() => isAll.value
  ? runsStore.isLoading
  : project.value !== undefined && runsStore.isProjectRunsLoading(project.value.id))
const hasError = computed(() => isAll.value
  ? runsStore.hasError
  : project.value !== undefined && runsStore.getProjectRunsError(project.value.id) === 'failed')

function fetchRuns(force = false) {
  if (isAll.value) {
    return runsStore.fetchRuns(force)
  }
  return project.value && runsStore.fetchRunsByProjectId(project.value.id, force)
}

await callOnce('projects:list', projectsStore.fetchProjects, { mode: 'navigation' })
await callOnce(`runs:scope:${slug.value}`, fetchRuns, { mode: 'navigation' })
watch([slug, project], () => fetchRuns())
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      {{ notFound ? 'Not found' : project ? `${project.name} runs` : 'All runs' }}
    </h1>
    <p
      v-if="notFound"
      role="alert"
      class="text-sm text-destructive"
    >
      Project not found.
    </p>
    <RunsList
      v-else
      :runs="runs"
      :loading="isLoading"
      :has-error="hasError"
      subject="runs"
      :empty-text="isAll ? 'No runs recorded yet.' : 'No runs for this project.'"
      :hide-project="!isAll"
      :project-slug="slug"
      @retry="fetchRuns(true)"
    />
  </section>
</template>
