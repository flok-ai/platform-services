import { expect, test } from 'vitest'
import { toolOutput } from './tool-output.utils.ts'

test('reads text and structured blocks from both Goose result formats', () => {
  const content = [
    {
      type: 'text',
      text: 'first',
    },
    {
      type: 'text',
      text: 'second',
    },
    { type: 'resource' },
  ]
  const output = 'first\n\nsecond\n\n{\n  "type": "resource"\n}'
  expect(toolOutput({ value: content })).toBe(output)
  expect(toolOutput({ value: { content } })).toBe(output)
})

test('displays the failure message and handles missing output', () => {
  expect(toolOutput({
    status: 'error',
    error: 'Tool failed',
  })).toBe('Tool failed')
  expect(toolOutput({ value: 'plain result' })).toBe('plain result')
  expect(toolOutput(undefined)).toBe('')
})
