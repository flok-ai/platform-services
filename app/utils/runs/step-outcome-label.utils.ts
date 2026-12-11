/**
 * Name a step's reported outcome for display.
 * @module
 */
import { RUN_STATUSES } from '#shared/enums/run-status'

/**
 * Word a step's outcome the way the step panel does, so every view of a step agrees.
 * @param status - The step's reported status, or null when the step has not reported one.
 * @returns "Completed", "Failed" or "Not reported".
 */
export function stepOutcomeLabel(status: typeof RUN_STATUSES.SUCCEEDED | typeof RUN_STATUSES.FAILED | null): string {
  if (status === RUN_STATUSES.SUCCEEDED) {
    return 'Completed'
  }
  return status === RUN_STATUSES.FAILED ? 'Failed' : 'Not reported'
}
