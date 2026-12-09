/**
 * Establish server-owned artifact context for an authenticated workflow pod.
 * @module
 */
import { STEP_ROLES } from '../../../shared/enums/step-role.ts'
import { createError } from 'h3'
import type { H3Event } from 'h3'
import { useDB } from '../../db/use-db.ts'
import { readStepContext } from '../artifact/context.utils.ts'
import { findOrCreateStep } from '../run/repository.utils.ts'
import { logSecurityEvent } from '../log-security-event.utils.ts'
import { requirePodPrincipal } from './require-pod-principal.ts'

/**
 * Require an eligible pod principal and resolve its role-derived artifact bindings.
 * @param event - Request with its verified principal.
 * @returns Resolves after setting the validated step context.
 * @throws H3Error when the caller cannot establish a step in its Workflow.
 */
export async function requireStepContext(event: H3Event) {
  delete event.context.step
  requirePodPrincipal(event)
  const {
    role, workflowUid, nodeId, model, agentImage, agentImageId,
  } = event.context.principal.pod
  function reject(reason: string): never {
    logSecurityEvent(event, reason)
    throw createError({
      statusCode: 403,
      message: 'Forbidden',
    })
  }
  if (role === 'foreman' || role === 'run-reporter' || !nodeId?.trim()) {
    reject('invalid_step_pod')
  }
  const record = await findOrCreateStep(useDB(), workflowUid, nodeId, role)
  if (!record) {
    reject('run_or_step_not_found')
  }
  const { step, planner } = record
  const plan = planner
    ? [
      {
        runId: step.runId,
        producerStepId: planner.id,
        name: 'plan',
      },
    ]
    : []
  const context = readStepContext({
    step: {
      runId: step.runId,
      stepId: step.id,
      role,
      model,
      agentImage,
      agentImageId,
      inputs: role === STEP_ROLES.PLANNER ? [] : plan,
      outputs: role === STEP_ROLES.PLANNER ? plan : [],
    },
  })
  if (!context.ok) {
    reject('invalid_step_context')
  }
  event.context.step = context.value
}
