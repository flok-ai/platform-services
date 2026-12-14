<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import lightBulbIcon from '@iconify-icons/octicon/light-bulb-24'
import { formatDuration, workflowsVersionUrl } from '~/utils/runs'
import { groupTranscriptBlocks, toolCallKey, type ToolBlock, type TranscriptMessage } from '~/utils/transcript'

// The conversation of one step: the agent's messages, each as groups of text and the actions that followed.
// The parent owns which tool calls are open and tells this component through `isOpen` and `set-open`.
const props = defineProps<{
  messages: readonly TranscriptMessage[]
  isOpen: (key: string, block: ToolBlock) => boolean
  workflowsVersion?: string | null
}>()
defineEmits<{ 'set-open': [key: string, open: boolean] }>()

// The agent says nothing before its first action, so a blank opening group says the workflow started, with the
// workflows version when the run recorded one.
const turns = computed(() => props.messages.map((message, messageIndex) => ({
  message,
  groups: groupTranscriptBlocks(message.blocks).map((group, groupIndex) => ({
    ...group,
    starting: messageIndex === 0 && groupIndex === 0 && !group.text?.trim(),
  })),
})))
</script>

<template>
  <div class="space-y-4">
    <p v-if="!turns.length">
      No conversation messages in this export.
    </p>
    <ol
      v-else
      class="space-y-4"
    >
      <li
        v-for="({ message, groups }, index) in turns"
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
          v-for="(group, groupIndex) in groups"
          :key="groupIndex"
          :class="message.role === 'assistant' ? 'space-y-3 rounded-md border p-4' : 'space-y-3'"
        >
          <div
            v-if="group.text !== undefined || group.durationSeconds !== undefined || group.starting"
            class="flex items-start justify-between gap-4"
          >
            <p
              v-if="group.starting"
              class="text-sm leading-relaxed"
            >
              Starting workflow<template v-if="workflowsVersion">
                version
                <a
                  :href="workflowsVersionUrl(workflowsVersion)"
                  target="_blank"
                  rel="noopener noreferrer"
                  class="font-mono underline"
                >{{ workflowsVersion }}</a>
              </template>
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
                :open="isOpen(toolCallKey(index, groupIndex, blockIndex), block)"
                @update:open="$emit('set-open', toolCallKey(index, groupIndex, blockIndex), $event)"
              />
            </template>
          </UiTrace>
        </div>
      </li>
    </ol>
  </div>
</template>
