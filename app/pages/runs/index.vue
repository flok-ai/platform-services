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
  allRuns, isLoading, hasError,
} = storeToRefs(runsStore)

const projectId = ref('')
const projects = computed(() => {
  const names = new Map(allRuns.value?.map(run => [run.projectId, run.projectName]))
  return [...names].sort(([, first], [, second]) => first.localeCompare(second))
})
const filteredRuns = computed(() => projectId.value
  ? allRuns.value?.filter(run => run.projectId === projectId.value)
  : allRuns.value)

await callOnce('runs:list', runsStore.fetchRuns, { mode: 'navigation' })
</script>

<template>
  <section class="flex flex-col gap-4 px-4 pb-6 sm:px-6">
    <h1 class="text-xl font-semibold">
      Runs
    </h1>
    <label
      v-if="projects.length"
      class="flex items-center gap-2 self-start text-sm"
    >
      Project
      <select
        v-model="projectId"
        class="h-9 rounded-md border bg-background px-3"
      >
        <option value="">
          All projects
        </option>
        <option
          v-for="[id, name] in projects"
          :key="id"
          :value="id"
        >
          {{ name }}
        </option>
      </select>
    </label>

    <RunsList
      :runs="filteredRuns"
      :loading="isLoading"
      :has-error="hasError"
      subject="runs"
      :empty-text="projectId ? 'No runs for this project.' : 'No runs recorded yet.'"
      @retry="runsStore.fetchRuns()"
    />
  </section>
</template>
