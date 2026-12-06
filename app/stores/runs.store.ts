import type { RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { defineStore } from 'pinia'

const RUN_LIST_FRESH_MS = 60_000

export const useRunsStore = defineStore('runs', () => {
  const requestFetch = useRequestFetch()
  const { user } = useUserSession()
  const runs = shallowRef<RunSummary[] | null>(null)
  const loadedAt = ref<number | null>(null)
  const loading = ref(false)
  const failed = ref(false)
  let pending: Promise<void> | undefined

  watch(() => user.value?.id, () => {
    pending = undefined
    runs.value = null
    loadedAt.value = null
    loading.value = false
    failed.value = false
  }, { flush: 'sync' })

  function loadRuns() {
    if (pending) {
      return pending
    }
    if (loadedAt.value !== null && Date.now() - loadedAt.value < RUN_LIST_FRESH_MS) {
      return
    }

    loading.value = true
    failed.value = false
    const request = requestFetch<RunSummary[]>('/api/runs')
      .then((response) => {
        if (pending === request) {
          runs.value = response
          loadedAt.value = Date.now()
        }
      })
      .catch(() => {
        if (pending === request) {
          failed.value = true
        }
      })
      .finally(() => {
        if (pending === request) {
          loading.value = false
          pending = undefined
        }
      })

    pending = request
    return request
  }

  return {
    runs,
    loadedAt,
    loading,
    failed,
    loadRuns,
  }
})
