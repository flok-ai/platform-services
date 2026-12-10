<script setup lang="ts">
import { GitPullRequestArrow } from '@lucide/vue'

// GitHub pull request pill, shared by the runs table and the run detail page.
const props = defineProps<{ prUrl: string }>()
const number = computed(() => props.prUrl.split('/').at(-1))
</script>

<template>
  <a
    :href="prUrl"
    :aria-label="`GitHub pull request ${number}`"
    class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
  >
    <GitPullRequestArrow
      class="size-3.5"
      aria-hidden="true"
    />
    {{ number }}
  </a>
</template>
