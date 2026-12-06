<script setup lang="ts">
import { storeToRefs } from 'pinia'
import { useRunsStore } from '~/stores/runs.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Runs',
})
useHead({ title: 'Runs | Flok' })
useResponseHeader('Cache-Control').value = 'no-store'

const runsStore = useRunsStore()
const {
  runs, loading, failed,
} = storeToRefs(runsStore)

await callOnce('runs:list', runsStore.loadRuns, { mode: 'navigation' })
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      Runs
    </h1>

    <div
      v-if="failed"
      class="flex items-center gap-3"
    >
      <p
        role="alert"
        class="text-sm text-destructive"
      >
        Couldn’t load runs.
      </p>
      <UiButton
        variant="outline"
        size="sm"
        @click="runsStore.loadRuns()"
      >
        Retry
      </UiButton>
    </div>
    <p
      v-if="loading && !runs"
      role="status"
      class="text-sm text-muted-foreground"
    >
      Loading runs…
    </p>
    <RunsTable
      v-if="runs?.length"
      :runs="runs"
    />
    <p
      v-else-if="runs && !failed"
      class="text-sm text-muted-foreground"
    >
      No runs recorded yet.
    </p>
  </section>
</template>
