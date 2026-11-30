import { expect, test } from 'vitest'
import { stepReportRequestSchema } from './step-report.schema.ts'

const report = {
  startedAt: '2026-11-30T10:00:00.001001Z',
  finishedAt: '2026-11-30T10:00:00.0010010Z',
  exitCode: 255,
  usage: {
    inputTokens: 0,
    outputTokens: null,
    cacheReadInputTokens: 0,
    cacheWriteInputTokens: null,
  },
}

test('accepts UTC timestamps at the same instant and nullable usage', () => {
  expect(stepReportRequestSchema.safeParse(report).success).toBe(true)
  expect(stepReportRequestSchema.safeParse({
    ...report,
    usage: null,
  }).success).toBe(true)
})

test.each([
  { finishedAt: '2026-11-30T10:00:00.001Z' },
  { finishedAt: '2026-11-30T11:00:00+01:00' },
  { exitCode: 256 },
  { exitCode: -1 },
  { exitCode: 0.5 },
  { model: 'claimed-model' },
  { stepId: 'another-step' },
  {
    usage: {
      ...report.usage,
      inputTokens: -1,
    },
  },
  {
    usage: {
      ...report.usage,
      inputTokens: 1.5,
    },
  },
  {
    usage: {
      ...report.usage,
      inputTokens: 2147483648,
    },
  },
  {
    usage: {
      ...report.usage,
      totalTokens: 10,
    },
  },
])('rejects invalid or unknown input %j', (changes) => {
  expect(stepReportRequestSchema.safeParse({
    ...report,
    ...changes,
  }).success).toBe(false)
})
