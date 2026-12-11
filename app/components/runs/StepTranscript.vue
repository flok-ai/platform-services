<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import directoryIcon from '@iconify-icons/octicon/file-directory-24'
import fileIcon from '@iconify-icons/octicon/file-24'
import downloadIcon from '@iconify-icons/octicon/download-24'
import lightBulbIcon from '@iconify-icons/octicon/light-bulb-24'
import maximizeIcon from '@iconify-icons/octicon/maximize-24'
import minimizeIcon from '@iconify-icons/octicon/minimize-24'
import pencilIcon from '@iconify-icons/octicon/pencil-24'
import terminalIcon from '@iconify-icons/octicon/terminal-24'
import { formatDuration } from '~/utils/runs'
import { fileLanguage, groupTranscriptBlocks, transcriptMessages, type ToolBlock } from '~/utils/transcript'

// Line classes for highlighted code. Diff lines keep the card's side padding plus 1em, so the
// colored bar does not touch the text; the shell command sits beside its prompt with none.
const indentedLine = 'bg-transparent group-data-[size=sm]/code-block:pl-[calc(--spacing(2.5)+1em)]'
const flatLine = 'mx-0 px-0 group-data-[size=sm]/code-block:mx-0 group-data-[size=sm]/code-block:px-0'

// Tools without an entry here use the terminal icon.
const toolIcons: Record<string, typeof terminalIcon> = {
  write: pencilIcon,
  edit: pencilIcon,
  tree: directoryIcon,
}
const props = withDefaults(defineProps<{
  exported: unknown
  downloadName?: string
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
const messages = computed(() => transcriptMessages(props.exported))
const hasTools = computed(() => messages.value.some(message => message.blocks.some(block => block.kind === 'tool')))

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
</script>

<template>
  <div class="space-y-4">
    <div class="sticky top-0 z-10 -mx-4 flex items-center justify-end gap-2 bg-background px-4 py-2 sm:-mx-6 sm:px-6">
      <template v-if="hasTools">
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
            @click="setAll(false)"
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
        class="text-muted-foreground"
        @click="downloadJson"
      >
        <Icon
          :icon="downloadIcon"
          aria-hidden="true"
        />
        Download JSON
      </UiButton>
    </div>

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
            v-if="group.text !== undefined || group.durationSeconds !== undefined"
            class="flex items-start justify-between gap-4"
          >
            <p class="min-w-0 text-sm wrap-anywhere whitespace-pre-wrap">
              {{ group.text }}
            </p>
            <span
              v-if="group.durationSeconds !== undefined"
              class="shrink-0 text-xs leading-5 text-muted-foreground/70 tabular-nums"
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
              <UiTraceCollapsible
                v-else
                :open="isOpen(`${index}:${groupIndex}:${blockIndex}`, block)"
                @update:open="overrides[`${index}:${groupIndex}:${blockIndex}`] = $event"
              >
                <div class="flex items-center gap-2">
                  <UiTraceCollapsibleTrigger class="text-muted-foreground/70">
                    <UiTraceLine
                      class="text-xs text-muted-foreground/70"
                      :status="block.failed ? 'error' : undefined"
                    >
                      <UiTraceIcon class="opacity-50">
                        <Icon :icon="toolIcons[block.name] ?? terminalIcon" />
                      </UiTraceIcon>
                      <UiTraceTitle>
                        {{ block.title }}
                      </UiTraceTitle>
                    </UiTraceLine>
                  </UiTraceCollapsibleTrigger>
                  <span
                    v-if="block.durationSeconds"
                    class="text-xs text-muted-foreground/60 tabular-nums"
                  >{{ formatDuration(block.durationSeconds) }}</span>
                </div>
                <UiTraceCollapsibleContent class="space-y-3">
                  <UiCodeBlock
                    v-if="block.command !== undefined"
                    size="sm"
                    class="border-0 bg-slate-200/50 dark:bg-slate-900"
                  >
                    <UiCodeBlockContent
                      wrap
                      class="max-h-96"
                    >
                      <div class="flex gap-2">
                        <span
                          class="text-muted-foreground select-none"
                          aria-hidden="true"
                        >$</span>
                        <div class="min-w-0 flex-1">
                          <RunsCodeLines
                            :code="block.command"
                            language="bash"
                            :line-class="flatLine"
                          />
                        </div>
                      </div>
                      <span
                        v-if="block.output !== undefined"
                        class="mt-3"
                      >{{ block.output || 'No output' }}</span>
                      <span
                        v-else
                        class="mt-3 text-muted-foreground"
                      >No matching result in this export.</span>
                    </UiCodeBlockContent>
                  </UiCodeBlock>
                  <template v-else>
                    <div v-if="block.change">
                      <UiCodeBlock size="sm">
                        <UiCodeBlockHeader class="border-b pb-2.5">
                          <Icon
                            :icon="fileIcon"
                            class="shrink-0 text-muted-foreground"
                            aria-hidden="true"
                          />
                          <UiCodeBlockTitle
                            class="font-normal"
                            :title="block.change.path"
                          >
                            {{ block.change.path }}
                          </UiCodeBlockTitle>
                        </UiCodeBlockHeader>
                        <UiCodeBlockContent
                          wrap
                          class="max-h-96 bg-slate-100 dark:bg-slate-900/50"
                        >
                          <template v-if="block.change.removed !== undefined">
                            <RunsCodeLines
                              :code="block.change.removed"
                              :language="fileLanguage(block.change.path)"
                              variant="removed"
                              :line-class="`${indentedLine} shadow-[inset_4px_0_0_var(--color-red-300)]`"
                            />
                            <RunsCodeLines
                              :code="block.change.added"
                              :language="fileLanguage(block.change.path)"
                              variant="added"
                              :line-class="`${indentedLine} shadow-[inset_4px_0_0_var(--color-green-300)]`"
                            />
                          </template>
                          <RunsCodeLines
                            v-else
                            :code="block.change.added"
                            :language="fileLanguage(block.change.path)"
                            :line-class="indentedLine"
                          />
                        </UiCodeBlockContent>
                      </UiCodeBlock>
                    </div>
                    <div v-else-if="block.input">
                      <h3 class="mb-1 text-xs font-semibold">
                        Arguments
                      </h3>
                      <UiCodeBlock
                        size="sm"
                        class="border-0 bg-slate-200/50 dark:bg-slate-900"
                      >
                        <UiCodeBlockContent wrap>
                          {{ block.input }}
                        </UiCodeBlockContent>
                      </UiCodeBlock>
                    </div>
                    <div v-if="block.output !== undefined">
                      <h3 class="mb-1 text-xs font-semibold">
                        Output
                      </h3>
                      <UiCodeBlock
                        size="sm"
                        class="border-0 bg-slate-200/50 dark:bg-slate-900"
                      >
                        <UiCodeBlockContent
                          wrap
                          class="max-h-96"
                        >
                          {{ block.output || 'No output' }}
                        </UiCodeBlockContent>
                      </UiCodeBlock>
                    </div>
                    <p
                      v-else
                      class="text-xs"
                    >
                      No matching result in this export.
                    </p>
                  </template>
                </UiTraceCollapsibleContent>
              </UiTraceCollapsible>
            </template>
          </UiTrace>
        </div>
      </li>
    </ol>
  </div>
</template>
