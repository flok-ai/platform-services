export const STOP_SIGNAL = {
  CREDITS_EXHAUSTED: 'credits_exhausted',
  AUTH_FAILED: 'auth_failed',
  TURN_LIMIT_REACHED: 'turn_limit_reached',
  CONTEXT_EXCEEDED: 'context_exceeded',
} as const

export const STEP_FAILURE_CAUSE = {
  PRECONDITION_FAILED: 'precondition_failed',
  TIMED_OUT: 'timed_out',
  ...STOP_SIGNAL,
  UNCLASSIFIED: 'unclassified',
} as const
