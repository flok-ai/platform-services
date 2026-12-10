import { expect, test } from 'vitest'
import { projectSlugSchema } from './project-read.schema.ts'

test.each([
  'flok',
  'aks-architect',
  'project-2',
  '2026',
])('accepts the slug %s', (slug) => {
  expect(projectSlugSchema.safeParse(slug).success).toBe(true)
})

test.each([
  'all',
  'Flok',
  'two--hyphens',
  '-leading',
  'trailing-',
  'has space',
  'a/b',
  '',
])('rejects the slug "%s"', (slug) => {
  expect(projectSlugSchema.safeParse(slug).success).toBe(false)
})
