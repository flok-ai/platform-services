/**
 * Authorization for endpoints that require a verified workflow pod.
 * @module
 */
import { createError } from 'h3'
import type { H3Event } from 'h3'
import { logSecurityEvent } from '../log-security-event.utils.ts'

type PodPrincipal = Extract<H3Event['context']['principal'], { kind: 'pod' }>

/**
 * Require a pod principal established by authentication.
 * @param event - Request with its verified principal.
 * @throws H3Error if the request lacks a pod principal.
 */
export function requirePodPrincipal(event: H3Event): asserts event is H3Event & { context: { principal: PodPrincipal } } {
  if (event.context.principal?.kind !== 'pod') {
    logSecurityEvent(event, 'pod_principal_required')
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
}
