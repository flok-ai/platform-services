/**
 * Nitro error handler: logs unexpected request failures as structured JSON and keeps API error
 * responses JSON in production. Registered first in `nuxt.config.ts`, so Nuxt's own handler still
 * runs after it for requests this one does not answer.
 *
 * Relies on Nitro 2 / Nuxt internals; recheck on upgrades (#27).
 * @module
 */
import { getRequestURL, send, setResponseHeaders, setResponseStatus } from 'h3'
import { defineNitroErrorHandler } from 'nitropack/runtime'
import { useLogger } from '#server/utils/use-logger'

/**
 * Handle an error thrown while serving a request.
 *
 * Unhandled or fatal errors are logged once as an `http` error line with the method, path, status
 * and `err`. pino's `err` serializer keeps only the message and stack of `error.cause`, not its
 * properties (for example SDK request headers). Expected `createError()` responses, including
 * deliberate 503s, are not logged here; the access log in `server/middleware/log.ts` records their
 * status.
 *
 * Nitro's built-in handler would also print these errors as plain text. For API requests in
 * production that do not accept HTML, which Nuxt hands to that built-in handler, the same JSON
 * response is written here with `silent: true` instead. Development mode, non-API paths and
 * requests accepting `text/html` fall through unchanged, so the handler returns nothing for them.
 */
export default defineNitroErrorHandler(async (error, event, { defaultHandler }) => {
  const { pathname } = getRequestURL(event)
  if (error.unhandled || error.fatal) {
    useLogger('http').error({
      err: error,
      method: event.method,
      path: pathname,
      status: error.statusCode,
    }, 'Request failed')
  }
  if (import.meta.dev || !pathname.startsWith('/api/') || event.headers.get('accept')?.includes('text/html')) {
    return
  }
  const response = await defaultHandler(error, event, { silent: true })
  setResponseHeaders(event, response.headers)
  setResponseStatus(event, response.status, response.statusText)
  return send(event, JSON.stringify(response.body, null, 2))
})
