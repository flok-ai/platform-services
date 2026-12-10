import type { RunDetail, RunSummary } from '#shared/utils/zod-schemas/run-read.schema'
import { defineStore } from 'pinia'
import { createKeyedFetchCache } from '~/utils/cache/create-keyed-fetch-cache.utils'

/**
 * Store for workflow runs, read from `GET /api/runs`, `GET /api/projects/{projectId}/runs`
 * and `GET /api/runs/{runId}`. Caches each read with freshness tracking and shared in-flight requests.
 */
export const useRunsStore = defineStore('runs', () => {
  const apiFetch = useApiFetch()
  const { user } = useUserSession()

  // -------- STATE --------

  const debug = ref(false) // Debug logging flag

  const CACHE_TTL = 60_000 // 1 minute in milliseconds
  const ALL_KEY = 'all'

  // Cache (internal, read through the getters) of run lists:
  // { [key]: { data, fetchedAt, loading, error } } with key 'all', `project:<projectId>` or `repo:<repositoryId>`.
  // Returned from the store so it hydrates after SSR.
  const _runListCache = createKeyedFetchCache<RunSummary[]>({
    fetcher: url => apiFetch<RunSummary[]>(url, { retry: 0 }),
    ttlMs: CACHE_TTL,
    log: message => _log(message),
  })
  const _runListsByKey = _runListCache.entries

  // Cache (internal, read through the getters) of single runs with their steps:
  // { [runId]: { data, fetchedAt, loading, error } }
  const _runCache = createKeyedFetchCache<RunDetail>({
    fetcher: url => apiFetch<RunDetail>(url, { retry: 0 }),
    ttlMs: CACHE_TTL,
    log: message => _log(message),
  })
  const _runsById = _runCache.entries

  // -------- GETTERS --------

  /**
   * All runs, newest first, or null before the first successful fetch
   * @returns The cached list, which survives a failed refresh
   */
  const allRuns = computed(() => _runListsByKey.value[ALL_KEY]?.data ?? null)

  /**
   * Check if the list of all runs is being fetched
   * @returns True while a request is running, including a refresh of cached data
   */
  const isLoading = computed(() => _runListsByKey.value[ALL_KEY]?.loading ?? false)

  /**
   * Check if the latest fetch of the list of all runs failed
   * @returns True after a failed fetch, until a later fetch succeeds. Cached data stays readable through `allRuns`
   */
  const hasError = computed(() => _runListsByKey.value[ALL_KEY]?.error !== undefined)

  /**
   * Get the runs of a project from cache (doesn't fetch)
   * @returns Run summaries newest first, or undefined if that project's runs are not cached
   */
  const getRunsByProjectId = computed(() => (projectId: string) => _runListsByKey.value[_projectKey(projectId)]?.data)

  /**
   * Check if a project's runs are being fetched
   * @returns True while a request is running, including a refresh of cached data
   */
  const isProjectRunsLoading = computed(() => (projectId: string) => _runListsByKey.value[_projectKey(projectId)]?.loading ?? false)

  /**
   * Get the error of the latest fetch of a project's runs
   * @returns `not-found` if the project does not exist, `failed` for any other failure, otherwise undefined
   */
  const getProjectRunsError = computed(() => (projectId: string) => _runListsByKey.value[_projectKey(projectId)]?.error)

  /**
   * Get the runs of a repository from cache (doesn't fetch)
   * @returns Run summaries newest first, or undefined if that repository's runs are not cached
   */
  const getRunsByRepositoryId = computed(() => (repositoryId: string) => _runListsByKey.value[_repositoryKey(repositoryId)]?.data)

  /**
   * Check if a repository's runs are being fetched
   * @returns True while a request is running, including a refresh of cached data
   */
  const isRepositoryRunsLoading = computed(() => (repositoryId: string) => _runListsByKey.value[_repositoryKey(repositoryId)]?.loading ?? false)

  /**
   * Get the error of the latest fetch of a repository's runs
   * @returns `not-found` if the repository does not exist, `failed` for any other failure, otherwise undefined
   */
  const getRepositoryRunsError = computed(() => (repositoryId: string) => _runListsByKey.value[_repositoryKey(repositoryId)]?.error)

  /**
   * Get a run with its steps from cache (doesn't fetch)
   * @returns The run detail, or undefined if it is not cached
   */
  const getRunById = computed(() => (runId: string) => _runsById.value[runId]?.data)

  /**
   * Check if a run is being fetched
   * @returns True while a request is running, including a refresh of cached data
   */
  const isRunLoading = computed(() => (runId: string) => _runsById.value[runId]?.loading ?? false)

  /**
   * Get the error of the latest fetch of a run
   * @returns `not-found` if the run does not exist, `failed` for any other failure, otherwise undefined
   */
  const getRunError = computed(() => (runId: string) => _runsById.value[runId]?.error)

  // -------- INTERNAL HELPERS --------

  /**
   * Internal logger helper - only logs when debug flag is enabled
   * @private
   */
  function _log(message: string) {
    if (debug.value) {
      console.debug(`[RunsStore] ${message}`)
    }
  }

  /**
   * Cache key of a project's run list
   * @private
   */
  function _projectKey(projectId: string) {
    return `project:${projectId}`
  }

  /**
   * Cache key of a repository's run list
   * @private
   */
  function _repositoryKey(repositoryId: string) {
    return `repo:${repositoryId}`
  }

  // -------- ACTIONS --------

  /**
   * Configure store options
   * @param options - Configuration options
   * @param options.debug - Enable debug logging
   */
  function configure({ debug: debugFlag }: { debug?: boolean } = {}) {
    if (debugFlag !== undefined) {
      debug.value = debugFlag
    }
  }

  /**
   * Fetch all runs
   * Returns without a request while the cache is fresh and shares a request already in flight
   * @param force - Fetch even if the cache is fresh
   * @returns The shared request, or undefined if the cache was fresh. Failures set `hasError` instead of rejecting
   */
  function fetchRuns(force = false) {
    return _runListCache.fetch(ALL_KEY, '/api/runs', force)
  }

  /**
   * Fetch the runs of one project
   * Returns without a request while that project's cache is fresh and shares a request already in flight
   * @param projectId - Project ID
   * @param force - Fetch even if the cache is fresh
   * @returns The shared request, or undefined if the cache was fresh. Failures are readable through `getProjectRunsError`
   */
  function fetchRunsByProjectId(projectId: string, force = false) {
    return _runListCache.fetch(_projectKey(projectId), `/api/projects/${encodeURIComponent(projectId)}/runs`, force)
  }

  /**
   * Fetch the runs of one repository
   * Returns without a request while that repository's cache is fresh and shares a request already in flight
   * @param repositoryId - Repository ID
   * @param force - Fetch even if the cache is fresh
   * @returns The shared request, or undefined if the cache was fresh. Failures are readable through `getRepositoryRunsError`
   */
  function fetchRunsByRepositoryId(repositoryId: string, force = false) {
    return _runListCache.fetch(_repositoryKey(repositoryId), `/api/repositories/${encodeURIComponent(repositoryId)}/runs`, force)
  }

  /**
   * Fetch a run with its steps
   * Returns without a request while the cache is fresh and shares a request already in flight
   * @param runId - Run ID
   * @param force - Fetch even if the cache is fresh
   * @returns The shared request, or undefined if the cache was fresh. Failures are readable through `getRunError`
   */
  function fetchRunById(runId: string, force = false) {
    return _runCache.fetch(runId, `/api/runs/${encodeURIComponent(runId)}`, force)
  }

  /**
   * Discard all cached runs and ignore responses to requests still in flight
   */
  function reset() {
    _runListCache.clear()
    _runCache.clear()
  }

  watch(() => user.value?.id, reset, { flush: 'sync' })

  return {
    debug,
    _runListsByKey,
    _runsById,
    allRuns,
    isLoading,
    hasError,
    getRunsByProjectId,
    isProjectRunsLoading,
    getProjectRunsError,
    getRunsByRepositoryId,
    isRepositoryRunsLoading,
    getRepositoryRunsError,
    getRunById,
    isRunLoading,
    getRunError,
    configure,
    fetchRuns,
    fetchRunsByProjectId,
    fetchRunsByRepositoryId,
    fetchRunById,
    reset,
  }
})
