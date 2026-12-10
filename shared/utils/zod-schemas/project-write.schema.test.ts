import { expect, test } from 'vitest'
import { createProjectRequestSchema, generatedProjectSlugSchema } from './project-write.schema.ts'

test('accepts a name with an optional or null description', () => {
  expect(createProjectRequestSchema.safeParse({ name: 'AKS Architect' }).success).toBe(true)
  expect(createProjectRequestSchema.safeParse({
    name: 'Flok',
    description: null,
  }).success).toBe(true)
  expect(createProjectRequestSchema.safeParse({
    name: 'Flok',
    description: 'Agentic delivery',
  }).success).toBe(true)
})

test.each([
  {},
  { name: '' },
  { name: ' Flok' },
  { name: 'Flok ' },
  { name: 'Two\nlines' },
  { name: '日本' },
  { name: '!!!' },
  { name: 'x'.repeat(101) },
  {
    name: 'Flok',
    slug: 'flok-abcd',
  },
  {
    name: 'Flok',
    description: '',
  },
])('rejects %j', (input) => {
  expect(createProjectRequestSchema.safeParse(input).success).toBe(false)
})

test.each(['flok-3fa9', 'aks-architect-0000'])('accepts the generated slug %s', (slug) => {
  expect(generatedProjectSlugSchema.safeParse(slug).success).toBe(true)
})

test.each([
  'flok',
  'flok-3fa',
  'Flok-3fa9',
  'flok-3fa9x',
  '-3fa9',
])('rejects the slug %s', (slug) => {
  expect(generatedProjectSlugSchema.safeParse(slug).success).toBe(false)
})
