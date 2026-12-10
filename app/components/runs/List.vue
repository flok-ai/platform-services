<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'

defineProps<{
  runs?: RunSummary[] | null
  loading: boolean
  hasError: boolean
  emptyText: string
  subject: string
  hideProject?: boolean
  hideRepository?: boolean
}>()
defineEmits<{
  retry: []
  range: [range: {
    first: number
    last: number
    total: number
  }]
}>()
</script>

<template>
  <div class="flex flex-col gap-4">
    <div
      v-if="hasError"
      class="flex items-center gap-3"
    >
      <p
        role="alert"
        class="text-sm text-destructive"
      >
        Couldn’t load {{ subject }}.
      </p>
      <UiButton
        variant="outline"
        size="sm"
        @click="$emit('retry')"
      >
        Retry
      </UiButton>
    </div>
    <p
      v-if="loading && !runs"
      role="status"
      class="text-sm text-muted-foreground"
    >
      Loading {{ subject }}…
    </p>
    <RunsTable
      v-if="runs?.length"
      :runs="runs"
      :hide-project="hideProject"
      :hide-repository="hideRepository"
      @range="$emit('range', $event)"
    />
    <p
      v-else-if="runs && !hasError"
      class="text-sm text-muted-foreground"
    >
      {{ emptyText }}
    </p>
  </div>
</template>
