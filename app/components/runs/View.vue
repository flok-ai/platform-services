<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { formatPageRange } from '~/utils/runs'

defineProps<{
  heading: string
  notFound: boolean
  runs?: RunSummary[] | null
  loading: boolean
  hasError: boolean
  emptyText: string
  hideProject: boolean
  hideRepository: boolean
}>()
defineEmits<{ retry: [] }>()

const range = ref<{
  first: number
  last: number
  total: number
}>()
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <div class="flex flex-wrap items-baseline justify-between gap-x-3">
      <h1 class="text-3xl font-semibold">
        {{ heading }}
      </h1>
      <p
        v-if="range && runs?.length && !notFound"
        class="ml-auto text-sm text-muted-foreground/70 tabular-nums"
      >
        {{ formatPageRange(range.first, range.last, range.total) }}
      </p>
    </div>
    <p
      v-if="notFound"
      role="alert"
      class="text-sm text-destructive"
    >
      Nothing exists at this address.
    </p>
    <RunsList
      v-else
      :runs="runs"
      :loading="loading"
      :has-error="hasError"
      subject="runs"
      :empty-text="emptyText"
      :hide-project="hideProject"
      :hide-repository="hideRepository"
      @retry="$emit('retry')"
      @range="range = $event"
    />
  </section>
</template>
