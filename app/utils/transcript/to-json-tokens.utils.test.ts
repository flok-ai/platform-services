import { expect, test } from 'vitest'
import { toJsonTokens } from './to-json-tokens.utils.ts'

test('highlights JSON keys, strings, numbers, and literals', () => {
  const key = 'escaped"key'
  const value = 'null: "true"\\\n<script>'
  const tokens = toJsonTokens({
    [key]: value,
    number: -1.2e+25,
    flags: [
      true,
      false,
      null,
    ],
  })

  expect(tokens.flatMap(token => token.kind ? [[token.kind, token.text]] : [])).toEqual([
    ['key', JSON.stringify(key)],
    ['string', JSON.stringify(value)],
    ['key', '"number"'],
    ['number', '-1.2e+25'],
    ['key', '"flags"'],
    ['literal', 'true'],
    ['literal', 'false'],
    ['literal', 'null'],
  ])
})

test('preserves pretty-printed whitespace, punctuation, and long tool output', () => {
  const value = {
    text: 'line 1\n' + 'x'.repeat(54_000),
    nested: [{ empty: {} }],
  }
  expect(toJsonTokens(value).map(token => token.text).join('')).toBe(JSON.stringify(value, null, 2))
})

test('handles scalar JSON, empty containers, and missing values', () => {
  expect(toJsonTokens('a:b')).toEqual([
    {
      text: '"a:b"',
      kind: 'string',
    },
  ])
  expect(toJsonTokens([])).toEqual([{ text: '[]' }])
  expect(toJsonTokens(undefined)).toEqual([])
})
