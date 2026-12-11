<script setup lang="ts">
import { useRunsStore } from '~/stores/runs.store'
import { formatCostUsd, formatDuration } from '~/utils/runs'
import { formatDateTime } from '~/utils/format-date-time.utils'
import { formatRelativeTime } from '~/utils/format-relative-time.utils'
import { Icon } from '@iconify/vue/offline'
import downloadIcon from '@iconify-icons/octicon/download-24'
import maximizeIcon from '@iconify-icons/octicon/maximize-24'
import minimizeIcon from '@iconify-icons/octicon/minimize-24'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Transcript',
  // Keep the breadcrumb and this page's header in view while a long transcript scrolls.
  stickyHeader: true,
})
const route = useRoute()
const now = useStableNow('step-transcript:now')
// The transcript view, once it has loaded; the header buttons drive it.
const view = useTemplateRef('view')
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
// The tab title names the step's role once the run has loaded, like the page heading.
useHead({
  title: () => step.value
    ? `${step.value.role.charAt(0).toUpperCase()}${step.value.role.slice(1)} step transcript | Flok`
    : 'Step transcript | Flok',
})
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
  <section class="space-y-4 px-4 pt-4 pb-6 sm:px-6">
    <h1
      v-if="notFound"
      class="text-xl font-semibold"
    >
      Not found
    </h1>
    <template v-else>
      <ClientOnly>
        <Teleport
          defer
          to="#page-header"
        >
          <div class="px-4 pt-1 pb-3 sm:px-6">
            <h1 class="text-3xl font-semibold">
              <span class="capitalize">{{ step?.role }}</span> step transcript
            </h1>
            <p class="mt-1 text-xs break-all text-muted-foreground/60">
              ID <span class="font-mono">{{ stepId }}</span>
            </p>
            <div class="mt-3 flex flex-wrap items-end justify-between gap-x-8 gap-y-3">
              <dl
                v-if="step"
                class="flex flex-wrap gap-x-12 gap-y-3 text-sm"
              >
                <RunsField label="Status">
                  <RunsStatusDot
                    :status="step.status"
                  />
                </RunsField>
                <RunsField label="Ran">
                  <time
                    v-if="step.startedAt !== null"
                    :datetime="step.startedAt"
                    :title="formatDateTime(step.startedAt)"
                  >{{ formatRelativeTime(step.startedAt, now) }}</time>
                  <template v-else>
                    -
                  </template>
                  <template v-if="step.durationSeconds !== null">
                    ·
                    <span class="tabular-nums">{{ formatDuration(step.durationSeconds) }}</span>
                  </template>
                </RunsField>
                <RunsField label="Total cost">
                  <span class="tabular-nums">{{ step.costUsd === null ? '-' : formatCostUsd(step.costUsd) }}</span>
                </RunsField>
                <RunsField label="Model">
                  <span class="wrap-anywhere">{{ step.model ?? '-' }}</span>
                </RunsField>
              </dl>
              <div
                v-if="view"
                class="ml-auto flex items-center gap-2"
              >
                <template v-if="view.hasTools">
                  <div
                    role="group"
                    aria-label="Tool calls"
                    class="flex items-center gap-1.5"
                  >
                    <span class="mr-0.5 text-xs text-muted-foreground">Tool calls</span>
                    <UiButton
                      variant="outline"
                      size="xs"
                      class="text-muted-foreground"
                      :disabled="view.allOpen"
                      @click="view.setAll(true)"
                    >
                      <Icon
                        :icon="maximizeIcon"
                        aria-hidden="true"
                      />
                      Expand all
                    </UiButton>
                    <UiButton
                      variant="outline"
                      size="xs"
                      class="text-muted-foreground"
                      :disabled="view.allClosed"
                      @click="view.setAll(false)"
                    >
                      <Icon
                        :icon="minimizeIcon"
                        aria-hidden="true"
                      />
                      Collapse all
                    </UiButton>
                  </div>
                  <UiSeparator
                    orientation="vertical"
                    class="data-[orientation=vertical]:h-4"
                  />
                </template>
                <UiButton
                  variant="outline"
                  size="xs"
                  class="bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
                  aria-label="Download JSON"
                  @click="view.downloadJson"
                >
                  <Icon
                    :icon="downloadIcon"
                    aria-hidden="true"
                  />
                  JSON
                </UiButton>
              </div>
            </div>
          </div>
        </Teleport>
      </ClientOnly>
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
        ref="view"
        :exported="transcript.data"
        :download-name="`transcript-${stepId}.json`"
      />
    </template>
  </section>
</template>
