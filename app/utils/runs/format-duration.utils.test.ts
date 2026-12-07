import { expect, test } from 'vitest'
import { formatDuration } from './format-duration.utils.ts'

test('formats whole seconds, including minute and hour boundaries after rounding', () => {
  expect(formatDuration(0)).toBe('0s')
  expect(formatDuration(59.6)).toBe('1m 0s')
  expect(formatDuration(3723)).toBe('1h 2m 3s')
})
