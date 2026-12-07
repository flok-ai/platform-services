<script setup lang="ts">
import { ChevronRight } from '@lucide/vue'
import { CollapsibleContent, CollapsibleRoot, CollapsibleTrigger, DialogTrigger } from 'reka-ui'
import { transcriptMessages } from '~/utils/transcript/messages.utils'
import { toJsonTokens } from '~/utils/transcript/to-json-tokens.utils'

const props = defineProps<{ exported: unknown }>()
const showJson = ref(false)
const messages = computed(() => transcriptMessages(props.exported))
const tokens = computed(() => showJson.value ? toJsonTokens(props.exported) : [])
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
        ><code><span
          v-for="(token, index) in tokens"
          :key="index"
          :class="{
            'text-blue-700 dark:text-blue-300': token.kind === 'key',
            'text-emerald-700 dark:text-emerald-300': token.kind === 'string',
            'text-violet-700 dark:text-violet-300': token.kind === 'number' || token.kind === 'literal',
          }"
        >{{ token.text }}</span></code></pre>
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
        class="min-w-0 space-y-3 rounded-md border p-4"
      >
        <h2 class="text-sm font-semibold capitalize">
          {{ message.role }}
        </h2>
        <template
          v-for="(block, blockIndex) in message.blocks"
          :key="blockIndex"
        >
          <p
            v-if="block.kind === 'text'"
            class="text-sm wrap-anywhere whitespace-pre-wrap"
          >
            {{ block.text }}
          </p>
          <CollapsibleRoot
            v-else
            :default-open="(block.output?.length ?? 0) <= 1000 && (block.output?.split('\n', 13).length ?? 0) <= 12"
            class="rounded-md border bg-muted/40"
          >
            <CollapsibleTrigger
              class="group flex w-full items-center gap-2 rounded-md p-3 text-left text-sm focus-visible:outline-2"
            >
              <ChevronRight class="size-4 shrink-0 group-data-[state=open]:rotate-90" />
              <span class="font-mono wrap-anywhere">{{ block.name }}</span>
              <span class="ml-auto shrink-0 text-xs text-muted-foreground">
                {{ block.failed ? 'Failed' : block.output === undefined ? 'No result' : 'Result' }}
              </span>
            </CollapsibleTrigger>
            <CollapsibleContent class="space-y-3 border-t p-3 text-xs">
              <div v-if="block.input">
                <h3 class="mb-1 font-semibold">
                  Arguments
                </h3>
                <pre class="wrap-anywhere whitespace-pre-wrap">{{ block.input }}</pre>
              </div>
              <div v-if="block.output !== undefined">
                <h3 class="mb-1 font-semibold">
                  Output
                </h3>
                <pre class="max-h-96 overflow-auto wrap-anywhere whitespace-pre-wrap">{{ block.output || 'No output' }}</pre>
              </div>
              <p v-else>
                No matching result in this export.
              </p>
            </CollapsibleContent>
          </CollapsibleRoot>
        </template>
      </li>
    </ol>
  </div>
</template>
