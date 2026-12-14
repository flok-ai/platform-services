import { expect, test } from 'vitest'
import { stepRoutePath } from './step-route-path.utils.ts'

test('builds the overview and transcript URLs of a step', () => {
  expect(stepRoutePath('/p/r/runs/run-1', 'step-1', 'overview')).toBe('/p/r/runs/run-1/steps/step-1')
  expect(stepRoutePath('/p/r/runs/run-1', 'step-1', 'transcript')).toBe('/p/r/runs/run-1/steps/step-1/transcript')
})

test('encodes the step ID', () => {
  expect(stepRoutePath('/runs/x', 'a b', 'overview')).toBe('/runs/x/steps/a%20b')
})
