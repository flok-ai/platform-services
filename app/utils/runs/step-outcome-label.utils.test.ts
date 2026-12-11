import { expect, test } from 'vitest'
import { RUN_STATUSES } from '#shared/enums/run-status'
import { stepOutcomeLabel } from './step-outcome-label.utils.ts'

test('words each step outcome', () => {
  expect(stepOutcomeLabel(RUN_STATUSES.SUCCEEDED)).toBe('Completed')
  expect(stepOutcomeLabel(RUN_STATUSES.FAILED)).toBe('Failed')
  expect(stepOutcomeLabel(null)).toBe('Not reported')
})
