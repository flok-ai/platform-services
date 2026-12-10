import { expect, test } from 'vitest'
import { formatRelativeTime } from './format-relative-time.utils.ts'

const now = Date.parse('2026-12-10T12:00:00Z')

test.each([
  ['2026-12-10T11:59:30Z', 'just now'],
  ['2026-12-10T12:05:00Z', 'just now'],
  ['2026-12-10T11:57:00Z', '3 minutes ago'],
  ['2026-12-10T09:00:00Z', '3 hours ago'],
  ['2026-12-08T12:00:00Z', '2 days ago'],
  ['2026-12-09T12:00:00Z', 'yesterday'],
  ['2026-10-01T12:00:00Z', '2 months ago'],
  ['2024-12-10T12:00:00Z', '2 years ago'],
])('describes %s as %s', (iso, expected) => {
  expect(formatRelativeTime(iso, now)).toBe(expected)
})
