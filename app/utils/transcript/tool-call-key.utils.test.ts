import { expect, test } from 'vitest'
import { toolCallKey } from './tool-call-key.utils.ts'

test('keys differ when any position differs', () => {
  const keys = new Set([
    toolCallKey(1, 2, 3),
    toolCallKey(1, 3, 2),
    toolCallKey(2, 1, 3),
    toolCallKey(11, 2, 3),
  ])
  expect(keys.size).toBe(4)
})
