<script setup lang="ts">
definePageMeta({
  layout: 'platform',
  breadcrumb: 'Step transcript',
  path: '/runs/:runId/steps/:stepId/transcript',
})
useHead({ title: 'Step transcript | Flok' })

const route = useRoute()
const runId = computed(() => String(route.params.runId))
const stepId = computed(() => String(route.params.stepId))
const transcript = shallowRef<{ data: unknown }>()
const status = ref<'loading' | 'ready' | 'unavailable' | 'failed'>('loading')
const attempt = ref(0)

if (import.meta.client) {
  watch([
    runId,
    stepId,
    attempt,
  ], async ([run, step], _, onCleanup) => {
    const request = new AbortController()
    onCleanup(() => request.abort())
    transcript.value = undefined
    status.value = 'loading'

    try {
      const data = await $fetch<unknown>(
        `/api/runs/${encodeURIComponent(run)}/steps/${encodeURIComponent(step)}/transcript`,
        {
          signal: request.signal,
          retry: 0,
        },
      )
      if (!request.signal.aborted) {
        transcript.value = { data }
        status.value = 'ready'
      }
    } catch (error) {
      if (!request.signal.aborted) {
        status.value = error && typeof error === 'object' && 'statusCode' in error && error.statusCode === 404
          ? 'unavailable'
          : 'failed'
      }
    }
  }, { immediate: true })
}
</script>

<template>
  <section class="space-y-4 px-4 pb-6 sm:px-6">
    <div>
      <NuxtLink
        :to="`/runs/${encodeURIComponent(runId)}`"
        class="text-sm underline"
      >
        Back to run
      </NuxtLink>
      <h1 class="mt-2 text-xl font-semibold">
        Step transcript
      </h1>
      <p class="font-mono text-sm break-all text-muted-foreground">
        {{ stepId }}
      </p>
    </div>
    <p
      v-if="status === 'loading'"
      role="status"
    >
      Loading transcript…
    </p>
    <p
      v-else-if="status === 'unavailable'"
      role="status"
    >
      Transcript unavailable for this step.
    </p>
    <div v-else-if="status === 'failed'">
      <p role="alert">
        Could not load the transcript.
      </p>
      <UiButton
        class="mt-2"
        variant="outline"
        @click="attempt++"
      >
        Retry
      </UiButton>
    </div>
    <RunsStepTranscript
      v-else-if="transcript"
      :exported="transcript.data"
    />
  </section>
</template>
