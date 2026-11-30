import { expect, test, vi } from 'vitest'
import { estimateStepCost } from './model-prices.utils.ts'

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  return {
    ...fs,
    readFileSync: (path: string, encoding: 'utf8') => path === 'server/config/model-prices.yaml'
      ? fs.readFileSync(path, encoding) + `
  anthropic/test-model:
    checked: 2026-11-30
    source: https://example.com/prices
    input: 2
    output: 10
    cacheRead: 0.2
    cacheWrite: 2.5
`
      : fs.readFileSync(path, encoding),
  }
})

test('charges cached input at the cache-read rate for a non-OpenAI gateway model', () => {
  expect(estimateStepCost('anthropic/test-model', {
    inputTokens: 1000,
    outputTokens: 0,
    cacheReadInputTokens: 500,
    cacheWriteInputTokens: null,
  })).toBe('0.0011')
})

const usageWithCacheWrites = {
  inputTokens: 1000,
  outputTokens: 100,
  cacheReadInputTokens: 300,
  cacheWriteInputTokens: 200,
}

test('charges cache writes at their surcharge rate once', () => {
  // (500 × 2 + 100 × 10 + 300 × 0.2 + 200 × 2.5) / 1,000,000
  expect(estimateStepCost('anthropic/test-model', usageWithCacheWrites)).toBe('0.00256')
})

test.each(['openai/gpt-5.2-codex', 'openai/gpt-5.3-codex'])('charges cache writes as standard input for %s', (model) => {
  // (700 × 1.75 + 100 × 14 + 300 × 0.175) / 1,000,000
  expect(estimateStepCost(model, usageWithCacheWrites)).toBe('0.0026775')
})
