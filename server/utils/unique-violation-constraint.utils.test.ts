import { expect, test } from 'vitest'
import { uniqueViolationConstraint } from './unique-violation-constraint.utils.ts'

test('names the constraint of a unique violation', () => {
  expect(uniqueViolationConstraint({
    code: '23505',
    constraint: 'projects_name_unique',
  })).toBe('projects_name_unique')
})

test('finds the driver error behind a wrapper', () => {
  expect(uniqueViolationConstraint(new Error('query failed', {
    cause: {
      code: '23505',
      constraint: 'projects_slug_unique',
    },
  }))).toBe('projects_slug_unique')
})

test.each([
  { code: '23502' },
  new Error('boom'),
  'text',
  undefined,
  null,
])('ignores %j', (error) => {
  expect(uniqueViolationConstraint(error)).toBeUndefined()
})
