import type { RunDetail, RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { defineStore } from 'pinia'

const RUN_FRESH_MS = 60_000

type RunDetailRead = {
  run?: RunDetail
  loadedAt?: number
  loading: boolean
  error?: 'not-found' | 'failed'
}

export const useRunsStore = defineStore('runs', () => {
  const requestFetch = useRequestFetch()
  const { user } = useUserSession()
  const runs = shallowRef<RunSummary[] | null>(null)
  const loadedAt = ref<number | null>(null)
  const loading = ref(false)
  const failed = ref(false)
  let pending: Promise<void> | undefined
  const details = shallowReactive(new Map<string, RunDetailRead>())
  const pendingDetails = new Map<string, Promise<void>>()

  watch(() => user.value?.id, () => {
    pending = undefined
    pendingDetails.clear()
    details.clear()
    runs.value = null
    loadedAt.value = null
    loading.value = false
    failed.value = false
  }, { flush: 'sync' })

  function loadRuns() {
    if (pending) {
      return pending
    }
    if (loadedAt.value !== null && Date.now() - loadedAt.value < RUN_FRESH_MS) {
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

  function loadRun(runId: string, refresh = false) {
    const active = pendingDetails.get(runId)
    if (active) {
      return active
    }

    const cached = details.get(runId)
    if (!refresh && cached?.loadedAt !== undefined && Date.now() - cached.loadedAt < RUN_FRESH_MS) {
      return
    }

    details.set(runId, {
      run: cached?.run,
      loadedAt: cached?.loadedAt,
      loading: true,
    })
    const request = requestFetch<RunDetail>(`/api/runs/${encodeURIComponent(runId)}`, { retry: 0 })
      .then((run) => {
        if (pendingDetails.get(runId) === request) {
          details.set(runId, {
            run,
            loadedAt: Date.now(),
            loading: false,
          })
        }
      })
      .catch((error: unknown) => {
        if (pendingDetails.get(runId) === request) {
          const statusCode = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined
          const notFound = statusCode === 404 || statusCode === 400
          details.set(runId, {
            run: notFound ? undefined : cached?.run,
            loading: false,
            error: notFound ? 'not-found' : 'failed',
          })
        }
      })
      .finally(() => {
        if (pendingDetails.get(runId) === request) {
          pendingDetails.delete(runId)
        }
      })

    pendingDetails.set(runId, request)
    return request
  }

  return {
    details,
    loadRun,
    runs,
    loadedAt,
    loading,
    failed,
    loadRuns,
  }
})
