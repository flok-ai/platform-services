<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import directoryIcon from '@iconify-icons/octicon/file-directory-24'
import fileIcon from '@iconify-icons/octicon/file-24'
import pencilIcon from '@iconify-icons/octicon/pencil-24'
import terminalIcon from '@iconify-icons/octicon/terminal-24'
import { formatDuration } from '~/utils/runs'
import { fileLanguage, type ToolBlock } from '~/utils/transcript'

// One tool call as a collapsible trace line: shell commands, file changes, or the raw arguments and
// output of any other tool. The parent decides whether it is open.
defineProps<{
  block: ToolBlock
  open: boolean
}>()
const emit = defineEmits<{ 'update:open': [open: boolean] }>()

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
</script>

<template>
  <UiTraceCollapsible
    :open="open"
    @update:open="emit('update:open', $event)"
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
