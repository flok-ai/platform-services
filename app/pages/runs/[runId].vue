<script setup lang="ts">
import { ArrowLeft } from '@lucide/vue'
import { useRunsStore } from '~/stores/runs.store'

definePageMeta({
  layout: 'platform',
  breadcrumb: 'Run',
})
useHead({ title: 'Run | Flok' })
if (import.meta.server) {
  useResponseHeader('Cache-Control').value = 'no-store'
}

const route = useRoute()
const runsStore = useRunsStore()
const runId = computed(() => String(route.params.runId).toLowerCase())
const detail = computed(() => runsStore.details.get(runId.value))

await callOnce(`runs:detail:${runId.value}`, () => runsStore.loadRun(runId.value), { mode: 'navigation' })
watch(runId, id => runsStore.loadRun(id))
</script>

<template>
  <section class="min-w-0 space-y-5 px-4 pb-6 sm:px-6">
    <NuxtLink
      to="/runs"
      class="inline-flex items-center gap-1.5 rounded-sm text-sm text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
    >
      <ArrowLeft
        class="size-4"
        aria-hidden="true"
      />
      Back to runs
    </NuxtLink>

    <RunsDetail
      v-if="detail?.run"
      :run="detail.run"
    />
    <h1
      v-else
      class="text-xl font-semibold"
    >
      Run details
    </h1>

    <p
      v-if="detail?.loading"
      role="status"
      class="text-sm text-muted-foreground"
    >
      Loading run…
    </p>
    <p
      v-else-if="detail?.error === 'not-found'"
      role="status"
      class="text-sm text-muted-foreground"
    >
      Run not found.
    </p>
    <div
      v-else-if="detail?.error === 'failed'"
      class="flex items-center gap-3"
    >
      <p
        role="alert"
        class="text-sm text-destructive"
      >
        Couldn’t load the run.
      </p>
      <UiButton
        variant="outline"
        size="sm"
        @click="runsStore.loadRun(runId, true)"
      >
        Retry
      </UiButton>
    </div>
  </section>
</template>
