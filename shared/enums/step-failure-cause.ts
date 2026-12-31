export const STOP_SIGNALS = {
  CREDITS_EXHAUSTED: 'credits_exhausted',
  AUTH_FAILED: 'auth_failed',
  TURN_LIMIT_REACHED: 'turn_limit_reached',
  CONTEXT_EXCEEDED: 'context_exceeded',
} as const

export const STEP_FAILURE_CAUSES = {
  PRECONDITION_FAILED: 'precondition_failed',
  TIMED_OUT: 'timed_out',
  UPSTREAM_UNAVAILABLE: 'upstream_unavailable',
  ...STOP_SIGNALS,
  UNCLASSIFIED: 'unclassified',
} as const
