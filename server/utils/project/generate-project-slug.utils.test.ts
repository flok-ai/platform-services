import { expect, test } from 'vitest'
import { generatedProjectSlugSchema } from '../../../shared/utils/zod-schemas/project-write.schema.ts'
import { generateProjectSlug } from './generate-project-slug.utils.ts'

test('appends four random characters to the slugified name', () => {
  const slug = generateProjectSlug('AKS Architect')
  expect(slug).toMatch(/^aks-architect-[1-9a-hj-km-np-z]{4}$/)
  expect(generatedProjectSlugSchema.safeParse(slug).success).toBe(true)
})

test('produces different suffixes across calls', () => {
  const suffixes = new Set(Array.from({ length: 50 }, () => generateProjectSlug('Flok').slice(-4)))
  expect(suffixes.size).toBeGreaterThan(1)
})

test('never uses look-alike characters in the suffix', () => {
  for (let index = 0; index < 2000; index++) {
    expect(generateProjectSlug('Flok').slice(-4)).not.toMatch(/[0oil]/)
  }
})
