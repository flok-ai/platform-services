import { expect, test } from 'vitest'
import { createRunRequestSchema, createRunResponseSchema } from './run.schema.ts'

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
