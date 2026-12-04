/**
 * Security rejection logging with request metadata and an explicit context allowlist.
 * @module
 */
import { getHeader, getRequestIP, getRequestURL } from 'h3'
import type { H3Event } from 'h3'
import { getRequestIP as getNuxtRequestIP } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { useLogger } from './use-logger.ts'

/** Only validated IDs, error statuses and server-derived actions belong in security context, never raw credentials. */
export interface SecurityContext {
  githubId?: number
  statusCode?: number
  runId?: string
  stepId?: string
  requiredActions?: readonly string[]
  grantedActions?: readonly string[]
}

/**
 * Record one rejection; omit queries, bodies, authorization headers and arbitrary context properties.
 * @param event - Rejected request; supplies IP, user agent, method and pathname only.
 * @param reason - Server-selected rejection code; never include credentials or request content.
 * @param context - Validated IDs, error statuses and server-derived actions; other properties are omitted.
 */
export function logSecurityEvent(event: H3Event | RequestEvent, reason: string, context: SecurityContext = {}) {
  const request = 'node' in event
    ? {
      ip: getRequestIP(event),
      userAgent: getHeader(event, 'user-agent'),
      method: event.method,
      path: getRequestURL(event).pathname,
    }
    : {
      ip: getNuxtRequestIP(event),
      userAgent: event.req.headers.get('user-agent') ?? undefined,
      method: event.req.method,
      path: event.url.pathname,
    }
  useLogger('security').warn({
    reason,
    ...request,
    githubId: context.githubId,
    statusCode: context.statusCode,
    runId: context.runId,
    stepId: context.stepId,
    requiredActions: context.requiredActions,
    grantedActions: context.grantedActions,
  }, 'Request denied')
}
