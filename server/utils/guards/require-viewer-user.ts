/**
 * Explicit session authentication for viewer APIs.
 * @module
 */
import { createError, getHeader } from 'h3'
import type { H3Event } from 'h3'
import { logSecurityEvent } from '../log-security-event.utils.ts'

/**
 * Establish viewer identity from the sealed session.
 * @param event - Viewer API request.
 * @throws H3Error if the request supplies an authorization header or lacks a user session.
 */
export async function requireViewerUser(event: H3Event) {
  // A request presenting workflow credentials cannot fall back to a cookie.
  if (getHeader(event, 'authorization') !== undefined) {
    logSecurityEvent(event, 'viewer_authorization_header')
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
  const { user } = await requireUserSession(event)
  event.context.viewerUser = user
}
