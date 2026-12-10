import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { createKeyedFetchCache } from './create-keyed-fetch-cache.utils.ts'

const ttlMs = 1000

beforeEach(() => {
  vi.useFakeTimers()
})
afterEach(() => {
  vi.useRealTimers()
})

function deferred<T>() {
  let resolve!: (value: T) => void
  let reject!: (reason: unknown) => void
  const promise = new Promise<T>((onResolve, onReject) => {
    resolve = onResolve
    reject = onReject
  })
  return {
    promise,
    resolve,
    reject,
  }
}

test('stores fetched data with loading state and a timestamp', async () => {
  const pending = deferred<string>()
  const cache = createKeyedFetchCache<string>({
    fetcher: () => pending.promise,
    ttlMs,
  })
  const request = cache.fetch('a', '/a')
  expect(cache.entries.value.a).toMatchObject({ loading: true })
  pending.resolve('data')
  await request
  expect(cache.entries.value.a).toEqual({
    data: 'data',
    fetchedAt: Date.now(),
    loading: false,
  })
})

test('shares one request between concurrent fetches of a key', async () => {
  const fetcher = vi.fn().mockResolvedValue('data')
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  const first = cache.fetch('a', '/a')
  expect(cache.fetch('a', '/a')).toBe(first)
  await first
  expect(fetcher).toHaveBeenCalledTimes(1)
})

test('skips the request while fresh and fetches again when stale or forced', async () => {
  const fetcher = vi.fn().mockResolvedValue('data')
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  await cache.fetch('a', '/a')
  expect(cache.fetch('a', '/a')).toBeUndefined()
  await cache.fetch('a', '/a', true)
  expect(fetcher).toHaveBeenCalledTimes(2)
  vi.advanceTimersByTime(ttlMs)
  await cache.fetch('a', '/a')
  expect(fetcher).toHaveBeenCalledTimes(3)
})

test('keeps previous data when a refresh fails', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce('data').mockRejectedValueOnce({ statusCode: 500 })
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  await cache.fetch('a', '/a')
  await cache.fetch('a', '/a', true)
  expect(cache.entries.value.a).toMatchObject({
    data: 'data',
    loading: false,
    error: 'failed',
  })
})

test('treats 404 and 400 as not found and drops previous data', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce('data').mockRejectedValueOnce({ statusCode: 404 }).mockRejectedValueOnce({ statusCode: 400 })
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  await cache.fetch('a', '/a')
  await cache.fetch('a', '/a', true)
  expect(cache.entries.value.a).toEqual({
    data: undefined,
    fetchedAt: undefined,
    loading: false,
    error: 'not-found',
  })
  await cache.fetch('a', '/a')
  expect(cache.entries.value.a?.error).toBe('not-found')
})

test('records a failure without a status code and retries on the next fetch', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce('data')
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  await cache.fetch('a', '/a')
  expect(cache.entries.value.a).toMatchObject({ error: 'failed' })
  await cache.fetch('a', '/a')
  expect(cache.entries.value.a?.data).toBe('data')
  expect(cache.entries.value.a?.error).toBeUndefined()
})

test('keeps keys independent', async () => {
  const fetcher = vi.fn((url: string) => Promise.resolve(url))
  const cache = createKeyedFetchCache<string>({
    fetcher,
    ttlMs,
  })
  await Promise.all([cache.fetch('a', '/a'), cache.fetch('b', '/b')])
  expect(cache.entries.value.a?.data).toBe('/a')
  expect(cache.entries.value.b?.data).toBe('/b')
})

test('clear discards entries and ignores a response that arrives afterwards', async () => {
  const pending = deferred<string>()
  const cache = createKeyedFetchCache<string>({
    fetcher: () => pending.promise,
    ttlMs,
  })
  const request = cache.fetch('a', '/a')
  cache.clear()
  pending.resolve('late')
  await request
  expect(cache.entries.value).toEqual({})
})

test('reports cache decisions to the logger', async () => {
  const log = vi.fn()
  const cache = createKeyedFetchCache<string>({
    fetcher: () => Promise.resolve('data'),
    ttlMs,
    log,
  })
  await cache.fetch('a', '/a')
  cache.fetch('a', '/a')
  expect(log).toHaveBeenCalledWith('fetched: a')
  expect(log).toHaveBeenCalledWith('using cached data: a')
})
