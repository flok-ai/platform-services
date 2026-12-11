<script setup lang="ts">
import { useRunsStore } from '~/stores/runs.store'
import { formatCostUsd, formatDuration } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Transcript',
})
useHead({ title: 'Step transcript | Flok' })

const route = useRoute()
const runsStore = useRunsStore()
const apiFetch = useApiFetch()
const { projectSlug, repoSlug } = useRunScope()
const runId = computed(() => String(route.params.runId))
const run = computed(() => runsStore.getRunById(runId.value.toLowerCase()))
// A transcript is only shown at the project and repository its run belongs to.
const notFound = computed(() => run.value !== undefined
  && (run.value.projectSlug !== projectSlug.value || run.value.repositorySlug !== repoSlug.value))
const stepId = computed(() => String(route.params.stepId))
// Known once the run has loaded; the header falls back to a generic title until then.
const step = computed(() => run.value?.steps.find(candidate => candidate.id === stepId.value))
const transcript = shallowRef<{ data: unknown }>()
const status = ref<'loading' | 'ready' | 'unavailable' | 'failed'>('loading')
const attempt = ref(0)

if (import.meta.client) {
  watch(runId, id => runsStore.fetchRunById(id.toLowerCase()), { immediate: true })

  watch([
    runId,
    stepId,
    attempt,
  ], async ([run, step], _, onCleanup) => {
    const request = new AbortController()
    onCleanup(() => request.abort())
    transcript.value = undefined
    status.value = 'loading'

    try {
      const data = await apiFetch<unknown>(
        `/api/runs/${encodeURIComponent(run)}/steps/${encodeURIComponent(step)}/transcript`,
        {
          signal: request.signal,
          retry: 0,
        },
      )
      if (!request.signal.aborted) {
        transcript.value = { data }
        status.value = 'ready'
      }
    } catch (error) {
      if (!request.signal.aborted) {
        status.value = error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 404
          ? 'unavailable'
          : 'failed'
      }
    }
  }, { immediate: true })
}
</script>

<template>
  <section class="space-y-4 px-4 pb-6 sm:px-6">
    <h1
      v-if="notFound"
      class="text-xl font-semibold"
    >
      Not found
    </h1>
    <template v-else>
      <div>
        <h1 class="text-3xl font-semibold">
          <span class="capitalize">{{ step?.role }}</span> step transcript
        </h1>
        <p class="mt-1 text-xs break-all text-muted-foreground/60">
          ID <span class="font-mono">{{ stepId }}</span>
        </p>
      </div>
      <dl
        v-if="step"
        class="flex flex-wrap gap-x-16 gap-y-4 py-1 text-sm"
      >
        <RunsField label="Status">
          <RunsStatusDot
            :status="step.status"
            class="font-semibold"
          />
        </RunsField>
        <RunsField label="Started">
          {{ step.startedAt === null ? '-' : formatDateTime(step.startedAt) }}
        </RunsField>
        <RunsField label="Duration">
          <span class="font-semibold tabular-nums">{{ step.durationSeconds === null ? '-' : formatDuration(step.durationSeconds) }}</span>
        </RunsField>
        <RunsField label="Total cost">
          <span class="font-semibold tabular-nums">{{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}</span>
        </RunsField>
        <RunsField label="Model">
          <span class="wrap-anywhere">{{ step.model ?? '-' }}</span>
        </RunsField>
      </dl>
      <p
        v-if="status === 'loading'"
        role="status"
      >
        Loading transcript…
      </p>
      <p
        v-else-if="status === 'unavailable'"
        role="status"
      >
        Transcript unavailable for this step.
      </p>
      <div v-else-if="status === 'failed'">
        <p role="alert">
          Could not load the transcript.
        </p>
        <UiButton
          class="mt-2"
          variant="outline"
          @click="attempt++"
        >
          Retry
        </UiButton>
      </div>
      <RunsStepTranscript
        v-else-if="transcript"
        :exported="transcript.data"
        :download-name="`transcript-${stepId}.json`"
      />
    </template>
  </section>
</template>
