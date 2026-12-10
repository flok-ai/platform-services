import { expect, test } from 'vitest'
import { turnCapsByStep } from './step-turn-caps.utils'

const caps = {
  'planner': 60,
  'coder': 150,
  'reviewer': 50,
  'coder-fix': 100,
}

test('gives a second coder step the coder-fix cap', () => {
  const steps = [
    {
      id: 'a',
      role: 'planner',
    },
    {
      id: 'b',
      role: 'coder',
    },
    {
      id: 'c',
      role: 'reviewer',
    },
    {
      id: 'd',
      role: 'coder',
    },
  ]
  expect([...turnCapsByStep(steps, caps)]).toEqual([
    ['a', 60],
    ['b', 150],
    ['c', 50],
    ['d', 100],
  ])
})

test('maps steps to undefined when the run has no caps', () => {
  expect(turnCapsByStep([
    {
      id: 'a',
      role: 'planner',
    },
  ], null).get('a')).toBeUndefined()
})
