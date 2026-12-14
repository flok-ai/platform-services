<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import downloadIcon from '@iconify-icons/octicon/download-24'
import maximizeIcon from '@iconify-icons/octicon/maximize-24'
import minimizeIcon from '@iconify-icons/octicon/minimize-24'
import { transcriptMessages } from '~/utils/transcript'

// The step panel's Transcript tab: the loading, unavailable and failed states, and once loaded the toolbar
// above the conversation. The panel loads the export so it survives a switch of tab.
const props = defineProps<{
  stepId: string
  status: 'loading' | 'ready' | 'unavailable' | 'failed'
  transcript?: { data: unknown }
  workflowsVersion?: string | null
}>()
defineEmits<{ retry: [] }>()

const messages = computed(() => transcriptMessages(props.transcript?.data))
const {
  hasToolCalls, isOpen, setOpen, setAll, allOpen, allClosed,
} = useToolCallState(messages)

// Save the export as a file instead of opening it in the browser. The object URL is released
// as soon as the browser has started the download.
function downloadJson() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(props.transcript?.data, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `transcript-${props.stepId}.json`
  link.click()
  URL.revokeObjectURL(url)
}
</script>

<template>
  <div>
    <div
      v-if="transcript && status === 'ready'"
      class="sticky top-0 z-10 flex items-center gap-1.5 border-b bg-card px-6 py-2"
    >
      <div
        v-if="hasToolCalls"
        role="group"
        aria-label="Tool calls"
        class="flex items-center gap-1.5"
      >
        <span class="mr-0.5 text-xs text-muted-foreground">Tool calls</span>
        <UiButton
          variant="outline"
          size="xs"
          class="text-muted-foreground"
          :disabled="allOpen"
          @click="setAll(true)"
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
          :disabled="allClosed"
          @click="setAll(false)"
        >
          <Icon
            :icon="minimizeIcon"
            aria-hidden="true"
          />
          Collapse all
        </UiButton>
      </div>
      <UiButton
        variant="outline"
        size="icon-xs"
        class="ml-auto bg-slate-200 text-slate-800 hover:bg-slate-300 dark:bg-slate-700 dark:text-slate-100 dark:hover:bg-slate-600"
        aria-label="Download JSON"
        title="Download JSON"
        @click="downloadJson"
      >
        <Icon
          :icon="downloadIcon"
          aria-hidden="true"
        />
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
          @click="$emit('retry')"
        >
          Retry
        </UiButton>
      </div>
      <RunsStepTranscript
        v-else-if="transcript"
        :messages="messages"
        :is-open="isOpen"
        :workflows-version="workflowsVersion"
        @set-open="setOpen"
      />
    </div>
  </div>
</template>
