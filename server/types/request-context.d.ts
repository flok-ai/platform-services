import type { StepContext } from '#shared/types/artifact.ts'
import type { ArtifactRecord } from '#server/utils/artifact/repository.utils.ts'
import type { WorkflowCaller } from '#server/utils/guards/require-workflow-caller.ts'

/** Identity verified by the sealed session or Kubernetes pod authentication. */
export type RequestPrincipal
  = | {
    kind: 'human'
    user: Awaited<ReturnType<typeof requireUserSession>>['user']
  }
  | {
    kind: 'pod'
    pod: WorkflowCaller
  }

declare module 'h3' {
  interface H3EventContext {
    // Set only after requireAuthentication verifies the request credential.
    principal?: RequestPrincipal
    // Set only by the requireStepContext guard; never from HTTP input.
    step?: StepContext
    // Set only by the requireArtifactAccess guard, after authorizing the caller.
    artifact?: ArtifactRecord
  }
}

export {}
