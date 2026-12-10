/**
 * Group a run's steps into the display stages shown as a progress row.
 * @module
 */
import { RUN_STATUSES } from '../enums/run-status.ts'
import { STEP_ROLES } from '../enums/step-role.ts'
import { WORKFLOW_STAGES, WORKFLOW_STAGE_STATUSES } from '../enums/workflow-stage.ts'

type StageName = (typeof WORKFLOW_STAGES)[keyof typeof WORKFLOW_STAGES]
type StageStatus = (typeof WORKFLOW_STAGE_STATUSES)[keyof typeof WORKFLOW_STAGE_STATUSES]

/** The step facts the list API carries: which role ran and how it ended (null until it has an outcome). */
export type StepSummary = {
  role: (typeof STEP_ROLES)[keyof typeof STEP_ROLES]
  status: typeof RUN_STATUSES.SUCCEEDED | typeof RUN_STATUSES.FAILED | null
}

/** One stage of the progress row. */
export type Stage = {
  stage: StageName
  status: StageStatus
}

const stepRolesByStage = {
  [WORKFLOW_STAGES.PLANNER]: [STEP_ROLES.PLANNER],
  [WORKFLOW_STAGES.CODER]: [STEP_ROLES.CODER],
  [WORKFLOW_STAGES.REVIEWER]: [STEP_ROLES.REVIEWER],
} as const

function stageStatus(steps: StepSummary[]): StageStatus {
  if (steps.length === 0) {
    return WORKFLOW_STAGE_STATUSES.PENDING
  }
  if (steps.some(step => step.status === RUN_STATUSES.FAILED)) {
    return WORKFLOW_STAGE_STATUSES.FAILED
  }
  if (steps.some(step => step.status === null)) {
    return WORKFLOW_STAGE_STATUSES.RUNNING
  }
  return WORKFLOW_STAGE_STATUSES.SUCCEEDED
}

/**
 * Derive the display stages of a run from its step summaries and pull request link.
 *
 * A stage with no reported step is pending, so the progress row shows it empty. Any failed step
 * fails its stage, a step with no outcome yet makes it running, and otherwise it succeeded. A
 * conditional fix step shares the coder role, so it belongs to the coder stage.
 * @param steps - Step summaries of the run in any order.
 * @param prUrl - The run's pull request URL, or null when it has none.
 * @returns Every stage in display order, each with its status.
 */
export function deriveStages(steps: StepSummary[], prUrl: string | null): Stage[] {
  return [
    ...Object.entries(stepRolesByStage).map(([stage, roles]) => ({
      stage: stage as StageName,
      status: stageStatus(steps.filter(step => (roles as readonly string[]).includes(step.role))),
    })),
    {
      stage: WORKFLOW_STAGES.PR_OPEN,
      status: prUrl === null ? WORKFLOW_STAGE_STATUSES.PENDING : WORKFLOW_STAGE_STATUSES.SUCCEEDED,
    },
  ]
}
