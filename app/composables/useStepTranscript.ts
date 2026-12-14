import type { MaybeRefOrGetter } from 'vue'

/**
 * Load one step's Goose export on demand. The body stays in this composable, out of Pinia and the
 * server-rendered payload, and a late response for an earlier step is discarded.
 * @param runId - The run's ID, as a value, ref or getter.
 * @param stepId - The step's ID, as a value, ref or getter.
 * @param enabled - Whether to load now. Loading waits until it is true, and a loaded transcript is kept
 * while it flips, so a hidden panel does not fetch and a revisited one does not fetch again.
 * @returns The export once loaded, a status for the request, and `retry` to repeat a failed one.
 */
export function useStepTranscript(
  runId: MaybeRefOrGetter<string>,
  stepId: MaybeRefOrGetter<string>,
  enabled: MaybeRefOrGetter<boolean> = true,
) {
  const apiFetch = useApiFetch()
  const transcript = shallowRef<{ data: unknown }>()
  const status = ref<'loading' | 'ready' | 'unavailable' | 'failed'>('loading')
  const attempt = ref(0)
  // The run and step the held transcript belongs to.
  const loadedFor = ref<string>()

  function retry() {
    loadedFor.value = undefined
    attempt.value++
  }

  if (import.meta.client) {
    watch(() => [
      toValue(runId),
      toValue(stepId),
      toValue(enabled),
      attempt.value,
    ] as const, async ([
      run,
      step,
      active,
    ], _, onCleanup) => {
      const key = `${run}/${step}`
      if (loadedFor.value !== key) {
        transcript.value = undefined
        status.value = 'loading'
      }
      if (!active || loadedFor.value === key) {
        return
      }

      const request = new AbortController()
      onCleanup(() => request.abort())

      try {
        const data = await apiFetch<unknown>(
          `/api/runs/${encodeURIComponent(run)}/steps/${encodeURIComponent(step)}/transcript`,
          {
            signal: request.signal,
            retry: 0,
          },
        )
        if (!request.signal.aborted) {
          transcript.value = { data }
          status.value = 'ready'
          loadedFor.value = key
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

  return {
    transcript,
    status,
    retry,
  }
}
