<script setup lang="ts">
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
const runsStore = useRunsStore()
const { projectSlug, repoSlug } = useRunScope()
const runId = computed(() => String(route.params.runId).toLowerCase())
const run = computed(() => runsStore.getRunById(runId.value))
const isLoading = computed(() => runsStore.isRunLoading(runId.value))
const error = computed(() => runsStore.getRunError(runId.value))
// A run is only shown at the project and repository it belongs to.
const notFound = computed(() => run.value !== undefined
  && (run.value.projectSlug !== projectSlug.value || run.value.repositorySlug !== repoSlug.value))

await callOnce(`runs:detail:${runId.value}`, () => runsStore.fetchRunById(runId.value), { mode: 'navigation' })
watch(runId, id => runsStore.fetchRunById(id))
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
