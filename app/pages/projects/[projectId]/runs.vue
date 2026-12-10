<script setup lang="ts">
import { useProjectsStore } from '~/stores/projects.store'
import { useRunsStore } from '~/stores/runs.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Runs',
})
useHead({ title: 'Project runs | Flok' })
useResponseHeader('Cache-Control').value = 'no-store'

const route = useRoute()
const projectsStore = useProjectsStore()
const runsStore = useRunsStore()
const projectId = computed(() => String(route.params.projectId).toLowerCase())
const project = computed(() => projectsStore.getProjectById(projectId.value))
const list = computed(() => runsStore.getProjectRuns(projectId.value))
const notFound = computed(() => list.value?.error === 'not-found')

await callOnce('projects:list', projectsStore.fetchProjects, { mode: 'navigation' })
await callOnce(`runs:project:${projectId.value}`, () => runsStore.loadProjectRuns(projectId.value), { mode: 'navigation' })
watch(projectId, id => runsStore.loadProjectRuns(id))
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      {{ project?.name ?? 'Project' }} runs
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
      :runs="list?.runs"
      :loading="list?.loading ?? true"
      :failed="list?.error === 'failed'"
      subject="runs"
      empty-text="No runs for this project."
      hide-project
      @retry="runsStore.loadProjectRuns(projectId, true)"
    />
  </section>
</template>
