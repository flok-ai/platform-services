/**
 * Global HTTP access log, one JSON line per finished response (ported from tally-split-ai).
 * Global on purpose: the explicit-guard rule applies to authentication, not logging.
 * @module
 */
import { useLogger } from '#server/utils/use-logger'

/**
 * Log method, path, query, status and duration in milliseconds under the `http` domain when the
 * response finishes. Never logs bodies, headers or step context.
 *
 * `/readyz` is skipped so Kubernetes probes do not flood the logs. The query string of
 * `/api/auth/github` is omitted because OAuth callbacks carry the authorization code and state.
 */
export default defineEventHandler((event) => {
  const url = getRequestURL(event)
  if (url.pathname === '/readyz') {
    return
  }
  const start = Date.now()
  event.node.res.on('finish', () => {
    useLogger('http').info({
      method: event.method,
      path: url.pathname,
      search: /^\/api\/auth\/github\/*$/.test(url.pathname) ? undefined : url.search || undefined,
      status: event.node.res.statusCode,
      duration: Date.now() - start,
    })
  })
})
