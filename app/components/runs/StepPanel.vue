<script setup lang="ts">
import { X } from '@lucide/vue'
import { Icon } from '@iconify/vue/offline'
import maximizeIcon from '@iconify-icons/octicon/maximize-24'
import minimizeIcon from '@iconify-icons/octicon/minimize-24'
import type { RunDetail } from '#shared/utils/zod-schemas/run-read.schema'

// Side panel with one step's overview and transcript. It teleports into the platform layout's
// #side-panel target, beside the page, so opening it pushes the page content aside instead of covering it.
const props = defineProps<{
  runId: string
  projectSlug: string
  repositorySlug: string
  step: RunDetail['steps'][number]
  turnCap?: number
}>()
defineEmits<{ close: [] }>()

const tab = ref('overview')
// The transcript loads when its tab opens and is kept while the reader switches tabs.
const {
  transcript, status, retry,
} = useStepTranscript(
  () => props.runId,
  () => props.step.id,
  () => tab.value === 'transcript',
)
const view = useTemplateRef('view')

// A different step starts on its overview.
watch(() => props.step.id, () => {
  tab.value = 'overview'
})
</script>

<template>
  <Teleport
    to="#side-panel"
    defer
  >
    <aside
      class="sticky top-0 flex h-svh w-96 shrink-0 flex-col border-l bg-card xl:w-md"
      aria-label="Step details"
    >
      <div class="flex shrink-0 items-start justify-between gap-3 border-b px-6 py-4">
        <div class="min-w-0">
          <h2 class="text-base font-semibold capitalize">
            {{ step.role }} Step
          </h2>
          <p class="mt-0.5 font-mono text-xs wrap-anywhere text-muted-foreground/50">
            {{ step.id }}
          </p>
        </div>
        <UiButton
          variant="ghost"
          size="icon-sm"
          aria-label="Close step details"
          @click="$emit('close')"
        >
          <X class="size-4" />
        </UiButton>
      </div>
      <UiTabs
        v-model="tab"
        class="min-h-0 flex-1 gap-0"
      >
        <UiTabsList class="mx-6 mt-4 w-auto shrink-0 bg-slate-100 dark:bg-slate-800">
          <UiTabsTrigger
            value="overview"
            class="data-[state=active]:bg-white"
          >
            Overview
          </UiTabsTrigger>
          <UiTabsTrigger
            value="transcript"
            class="data-[state=active]:bg-white"
          >
            Transcript
          </UiTabsTrigger>
        </UiTabsList>
        <UiTabsContent
          value="overview"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <RunsStepDetails
            class="p-6"
            :run-id="runId"
            :project-slug="projectSlug"
            :repository-slug="repositorySlug"
            :step="step"
            :turn-cap="turnCap"
          />
        </UiTabsContent>
        <UiTabsContent
          value="transcript"
          class="min-h-0 flex-1 overflow-y-auto"
        >
          <div
            v-if="view?.hasTools"
            class="sticky top-0 z-10 flex items-center gap-1.5 border-b bg-card px-6 py-2"
            role="group"
            aria-label="Tool calls"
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
          <div class="p-6">
            <p
              v-if="status === 'loading'"
              role="status"
              class="text-sm"
            >
              Loading transcript…
            </p>
            <p
              v-else-if="status === 'unavailable'"
              role="status"
              class="text-sm"
            >
              Transcript unavailable for this step.
            </p>
            <div
              v-else-if="status === 'failed'"
              class="text-sm"
            >
              <p role="alert">
                Could not load the transcript.
              </p>
              <UiButton
                class="mt-2"
                variant="outline"
                size="sm"
                @click="retry"
              >
                Retry
              </UiButton>
            </div>
            <RunsStepTranscript
              v-else-if="transcript"
              ref="view"
              :key="step.id"
              :exported="transcript.data"
            />
          </div>
        </UiTabsContent>
      </UiTabs>
    </aside>
  </Teleport>
</template>
