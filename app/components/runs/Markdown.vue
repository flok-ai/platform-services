<script setup lang="ts">
import { renderMarkdown } from '~/utils/transcript'

// The agent's message as markdown. The renderer escapes raw HTML and unsafe links, so the result is
// safe to insert as markup.
const props = defineProps<{ source: string }>()
const html = computed(() => renderMarkdown(props.source))
</script>

<template>
  <div
    class="min-w-0 text-sm leading-relaxed wrap-anywhere [&_a]:underline [&_blockquote]:border-l-2 [&_blockquote]:pl-3 [&_blockquote]:text-muted-foreground [&_code]:rounded-sm [&_code]:bg-slate-200/60 [&_code]:px-1 [&_code]:font-mono [&_code]:text-[0.9em] dark:[&_code]:bg-slate-700/60 [&_h1]:text-base [&_h1]:font-semibold [&_h2]:text-base [&_h2]:font-semibold [&_h3]:font-semibold [&_h4]:font-semibold [&_hr]:my-3 [&_ol]:list-decimal [&_ol]:pl-5 [&_p+_ol]:mt-2 [&_p+_p]:mt-2 [&_p+_ul]:mt-2 [&_pre]:my-2 [&_pre]:overflow-x-auto [&_pre]:rounded-md [&_pre]:bg-slate-200/50 [&_pre]:p-3 dark:[&_pre]:bg-slate-900 [&_pre_code]:bg-transparent [&_pre_code]:p-0 [&_table]:text-xs [&_td]:border [&_td]:px-2 [&_td]:py-1 [&_th]:border [&_th]:px-2 [&_th]:py-1 [&_th]:text-left [&_ul]:list-disc [&_ul]:pl-5 [&>*+h1]:mt-4 [&>*+h2]:mt-4 [&>*+h3]:mt-3 [&_li]:mt-1"
    v-html="html"
  />
</template>
