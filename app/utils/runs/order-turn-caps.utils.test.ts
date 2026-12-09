import { expect, test } from 'vitest'
import { orderTurnCaps } from './order-turn-caps.utils.ts'

test('orders configured caps by workflow step', () => {
  expect(orderTurnCaps({
    'coder': 150,
    'planner': 2,
    'reviewer': 50,
    'coder-fix': 100,
  })).toEqual([
    ['planner', 2],
    ['coder', 150],
    ['reviewer', 50],
    ['coder-fix', 100],
  ])
})

test('puts unrecognized steps in alphabetical order after configured known steps', () => {
  expect(orderTurnCaps({
    verify: 10,
    reviewer: 50,
    deploy: 20,
  })).toEqual([
    ['reviewer', 50],
    ['deploy', 20],
    ['verify', 10],
  ])
})

test.each([null, {}])('returns no entries when caps are %j', (caps) => {
  expect(orderTurnCaps(caps)).toEqual([])
})
