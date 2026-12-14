<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import lightBulbIcon from '@iconify-icons/octicon/light-bulb-24'
import { formatDuration, workflowsVersionUrl } from '~/utils/runs'
import { groupTranscriptBlocks, transcriptMessages, type ToolBlock } from '~/utils/transcript'

const props = withDefaults(defineProps<{
  exported: unknown
  downloadName?: string
  workflowsVersion?: string | null
}>(), { downloadName: 'transcript.json' })

// A tool call starts open when its output is short. Expand all and Collapse all override that for every
// call, and a call the reader toggles afterwards keeps the reader's choice.
const overrides = ref<Record<string, boolean>>({})
const forced = ref<boolean | null>(null)
function isOpen(key: string, block: ToolBlock) {
  return overrides.value[key] ?? forced.value ?? ((block.output?.length ?? 0) <= 1000 && (block.output?.split('\n', 13).length ?? 0) <= 12)
}
function setAll(open: boolean) {
  forced.value = open
  overrides.value = {}
}
// The agent says nothing before its first action, so the blank opening shows which workflows version started.
function startsWorkflow(messageIndex: number, groupIndex: number, text?: string) {
  return messageIndex === 0 && groupIndex === 0 && !!props.workflowsVersion && !text?.trim()
}
const messages = computed(() => transcriptMessages(props.exported))
const hasTools = computed(() => messages.value.some(message => message.blocks.some(block => block.kind === 'tool')))

// Every tool call as the template keys it, to tell whether they are all open or all closed.
const toolCalls = computed(() => messages.value.flatMap((message, index) =>
  groupTranscriptBlocks(message.blocks).flatMap((group, groupIndex) =>
    group.actions.flatMap((block, blockIndex) =>
      block.kind === 'tool'
        ? [
          {
            key: `${index}:${groupIndex}:${blockIndex}`,
            block,
          },
        ]
        : []))))
const allOpen = computed(() => toolCalls.value.every(({ key, block }) => isOpen(key, block)))
const allClosed = computed(() => toolCalls.value.every(({ key, block }) => !isOpen(key, block)))

// Save the export as a file instead of opening it in the browser. The object URL is released
// as soon as the browser has started the download.
function downloadJson() {
  const url = URL.createObjectURL(new Blob([JSON.stringify(props.exported, null, 2)], { type: 'application/json' }))
  const link = document.createElement('a')
  link.href = url
  link.download = props.downloadName
  link.click()
  URL.revokeObjectURL(url)
}
// The page header owns the buttons that drive these.
defineExpose({
  hasTools,
  allOpen,
  allClosed,
  setAll,
  downloadJson,
})
</script>

<template>
  <div class="space-y-4">
    <p v-if="!messages.length">
      No conversation messages in this export.
    </p>
    <ol
      v-else
      class="space-y-4"
    >
      <li
        v-for="(message, index) in messages"
        :key="index"
        :class="message.role === 'assistant' ? 'min-w-0 space-y-4' : 'min-w-0 space-y-4 rounded-md border p-4'"
      >
        <h2
          v-if="message.role !== 'assistant'"
          class="text-sm font-semibold capitalize"
        >
          {{ message.role }}
        </h2>
        <div
          v-for="(group, groupIndex) in groupTranscriptBlocks(message.blocks)"
          :key="groupIndex"
          :class="message.role === 'assistant' ? 'space-y-3 rounded-md border p-4' : 'space-y-3'"
        >
          <div
            v-if="group.text !== undefined || group.durationSeconds !== undefined || startsWorkflow(index, groupIndex, group.text)"
            class="flex items-start justify-between gap-4"
          >
            <p
              v-if="startsWorkflow(index, groupIndex, group.text)"
              class="text-sm leading-relaxed"
            >
              Starting workflow version
              <a
                :href="workflowsVersionUrl(workflowsVersion!)"
                target="_blank"
                rel="noopener noreferrer"
                class="font-mono underline"
              >{{ workflowsVersion }}</a>
            </p>
            <RunsMarkdown
              v-else-if="group.text !== undefined"
              :source="group.text"
            />
            <span
              v-if="group.durationSeconds !== undefined"
              class="ml-auto shrink-0 text-xs leading-5 text-muted-foreground/70 tabular-nums"
              title="Time from this message to the last tool result"
            >{{ formatDuration(group.durationSeconds) }}</span>
          </div>
          <UiTrace
            v-if="group.actions.length"
            class="gap-3"
          >
            <template
              v-for="(block, blockIndex) in group.actions"
              :key="blockIndex"
            >
              <UiTraceLine
                v-if="block.kind === 'thinking'"
                class="text-xs text-muted-foreground/70"
              >
                <UiTraceIcon class="opacity-50">
                  <Icon :icon="lightBulbIcon" />
                </UiTraceIcon>
                <UiTraceTitle>Thinking…</UiTraceTitle>
              </UiTraceLine>
              <RunsToolCall
                v-else
                :block="block"
                :open="isOpen(`${index}:${groupIndex}:${blockIndex}`, block)"
                @update:open="overrides[`${index}:${groupIndex}:${blockIndex}`] = $event"
              />
            </template>
          </UiTrace>
        </div>
      </li>
    </ol>
  </div>
</template>
