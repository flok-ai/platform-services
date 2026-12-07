import { expect, test } from 'vitest'
import { highlightJson } from './highlight-json.utils.ts'

test('highlights JSON keys and strings for both color schemes', async () => {
  const tokens = (await highlightJson('{"key":"value"}')).flat()
  const key = tokens.find(token => token.content === '"key"')
  const value = tokens.find(token => token.content === '"value"')

  expect(key?.htmlStyle).toMatchObject({ color: expect.stringContaining('light-dark(') })
  expect(value?.htmlStyle).toMatchObject({ color: expect.stringContaining('light-dark(') })
  expect(key?.htmlStyle).not.toEqual(value?.htmlStyle)
})

test('preserves pretty-printed JSON and long tool output as text', async () => {
  const source = JSON.stringify({
    text: '<script>\n' + 'x'.repeat(54_000),
    nested: [{ empty: {} }],
  }, null, 2)
  const lines = await highlightJson(source)

  expect(lines.map(line => line.map(token => token.content).join('')).join('\n')).toBe(source)
})
