/**
 * Order configured turn caps for display in run details.
 * @module
 */
import { WORKFLOW_STEP_ORDER } from '../../../shared/enums/workflow-step-order.ts'

const stepRanks = new Map<string, number>(WORKFLOW_STEP_ORDER.map((step, index) => [step, index]))
const unknownStepRank = WORKFLOW_STEP_ORDER.length

/**
 * Sort known steps in workflow order and other steps alphabetically after them.
 * @param caps - Configured caps from the run, or null when unavailable.
 * @returns Step and cap pairs, or an empty list when there are no caps to display.
 */
export function orderTurnCaps(caps: Record<string, number> | null) {
  return Object.entries(caps ?? {}).sort(([left], [right]) => {
    const leftRank = stepRanks.get(left) ?? unknownStepRank
    const rightRank = stepRanks.get(right) ?? unknownStepRank
    return leftRank - rightRank || left.localeCompare(right, 'en')
  })
}
