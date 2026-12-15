<script setup lang="ts">
import issueIcon from '@iconify-icons/octicon/issue-opened-24'
import { Icon } from '@iconify/vue/offline'

// GitHub issue pill for run lists, with the full title available when its label is clipped.
defineProps<{
  repository: string
  issueNumber: number
  issueTitle?: string | null
}>()
</script>

<template>
  <UiTooltip>
    <UiTooltipTrigger as-child>
      <a
        :href="`https://github.com/${repository}/issues/${issueNumber}`"
        :aria-label="`GitHub issue ${issueNumber} in ${repository}${issueTitle ? ': ' + issueTitle : ''}`"
        class="inline-flex max-w-[20em] items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-sm hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring"
      >
        <Icon
          :icon="issueIcon"
          class="-mr-1 size-3.5 shrink-0"
          aria-hidden="true"
        />
        <span class="shrink-0">#{{ issueNumber }}</span>
        <span
          v-if="issueTitle"
          class="min-w-0 truncate"
        >{{ issueTitle }}</span>
      </a>
    </UiTooltipTrigger>
    <UiTooltipContent
      v-if="issueTitle"
      class="max-w-sm wrap-anywhere"
    >
      {{ issueTitle }}
    </UiTooltipContent>
  </UiTooltip>
</template>
