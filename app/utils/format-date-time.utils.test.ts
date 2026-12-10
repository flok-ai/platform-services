import { expect, test } from 'vitest'
import { formatDateTime } from './format-date-time.utils.ts'

test('formats an instant as an absolute UTC date and time', () => {
  expect(formatDateTime('2026-12-09T07:19:13.000Z')).toBe('Dec 9, 2026, 07:19 UTC')
  expect(formatDateTime('2026-01-02T23:05:00Z')).toBe('Jan 2, 2026, 23:05 UTC')
})
