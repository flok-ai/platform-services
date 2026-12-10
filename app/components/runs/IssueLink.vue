<script setup lang="ts">
// GitHub issue pill, shared by the runs table and the run detail page.
defineProps<{
  repository: string
  issueNumber: number
}>()
</script>

<template>
  <a
    :href="`https://github.com/${repository}/issues/${issueNumber}`"
    :aria-label="`GitHub issue ${issueNumber} in ${repository}`"
    class="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
  >
    <span><span class="mr-0.5">#</span>{{ issueNumber }}</span>
  </a>
</template>
