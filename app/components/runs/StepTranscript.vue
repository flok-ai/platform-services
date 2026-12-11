<script setup lang="ts">
import { TerminalIcon } from '@lucide/vue'
import { DialogTrigger } from 'reka-ui'
import { groupTranscriptBlocks, transcriptMessages } from '~/utils/transcript'
import type { highlightJson } from '~/utils/transcript/highlight-json.utils'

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
        class="min-w-0 space-y-4 rounded-md border p-4"
      >
        <h2 class="text-sm font-semibold capitalize">
          {{ message.role }}
        </h2>
        <template
          v-for="(group, groupIndex) in groupTranscriptBlocks(message.blocks)"
          :key="groupIndex"
        >
          <p
            v-if="group.kind === 'text'"
            class="text-sm wrap-anywhere whitespace-pre-wrap"
          >
            {{ group.text }}
          </p>
          <UiTrace
            v-else
            class="gap-1.5"
          >
            <UiTraceCollapsible
              v-for="(block, blockIndex) in group.blocks"
              :key="blockIndex"
              :default-open="(block.output?.length ?? 0) <= 1000 && (block.output?.split('\n', 13).length ?? 0) <= 12"
            >
              <UiTraceCollapsibleTrigger>
                <UiTraceLine :status="block.failed ? 'error' : undefined">
                  <UiTraceIcon>
                    <TerminalIcon />
                  </UiTraceIcon>
                  <UiTraceTitle class="shrink-0">
                    {{ block.title }}
                  </UiTraceTitle>
                  <UiTraceDescription
                    v-if="block.detail"
                    class="min-w-0 shrink truncate font-mono text-xs"
                  >
                    {{ block.detail }}
                  </UiTraceDescription>
                </UiTraceLine>
              </UiTraceCollapsibleTrigger>
              <UiTraceCollapsibleContent class="space-y-3">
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
              </UiTraceCollapsibleContent>
            </UiTraceCollapsible>
          </UiTrace>
        </template>
      </li>
    </ol>
  </div>
</template>
