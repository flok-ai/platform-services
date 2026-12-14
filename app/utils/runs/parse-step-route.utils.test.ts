import { expect, test } from 'vitest'
import { parseStepRoute } from './parse-step-route.utils.ts'

test('selects no step for the run URL itself', () => {
  expect(parseStepRoute([])).toEqual({ tab: 'overview' })
  expect(parseStepRoute(undefined)).toEqual({ tab: 'overview' })
  expect(parseStepRoute('')).toEqual({ tab: 'overview' })
})

test('selects a step on its overview or transcript tab', () => {
  expect(parseStepRoute(['steps', 'ABC'])).toEqual({
    stepId: 'abc',
    tab: 'overview',
  })
  expect(parseStepRoute([
    'steps',
    'abc',
    'transcript',
  ])).toEqual({
    stepId: 'abc',
    tab: 'transcript',
  })
})

test('rejects any other path', () => {
  expect(parseStepRoute(['steps'])).toBeUndefined()
  expect(parseStepRoute(['step', 'abc'])).toBeUndefined()
  expect(parseStepRoute([
    'steps',
    'abc',
    'overview',
  ])).toBeUndefined()
  expect(parseStepRoute([
    'steps',
    'abc',
    'transcript',
    'more',
  ])).toBeUndefined()
  expect(parseStepRoute('nonsense')).toBeUndefined()
})
