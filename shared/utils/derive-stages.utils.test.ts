import { expect, test } from 'vitest'
import { deriveStages } from './derive-stages.utils.ts'
import type { StepSummary } from './derive-stages.utils.ts'

const statuses = (steps: StepSummary[], prUrl: string | null = null) => deriveStages(steps, prUrl).map(stage => [stage.stage, stage.status])

test('shows every stage pending for a run without steps', () => {
  expect(statuses([])).toEqual([
    ['planner', 'pending'],
    ['coder', 'pending'],
    ['reviewer', 'pending'],
    ['pr_open', 'pending'],
  ])
})

test('marks finished stages succeeded and later stages pending', () => {
  expect(statuses([
    {
      role: 'planner',
      status: 'Succeeded',
    },
    {
      role: 'coder',
      status: 'Succeeded',
    },
  ])).toEqual([
    ['planner', 'succeeded'],
    ['coder', 'succeeded'],
    ['reviewer', 'pending'],
    ['pr_open', 'pending'],
  ])
})

test('reports where a run failed and leaves the later stages empty', () => {
  expect(statuses([
    {
      role: 'planner',
      status: 'Succeeded',
    },
    {
      role: 'coder',
      status: 'Failed',
    },
  ])).toEqual([
    ['planner', 'succeeded'],
    ['coder', 'failed'],
    ['reviewer', 'pending'],
    ['pr_open', 'pending'],
  ])
})

test('treats a step without an outcome as running', () => {
  expect(statuses([
    {
      role: 'planner',
      status: null,
    },
  ])[0]).toEqual(['planner', 'running'])
})

test('groups a coder fix step into the coder stage and lets any failure win', () => {
  const fixFailed = statuses([
    {
      role: 'coder',
      status: 'Succeeded',
    },
    {
      role: 'coder',
      status: 'Failed',
    },
  ])
  expect(fixFailed[1]).toEqual(['coder', 'failed'])
  const fixDone = statuses([
    {
      role: 'coder',
      status: 'Succeeded',
    },
    {
      role: 'coder',
      status: 'Succeeded',
    },
  ])
  expect(fixDone[1]).toEqual(['coder', 'succeeded'])
})

test('opens the PR stage from the pull request link, not from a step', () => {
  expect(statuses([], 'https://github.com/org/repo/pull/7')[3]).toEqual(['pr_open', 'succeeded'])
})

test('ignores step order', () => {
  expect(statuses([
    {
      role: 'reviewer',
      status: 'Succeeded',
    },
    {
      role: 'planner',
      status: 'Succeeded',
    },
  ])).toEqual([
    ['planner', 'succeeded'],
    ['coder', 'pending'],
    ['reviewer', 'succeeded'],
    ['pr_open', 'pending'],
  ])
})
