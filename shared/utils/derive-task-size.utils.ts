import { TASK_SIZES } from '../enums/task-size.ts'

// Use the planner's validated minute estimate to assign a consistent size across models.
export function deriveTaskSize(estimatedMinutes: number) {
  if (estimatedMinutes < 15) {
    return TASK_SIZES.TRIVIAL
  }
  if (estimatedMinutes < 60) {
    return TASK_SIZES.SMALL
  }
  if (estimatedMinutes < 240) {
    return TASK_SIZES.MEDIUM
  }
  if (estimatedMinutes < 960) {
    return TASK_SIZES.LARGE
  }
  return TASK_SIZES.X_LARGE
}
