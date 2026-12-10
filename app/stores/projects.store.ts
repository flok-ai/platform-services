import type { Project } from '#shared/utils/zod-schemas/project-read.schema'
import { defineStore } from 'pinia'
import { createKeyedFetchCache } from '~/utils/cache/create-keyed-fetch-cache.utils'

/**
 * Store for projects and their repositories, read from `GET /api/projects`.
 * Caches the list with freshness tracking and shared in-flight requests.
 */
export const useProjectsStore = defineStore('projects', () => {
  const apiFetch = useApiFetch()
  const { user } = useUserSession()

  // -------- STATE --------

  const debug = ref(false) // Debug logging flag

  const CACHE_TTL = 60_000 // 1 minute in milliseconds
  const LIST_KEY = 'all'

  // Cache (internal, read through the getters): { [key]: { data, fetchedAt, loading, error } }
  // Key 'all' holds the project list. Returned from the store so it hydrates after SSR.
  const _cache = createKeyedFetchCache<Project[]>({
    fetcher: url => apiFetch<Project[]>(url, { retry: 0 }),
    ttlMs: CACHE_TTL,
    log: message => _log(message),
  })
  const _projectsByKey = _cache.entries

  // -------- GETTERS --------

  /**
   * All projects with their repositories, or null before the first successful fetch
   * @returns The cached list, which survives a failed refresh
   */
  const allProjects = computed(() => _projectsByKey.value[LIST_KEY]?.data ?? null)

  /**
   * Get a project by ID from the cached list (doesn't fetch)
   * @returns The project, or undefined if the list is not loaded or has no such project
   */
  const getProjectById = computed(() => (id: string) => allProjects.value?.find(project => project.id === id))

  /**
   * Get a project by URL slug from the cached list (doesn't fetch)
   * @returns The project, or undefined if the list is not loaded or has no such project
   */
  const getProjectBySlug = computed(() => (slug: string) => allProjects.value?.find(project => project.slug === slug))

  /**
   * Check if the project list is being fetched
   * @returns True while a request for the list is running, including a refresh of cached data
   */
  const isLoading = computed(() => _projectsByKey.value[LIST_KEY]?.loading ?? false)

  /**
   * Check if the latest fetch of the project list failed
   * @returns True after a failed fetch, until a later fetch succeeds. Cached data stays readable through `allProjects`
   */
  const hasError = computed(() => _projectsByKey.value[LIST_KEY]?.error !== undefined)

  // -------- INTERNAL HELPERS --------

  /**
   * Internal logger helper - only logs when debug flag is enabled
   * @private
   */
  function _log(message: string) {
    if (debug.value) {
      console.debug(`[ProjectsStore] ${message}`)
    }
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
   * Fetch all projects with their repositories
   * Returns without a request while the cache is fresh and shares a request already in flight
   * @param force - Fetch even if the cache is fresh
   * @returns The shared request, or undefined if the cache was fresh. Failures set `hasError` instead of rejecting
   */
  function fetchProjects(force = false) {
    return _cache.fetch(LIST_KEY, '/api/projects', force)
  }

  /**
   * Discard all cached data and ignore responses to requests still in flight
   */
  function reset() {
    _cache.clear()
  }

  watch(() => user.value?.id, reset, { flush: 'sync' })

  return {
    debug,
    _projectsByKey,
    allProjects,
    getProjectById,
    getProjectBySlug,
    isLoading,
    hasError,
    configure,
    fetchProjects,
    reset,
  }
})
