<script setup lang="ts">
import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'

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
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      {{ heading }}
    </h1>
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
    />
  </section>
</template>
