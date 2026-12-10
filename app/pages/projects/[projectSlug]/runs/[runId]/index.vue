<script setup lang="ts">
import { useProjectsStore } from '~/stores/projects.store'
import { useRunsStore } from '~/stores/runs.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Run',
})
useHead({ title: 'Run | Flok' })
if (import.meta.server) {
  useResponseHeader('Cache-Control').value = 'no-store'
}

const route = useRoute()
const projectsStore = useProjectsStore()
const runsStore = useRunsStore()
const {
  slug, project, notFound,
} = useProjectScope()
const runId = computed(() => String(route.params.runId).toLowerCase())
const run = computed(() => runsStore.getRunById(runId.value))
const isLoading = computed(() => runsStore.isRunLoading(runId.value))
const error = computed(() => runsStore.getRunError(runId.value))
const redirectToCanonical = useCanonicalProjectUrl(run)

await callOnce('projects:list', projectsStore.fetchProjects, { mode: 'navigation' })
await callOnce(`runs:detail:${runId.value}`, () => runsStore.fetchRunById(runId.value), { mode: 'navigation' })
await redirectToCanonical()
watch(runId, id => runsStore.fetchRunById(id))
watch([run, project], redirectToCanonical)
</script>

<template>
  <section class="min-w-0 space-y-5 px-4 pb-6 sm:px-6">
    <h1
      v-if="notFound"
      class="text-xl font-semibold"
    >
      Not found
    </h1>
    <template v-else>
      <RunsDetail
        v-if="run"
        :run="run"
        :project-slug="slug"
      />
      <h1
        v-else
        class="text-xl font-semibold"
      >
        Run details
      </h1>

      <p
        v-if="isLoading"
        role="status"
        class="text-sm text-muted-foreground"
      >
        Loading run…
      </p>
      <p
        v-else-if="error === 'not-found'"
        role="status"
        class="text-sm text-muted-foreground"
      >
        Run not found.
      </p>
      <div
        v-else-if="error === 'failed'"
        class="flex items-center gap-3"
      >
        <p
          role="alert"
          class="text-sm text-destructive"
        >
          Couldn’t load the run.
        </p>
        <UiButton
          variant="outline"
          size="sm"
          @click="runsStore.fetchRunById(runId, true)"
        >
          Retry
        </UiButton>
      </div>
    </template>
  </section>
</template>
