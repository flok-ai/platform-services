import { expect, test } from 'vitest'
import { formatPageRange } from './format-page-range.utils.ts'

test('describes the visible range and the total', () => {
  expect(formatPageRange(1, 10, 19)).toBe('Showing 1–10 of 19 runs')
  expect(formatPageRange(11, 19, 19)).toBe('Showing 11–19 of 19 runs')
})

test('uses the singular for one run', () => {
  expect(formatPageRange(1, 1, 1)).toBe('Showing 1 run')
})
