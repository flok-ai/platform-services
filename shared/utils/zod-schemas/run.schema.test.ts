import { expect, test } from 'vitest'
import { createRunRequestSchema, createRunResponseSchema, runReportRequestSchema } from './run.schema.ts'

const registration = {
  workflowType: 'initial-release',
  repository: 'flok-ai/platform-services',
  issueNumber: 69,
  stepModels: {
    planner: 'example-model',
    coder: 'example-model',
  },
}

test('accepts registration metadata and excludes client-supplied identity', () => {
  expect(createRunRequestSchema.parse(registration)).toEqual(registration)
  expect(createRunRequestSchema.safeParse({
    ...registration,
    workflowUid: 'client-value',
  }).success).toBe(false)
  expect(createRunRequestSchema.safeParse({
    ...registration,
    repository: 'unscoped',
  }).success).toBe(false)
  expect(createRunRequestSchema.safeParse({
    ...registration,
    issueNumber: '69',
  }).success).toBe(false)
})

test('returns only the run ID', () => {
  const response = { runId: '10000000-0000-4000-8000-000000000001' }
  expect(createRunResponseSchema.parse(response)).toEqual(response)
  expect(createRunResponseSchema.safeParse({
    ...response,
    steps: {},
  }).success).toBe(false)
})

const failure = {
  displayName: 'coder',
  templateName: 'coder',
  phase: 'Failed',
  message: 'Error (exit code 1)',
  podName: 'coder-pod',
  finishedAt: null,
}
const report = {
  status: 'Failed',
  durationSeconds: 734.2,
  prUrl: null,
  failures: [failure],
}

test('accepts Argo failure entries with UTC finish times or null', () => {
  expect(runReportRequestSchema.parse(report)).toEqual(report)
  expect(runReportRequestSchema.safeParse({
    ...report,
    failures: [
      {
        ...failure,
        finishedAt: '2026-11-30T10:12:03Z',
      },
    ],
  }).success).toBe(true)
})

test.each([
  { status: 'Running' },
  { durationSeconds: '734.2' },
  { durationSeconds: 1000000000 },
  { prUrl: 'https://github.com/flok-ai/platform-services/issues/57' },
  { prUrl: 'https://github.com/flok-ai/platform-services/pull/57?foo=bar' },
  { failures: Array.from({ length: 51 }, () => failure) },
  {
    failures: [
      {
        ...failure,
        message: 'x'.repeat(2001),
      },
    ],
  },
  {
    failures: [
      {
        ...failure,
        finishedAt: '2026-11-30',
      },
    ],
  },
  {
    failures: [
      {
        ...failure,
        nodeId: 'client-value',
      },
    ],
  },
  { runId: 'client-value' },
])('rejects invalid run report fields %j', (invalid) => {
  expect(runReportRequestSchema.safeParse({
    ...report,
    ...invalid,
  }).success).toBe(false)
})
