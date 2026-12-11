<script setup lang="ts">
import { Icon } from '@iconify/vue/offline'
import directoryIcon from '@iconify-icons/octicon/file-directory-24'
import pencilIcon from '@iconify-icons/octicon/pencil-24'
import terminalIcon from '@iconify-icons/octicon/terminal-24'
import { DialogTrigger } from 'reka-ui'
import { groupTranscriptBlocks, transcriptMessages } from '~/utils/transcript'
import type { highlightJson } from '~/utils/transcript/highlight-json.utils'

// Tools without an entry here use the terminal icon.
const toolIcons: Record<string, typeof terminalIcon> = {
  write: pencilIcon,
  edit: pencilIcon,
  tree: directoryIcon,
}
const props = defineProps<{ exported: unknown }>()
const showJson = ref(false)
const messages = computed(() => transcriptMessages(props.exported))
const json = computed(() => showJson.value ? JSON.stringify(props.exported, null, 2) ?? '' : '')
const highlightedLines = shallowRef<Awaited<ReturnType<typeof highlightJson>>>()

watch(json, async (source, _, onCleanup) => {
  highlightedLines.value = undefined
  if (!source) {
    return
  }

  let active = true
  onCleanup(() => {
    active = false
  })

  try {
    const { highlightJson } = await import('~/utils/transcript/highlight-json.utils')
    if (active) {
      const lines = await highlightJson(source)
      if (active) {
        highlightedLines.value = lines
      }
    }
  } catch {
    // The pretty-printed source remains available if highlighting fails.
  }
})
</script>

<template>
  <div class="space-y-4">
    <UiSheet v-model:open="showJson">
      <DialogTrigger as-child>
        <UiButton variant="outline">
          Raw JSON
        </UiButton>
      </DialogTrigger>
      <UiSheetContent class="w-full sm:max-w-5xl">
        <UiSheetHeader>
          <UiSheetTitle>Raw JSON</UiSheetTitle>
          <UiSheetDescription>Complete Goose session export</UiSheetDescription>
        </UiSheetHeader>
        <pre
          tabindex="0"
          aria-label="Transcript JSON"
          class="mx-4 mb-4 min-h-0 overflow-auto rounded-md border bg-muted/50 p-4 text-xs leading-relaxed"
        ><code><template
          v-if="highlightedLines"
        ><template
          v-for="(line, lineIndex) in highlightedLines"
          :key="lineIndex"
        >{{ lineIndex ? '\n' : '' }}<span
          v-for="(token, tokenIndex) in line"
          :key="tokenIndex"
          :style="token.htmlStyle"
        >{{ token.content }}</span></template></template><template v-else>{{ json }}</template></code></pre>
      </UiSheetContent>
    </UiSheet>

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
          <p
            v-if="group.text !== undefined"
            class="text-sm wrap-anywhere whitespace-pre-wrap"
          >
            {{ group.text }}
          </p>
          <UiTrace
            v-if="group.tools.length"
            class="gap-3"
          >
            <UiTraceCollapsible
              v-for="(block, blockIndex) in group.tools"
              :key="blockIndex"
              :default-open="(block.output?.length ?? 0) <= 1000 && (block.output?.split('\n', 13).length ?? 0) <= 12"
            >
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
                    <span class="font-medium">$ {{ block.command }}</span>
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
                  <div v-if="block.input">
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
          </UiTrace>
        </div>
      </li>
    </ol>
  </div>
</template>
