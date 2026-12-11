<script setup lang="ts">
import { CodeBlockLine, CodeBlockToken, useHighlightedCode } from '~/components/ui/code-block'

// Lines of code highlighted with Shiki for the transcript. Text in a language the highlighter
// does not know, or before it has loaded, shows as plain lines.
const props = defineProps<{
  code: string
  language?: string
  variant?: 'default' | 'added' | 'removed'
  lineClass?: string
}>()
const lines = useHighlightedCode(() => props.code, () => props.language ?? '')
</script>

<template>
  <div class="contents">
    <CodeBlockLine
      v-for="(tokens, index) in lines"
      :key="index"
      :variant="variant"
      :class="lineClass"
    >
      <CodeBlockToken
        v-for="(token, tokenIndex) in tokens"
        :key="tokenIndex"
        :token="token"
      />
    </CodeBlockLine>
  </div>
</template>
