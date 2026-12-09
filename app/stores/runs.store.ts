import type { RunDetail, RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { defineStore } from 'pinia'

const RUN_FRESH_MS = 60_000

type RunListRead = {
  runs?: RunSummary[]
  loadedAt?: number
  loading: boolean
  error?: 'not-found' | 'failed'
}

type RunDetailRead = {
  run?: RunDetail
  loadedAt?: number
  loading: boolean
  error?: 'not-found' | 'failed'
}

export const useRunsStore = defineStore('runs', () => {
  const requestFetch = useRequestFetch()
  const { user } = useUserSession()
  const lists = shallowReactive(new Map<string, RunListRead>())
  const pendingLists = new Map<string, Promise<void>>()
  const details = shallowReactive(new Map<string, RunDetailRead>())
  const pendingDetails = new Map<string, Promise<void>>()

  watch(() => user.value?.id, () => {
    pendingLists.clear()
    lists.clear()
    pendingDetails.clear()
    details.clear()
  }, { flush: 'sync' })

  // Lists are keyed by request scope: 'all' or `project:<id>`.
  function loadList(key: string, url: string, refresh = false) {
    const active = pendingLists.get(key)
    if (active) {
      return active
    }

    const cached = lists.get(key)
    if (!refresh && cached?.loadedAt !== undefined && Date.now() - cached.loadedAt < RUN_FRESH_MS) {
      return
    }

    lists.set(key, {
      ...cached,
      loading: true,
      error: undefined,
    })
    const request = requestFetch<RunSummary[]>(url, { retry: 0 })
      .then((response) => {
        if (pendingLists.get(key) === request) {
          lists.set(key, {
            runs: response,
            loadedAt: Date.now(),
            loading: false,
          })
        }
      })
      .catch((error: unknown) => {
        if (pendingLists.get(key) === request) {
          const statusCode = error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined
          const notFound = statusCode === 404 || statusCode === 400
          lists.set(key, {
            runs: notFound ? undefined : cached?.runs,
            loadedAt: notFound ? undefined : cached?.loadedAt,
            loading: false,
            error: notFound ? 'not-found' : 'failed',
          })
        }
      })
      .finally(() => {
        if (pendingLists.get(key) === request) {
          pendingLists.delete(key)
        }
      })

    pendingLists.set(key, request)
    return request
  }

  const allRuns = computed(() => lists.get('all'))
  const runs = computed(() => allRuns.value?.runs ?? null)
  const loading = computed(() => allRuns.value?.loading ?? false)
  const failed = computed(() => allRuns.value?.error !== undefined)

  function loadRuns() {
    return loadList('all', '/api/runs')
  }

  function loadProjectRuns(projectId: string, refresh = false) {
    return loadList(`project:${projectId}`, `/api/projects/${encodeURIComponent(projectId)}/runs`, refresh)
  }

  function getProjectRuns(projectId: string) {
    return lists.get(`project:${projectId}`)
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
    loading,
    failed,
    loadRuns,
    getProjectRuns,
    loadProjectRuns,
  }
})
