/**
 * Explicit authentication for workflow pods calling Platform Services.
 * @module
 */
import { createError, getHeader } from 'h3'
import type { H3Event } from 'h3'
import { stepRoleSchema } from '../../../shared/utils/zod-schemas/run.schema.ts'
import type { StepRole } from '../../../shared/utils/zod-schemas/run.schema.ts'
import { createKubernetesAdapters, KubernetesDependencyError } from '../auth/kubernetes-adapters.utils.ts'
import { logSecurityEvent } from '../log-security-event.utils.ts'

/** Role and Workflow ownership established by reviewing a pod-bound token. */
export interface WorkflowCaller {
  role: StepRole | 'foreman' | 'run-reporter'
  workflowUid: string
  nodeId?: string
  model: string | null
  agentImage: string | null
  agentImageId: string | null
}

/**
 * Review the caller token and match the reviewed identity against the live pod.
 * @param event - Request presenting the projected token.
 * @returns Authenticated role, Workflow UID and optional Argo node ID.
 * @throws H3Error for rejected credentials or unavailable Kubernetes authentication.
 */
export async function requireWorkflowCaller(event: H3Event): Promise<WorkflowCaller> {
  const token = /^Bearer +([A-Za-z0-9\-._~+/]+=*)$/i.exec(getHeader(event, 'authorization') ?? '')?.[1]
  if (!token) {
    logSecurityEvent(event, 'missing_or_malformed_credentials')
    throw createError({
      statusCode: 401,
      message: 'Unauthorized',
    })
  }
  try {
    const { tokenValidator, podLookup } = createKubernetesAdapters('platform-services')
    const identity = await tokenValidator(token)
    if (!identity.authenticated || !identity.audienceMatches) {
      logSecurityEvent(event, 'invalid_token_review')
      throw createError({
        statusCode: 401,
        message: 'Unauthorized',
      })
    }
    const { serviceAccount } = identity
    const role = serviceAccount === 'foreman' || serviceAccount === 'run-reporter'
      ? serviceAccount
      : stepRoleSchema.safeParse(identity.serviceAccount).data
    if (identity.namespace !== 'agents' || !role) {
      logSecurityEvent(event, 'invalid_workflow_role')
      throw createError({
        statusCode: 403,
        message: 'Forbidden',
      })
    }
    const pod = await podLookup({
      namespace: identity.namespace,
      podName: identity.podName,
    })
    if (pod.uid !== identity.podUid || pod.serviceAccount !== role || !pod.workflowUid) {
      logSecurityEvent(event, 'invalid_workflow_pod')
      throw createError({
        statusCode: 403,
        message: 'Forbidden',
      })
    }
    return {
      role,
      workflowUid: pod.workflowUid,
      nodeId: pod.annotations['workflows.argoproj.io/node-id'],
      model: pod.annotations['flok-ai.com/model']?.trim() || null,
      agentImage: pod.annotations['flok-ai.com/agent-image']?.trim() || null,
      agentImageId: pod.agentImageId,
    }
  } catch (error) {
    if (error instanceof KubernetesDependencyError) {
      throw createError({
        statusCode: 503,
        message: 'Kubernetes authentication unavailable',
      })
    }
    throw error
  }
}
