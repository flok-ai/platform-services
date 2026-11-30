import { expect, test, vi } from 'vitest'
import { estimateStepCost } from './model-prices.utils.ts'

vi.mock('node:fs', async (importOriginal) => {
  const fs = await importOriginal<typeof import('node:fs')>()
  return {
    ...fs,
    readFileSync: (path: string, encoding: 'utf8') => path === 'server/config/model-prices.yaml'
      ? `models:
  anthropic/test-model:
    checked: 2026-11-30
    source: https://example.com/prices
    input: 2
    output: 10
    cacheRead: 0.2
    cacheWrite: 0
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
