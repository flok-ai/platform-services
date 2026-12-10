/**
 * A keyed read cache for Pinia stores: freshness, shared in-flight requests,
 * stale-response protection and per-key loading and error state.
 * @module
 */
import { ref } from 'vue'
import type { Ref } from 'vue'

/** Why the latest fetch for a key failed. A 400 or 404 means the resource does not exist. */
export type CacheError = 'not-found' | 'failed'

/** What the cache knows about one key. */
export type CacheEntry<T> = {
  data?: T
  fetchedAt?: number
  loading: boolean
  error?: CacheError
}

/** Options for {@link createKeyedFetchCache}. */
export type KeyedFetchCacheOptions<T> = {
  /** Performs the request for a URL. Rejections carry an optional `statusCode`. */
  fetcher: (url: string) => Promise<T>
  /** How long fetched data stays fresh, in milliseconds. */
  ttlMs: number
  /** Optional debug logger, called with a short message per cache decision. */
  log?: (message: string) => void
}

/** The reactive state and operations returned by {@link createKeyedFetchCache}. */
export type KeyedFetchCache<T> = {
  /** Reactive state per key. A Pinia store must return it so server-rendered data hydrates. */
  entries: Ref<Record<string, CacheEntry<T>>>
  /**
   * Populate a key from the URL unless it is fresh or already being fetched.
   * Pass `force` to fetch even when the cached data is fresh.
   * Returns the shared request, or undefined when fresh data made a request unnecessary.
   * The request never rejects; failures are recorded on the entry.
   */
  fetch: (key: string, url: string, force?: boolean) => Promise<void> | undefined
  /** Discard every entry and ignore responses to requests that are still running. */
  clear: () => void
}

function statusCodeOf(error: unknown) {
  return error && typeof error === 'object' && 'statusCode' in error ? error.statusCode : undefined
}

/**
 * Create a cache of fetched resources keyed by caller-chosen strings.
 *
 * Each key moves through loading, loaded and failed states. Fresh data is
 * served without a request, concurrent fetches of one key share a request,
 * and a failed refresh keeps the previous data. A 400 or 404 drops the data
 * because the resource does not exist.
 *
 * The returned `entries` ref is plain state. A Pinia store must return it so
 * server-rendered data hydrates in the browser. Keep the ref deeply reactive:
 * entries are replaced whole, and a large immutable payload is the only reason
 * to optimize that.
 * @param options - The fetcher, freshness window and optional logger.
 * @returns `entries` for reading state, `fetch` to populate a key, and `clear` to discard everything.
 */
export function createKeyedFetchCache<T>(options: KeyedFetchCacheOptions<T>): KeyedFetchCache<T> {
  const entries = ref<Record<string, CacheEntry<T>>>({})
  const inflight = new Map<string, Promise<void>>()
  const log = options.log ?? (() => {})

  function isFresh(key: string) {
    const fetchedAt = entries.value[key]?.fetchedAt
    return fetchedAt !== undefined && Date.now() - fetchedAt < options.ttlMs
  }

  /**
   * Populate a key from the URL unless it is fresh or already being fetched.
   * @param key - Cache key, for example a resource ID or a list scope.
   * @param url - Request URL passed to the fetcher.
   * @param force - Fetch even when the cached data is fresh.
   * @returns The shared request, or undefined when fresh data made a request unnecessary. It never rejects; failures are recorded on the entry.
   */
  function fetch(key: string, url: string, force = false) {
    const active = inflight.get(key)
    if (active) {
      log(`awaiting in-flight fetch: ${key}`)
      return active
    }
    if (!force && isFresh(key)) {
      log(`using cached data: ${key}`)
      return
    }

    const previous = entries.value[key]
    entries.value[key] = {
      ...previous,
      loading: true,
      error: undefined,
    }
    const request: Promise<void> = options.fetcher(url)
      .then((data) => {
        if (inflight.get(key) === request) {
          entries.value[key] = {
            data,
            fetchedAt: Date.now(),
            loading: false,
          }
          log(`fetched: ${key}`)
        }
      })
      .catch((error: unknown) => {
        if (inflight.get(key) === request) {
          const statusCode = statusCodeOf(error)
          const notFound = statusCode === 404 || statusCode === 400
          entries.value[key] = {
            data: notFound ? undefined : previous?.data,
            fetchedAt: notFound ? undefined : previous?.fetchedAt,
            loading: false,
            error: notFound ? 'not-found' : 'failed',
          }
          log(`failed to fetch: ${key}`)
        }
      })
      .finally(() => {
        if (inflight.get(key) === request) {
          inflight.delete(key)
        }
      })

    inflight.set(key, request)
    return request
  }

  /**
   * Discard every entry and ignore responses to requests that are still running.
   */
  function clear() {
    inflight.clear()
    entries.value = {}
  }

  return {
    entries,
    fetch,
    clear,
  }
}
