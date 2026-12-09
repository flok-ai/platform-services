// Agent steps in the initial-release workflow, including the conditional fix.
export const WORKFLOW_STEP_ORDER = [
  'planner',
  'coder',
  'reviewer',
  'coder-fix',
] as const
