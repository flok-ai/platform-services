// Preserve Argo workflow phase values in PascalCase as an exception to the snake_case convention.
export const RUN_STATUSES = {
  SUCCEEDED: 'Succeeded',
  FAILED: 'Failed',
  ERROR: 'Error',
} as const
