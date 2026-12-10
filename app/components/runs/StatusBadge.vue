<script setup lang="ts">
import { RUN_STATUSES } from '#shared/enums/run-status'
import type { RunStatus } from '#shared/utils/zod-schemas/run.schema'

defineProps<{ status: RunStatus | null }>()

const variants = {
  [RUN_STATUSES.SUCCEEDED]: 'secondary',
  [RUN_STATUSES.FAILED]: 'destructive',
  [RUN_STATUSES.ERROR]: 'destructive',
} as const satisfies Record<RunStatus, string>
</script>

<template>
  <UiBadge :variant="status === null ? 'outline' : variants[status]">
    {{ status ?? 'Not reported' }}
  </UiBadge>
</template>
