// Stages are a logical grouping for the UI, not stored data and not API fields. A stage collects
// the steps that belong together so a run can be shown as a short progress row; the API only
// carries steps. For example the coder stage covers both the coder step and its conditional fix.
// The order below is the display order.
export const WORKFLOW_STAGES = {
  PLANNER: 'planner',
  CODER: 'coder',
  REVIEWER: 'reviewer',
  // Not a step: derived from the run's pull request link.
  PR_OPEN: 'pr_open',
} as const

// Progress of a stage, derived for display only. 'pending' means nothing has reported yet.
export const WORKFLOW_STAGE_STATUSES = {
  PENDING: 'pending',
  RUNNING: 'running',
  SUCCEEDED: 'succeeded',
  FAILED: 'failed',
} as const
