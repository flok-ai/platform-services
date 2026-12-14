<script setup lang="ts">
import { useRunsStore } from '~/stores/runs.store'
import { parseStepRoute, stepRoutePath, type StepPanelTab } from '~/utils/runs'

// One page answers the run URL and the URLs of a step's panel, `/steps/{stepId}` and
// `/steps/{stepId}/transcript`, so moving between them keeps the page, and its scroll position, in place.
definePageMeta({
  layout: 'platform',
  breadcrumb: 'Run',
  validate: route => parseStepRoute(route.params.panel) !== undefined,
  key: route => `run:${String(route.params.projectSlug)}/${String(route.params.repoSlug)}/${String(route.params.runId)}`,
  scrollToTop: false,
})
if (import.meta.server) {
  useResponseHeader('Cache-Control').value = 'no-store'
}

const route = useRoute()
const runsStore = useRunsStore()
const { projectSlug, repoSlug } = useRunScope()
const runId = computed(() => String(route.params.runId).toLowerCase())
const run = computed(() => runsStore.getRunById(runId.value))
const runPath = computed(() => `/${projectSlug.value}/${repoSlug.value}/runs/${encodeURIComponent(String(route.params.runId))}`)
// Which step's panel is open, and on which tab, comes from the URL.
const stepRoute = computed(() => parseStepRoute(route.params.panel) ?? { tab: 'overview' as const })
const selectedStep = computed(() => run.value?.steps.find(step => step.id === stepRoute.value.stepId))
function openStep(stepId: string, tab: StepPanelTab) {
  return navigateTo(stepRoutePath(runPath.value, stepId, tab))
}
const roleTitle = computed(() => selectedStep.value
  ? `${selectedStep.value.role.charAt(0).toUpperCase()}${selectedStep.value.role.slice(1)} step`
  : undefined)
useHead({
  title: () => roleTitle.value
    ? `${roleTitle.value}${stepRoute.value.tab === 'transcript' ? ' transcript' : ''} | Flok`
    : 'Run | Flok',
})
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
        :selected-step-id="stepRoute.stepId"
        :tab="stepRoute.tab"
        @select="openStep($event, stepRoute.tab)"
        @update:tab="selectedStep && openStep(selectedStep.id, $event)"
        @close="navigateTo(runPath)"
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
