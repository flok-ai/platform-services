/**
 * Explicit authentication for endpoints that require a human session.
 * @module
 */
import { createError, getHeader } from 'h3'
import type { H3Event } from 'h3'
import { logSecurityEvent } from '../log-security-event.utils.ts'

/**
 * Establish user identity from the sealed session.
 * @param event - Request to authenticate.
 * @throws H3Error if the request supplies an authorization header or lacks a user session.
 */
export async function requireUser(event: H3Event) {
  // A request presenting workflow credentials cannot fall back to a cookie.
  if (getHeader(event, 'authorization') !== undefined) {
    logSecurityEvent(event, 'viewer_authorization_header')
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
  const { user } = await requireUserSession(event)
  event.context.user = user
}
