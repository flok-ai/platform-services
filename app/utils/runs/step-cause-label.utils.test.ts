import { expect, test } from 'vitest'
import { stepCauseLabel } from './step-cause-label.utils'

test('names each failure cause in plain words', () => {
  expect(stepCauseLabel('turn_limit_reached')).toBe('Turn limit reached')
  expect(stepCauseLabel('unclassified')).toBe('Unclassified')
})
