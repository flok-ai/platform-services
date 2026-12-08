/**
 * Authorization for endpoints that require a verified human principal.
 * @module
 */
import { createError } from 'h3'
import type { H3Event } from 'h3'
import { logSecurityEvent } from '../log-security-event.utils.ts'

/**
 * Require a human principal established by authentication.
 * @param event - Request with its verified principal.
 * @throws H3Error if the request lacks a human principal.
 */
export function requireUser(event: H3Event) {
  if (event.context.principal?.kind !== 'human') {
    logSecurityEvent(event, 'human_principal_required')
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
}
