import { expect, test } from 'vitest'
import { slugify } from './slugify.utils.ts'

test.each([
  ['AKS Architect', 'aks-architect'],
  ['  Flok  ', 'flok'],
  ['Café Münster', 'cafe-munster'],
  ['a__b..c', 'a-b-c'],
  ['Project 2', 'project-2'],
  ['日本', ''],
  ['---', ''],
  ['', ''],
])('slugifies %j to %j', (text, expected) => {
  expect(slugify(text)).toBe(expected)
})
