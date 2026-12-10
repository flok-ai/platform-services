<script setup lang="ts">
import { RUN_STATUSES } from '#shared/enums/run-status'
import type { RunStatus } from '#shared/utils/zod-schemas/run.schema'

// Colored dot and status word, in the surrounding text color. Pass `to` to make the word an underlined link.
defineProps<{
  status: RunStatus | null
  to?: string
  linkLabel?: string
  // Show only the dot; the status word stays available to screen readers.
  hideLabel?: boolean
}>()

const dotColors = {
  [RUN_STATUSES.SUCCEEDED]: 'bg-green-500',
  [RUN_STATUSES.FAILED]: 'bg-red-500',
  [RUN_STATUSES.ERROR]: 'bg-red-500',
} as const satisfies Record<RunStatus, string>
</script>

<template>
  <span class="inline-flex items-center gap-1.5">
    <span
      aria-hidden="true"
      class="size-2 shrink-0 rounded-full"
      :class="status === null ? 'bg-gray-300' : dotColors[status]"
    />
    <NuxtLink
      v-if="to"
      :to="to"
      :aria-label="linkLabel"
      class="underline"
    >
      {{ status ?? 'Not reported' }}
    </NuxtLink>
    <span
      v-else
      :class="hideLabel ? 'sr-only' : ''"
    >{{ status ?? 'Not reported' }}</span>
  </span>
</template>
