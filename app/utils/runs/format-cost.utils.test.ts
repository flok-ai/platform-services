import { expect, test } from 'vitest'
import { formatCost } from './format-cost.utils.ts'

test('distinguishes zero from positive sub-cent costs', () => {
  expect(formatCost(0)).toBe('$0.00')
  expect(formatCost(0.005)).toBe('<$0.01')
  expect(formatCost(0.125)).toBe('$0.13')
})
