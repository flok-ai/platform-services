import { expect, test } from 'vitest'
import { asObject } from './as-object.utils.ts'

test('returns the original decoded object', () => {
  const block = { type: 'text' }
  expect(asObject(block)).toBe(block)
})

test('omits arrays, null, and scalar values', () => {
  expect(asObject([])).toBeUndefined()
  expect(asObject(null)).toBeUndefined()
  expect(asObject(undefined)).toBeUndefined()
  expect(asObject('text')).toBeUndefined()
  expect(asObject(0)).toBeUndefined()
  expect(asObject(false)).toBeUndefined()
})
