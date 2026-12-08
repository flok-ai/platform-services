/**
 * Establish one server-owned identity for protected API requests.
 * @module
 */
import { getHeader } from 'h3'
import type { H3Event } from 'h3'
import { requireWorkflowCaller } from './require-workflow-caller.ts'

/**
 * Verify the presented credential and set the request principal.
 * @param event - Protected request. Any Authorization header selects pod verification.
 * @throws If credential verification fails or Kubernetes authentication is unavailable.
 */
export async function requireAuthentication(event: H3Event): Promise<void> {
  if (getHeader(event, 'authorization') !== undefined) {
    const pod = await requireWorkflowCaller(event)
    event.context.principal = {
      kind: 'pod',
      pod,
    }
    return
  }
  const { user } = await requireUserSession(event)
  event.context.principal = {
    kind: 'human',
    user,
  }
}
