/**
 * Name the reason a step failed for display.
 * @module
 */
import { STEP_FAILURE_CAUSES } from '../../../shared/enums/step-failure-cause.ts'
import type { StepFailureCause } from '../../../shared/utils/zod-schemas/step-report.schema.ts'

const labels = {
  [STEP_FAILURE_CAUSES.PRECONDITION_FAILED]: 'Precondition failed',
  [STEP_FAILURE_CAUSES.TIMED_OUT]: 'Timed out',
  [STEP_FAILURE_CAUSES.UPSTREAM_UNAVAILABLE]: 'Upstream service temporarily unavailable',
  [STEP_FAILURE_CAUSES.CREDITS_EXHAUSTED]: 'Credits exhausted',
  [STEP_FAILURE_CAUSES.AUTH_FAILED]: 'Authentication failed',
  [STEP_FAILURE_CAUSES.TURN_LIMIT_REACHED]: 'Turn limit reached',
  [STEP_FAILURE_CAUSES.CONTEXT_EXCEEDED]: 'Context limit exceeded',
  [STEP_FAILURE_CAUSES.UNCLASSIFIED]: 'Unclassified',
} satisfies Record<StepFailureCause, string>

/**
 * Turn a stored failure cause into a short sentence-case label.
 * @param cause - The failure cause reported for the step.
 * @returns A label such as "Turn limit reached".
 */
export function stepCauseLabel(cause: StepFailureCause): string {
  return labels[cause]
}
