import { expect, test } from 'vitest'
import { formatCost, formatCostUsd } from './format-cost.utils.ts'

test('distinguishes zero from positive sub-cent costs', () => {
  expect(formatCost(0)).toBe('$0.00')
  expect(formatCost(0.005)).toBe('<$0.01')
  expect(formatCost(0.125)).toBe('$0.13')
})

test('formats a cost with a trailing currency code', () => {
  expect(formatCostUsd(0.14)).toBe('0.14 USD')
  expect(formatCostUsd(0)).toBe('0.00 USD')
  expect(formatCostUsd(0.005)).toBe('<0.01 USD')
})
