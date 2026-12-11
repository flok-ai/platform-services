import { expect, test } from 'vitest'
import { transcriptBlock } from './transcript-block.utils.ts'

test('matches a tool call by ID and displays a failed MCP result', () => {
  const call = {
    type: 'toolRequest',
    id: 'check',
    toolCall: {
      value: {
        name: 'Check',
        arguments: { path: 'example.ts' },
      },
    },
  }
  const response = {
    type: 'toolResponse',
    id: 'check',
    toolResult: {
      value: {
        isError: true,
        content: [
          {
            type: 'text',
            text: 'Failed',
          },
        ],
      },
    },
  }
  const calls = new Set(['check'])
  const results = new Map([['check', response]])

  expect(transcriptBlock(call, calls, results)).toEqual({
    kind: 'tool',
    name: 'Check',
    title: 'Check',
    input: '{\n  "path": "example.ts"\n}',
    output: 'Failed',
    failed: true,
  })
  expect(transcriptBlock(response, calls, results)).toBeUndefined()
  expect(transcriptBlock(call, calls, new Map())).toMatchObject({
    kind: 'tool',
    output: undefined,
  })
  expect(transcriptBlock(response, new Set(), results)).toMatchObject({
    name: 'Unpaired tool result',
    output: 'Failed',
  })
})

test('preserves text and formats unfamiliar content as JSON', () => {
  const calls = new Set<string>()
  const results = new Map<string, Record<string, unknown>>()
  expect(transcriptBlock({
    type: 'text',
    text: 'Hello',
  }, calls, results)).toEqual({
    kind: 'text',
    text: 'Hello',
  })
  expect(transcriptBlock({ type: 'resource' }, calls, results)).toEqual({
    kind: 'text',
    text: '{\n  "type": "resource"\n}',
  })
})

test('keeps the shell command of a shell call', () => {
  const call = {
    type: 'toolRequest',
    id: 'sh',
    toolCall: {
      value: {
        name: 'shell',
        arguments: { command: 'cd /app && ls' },
      },
    },
  }
  expect(transcriptBlock(call, new Set(['sh']), new Map())).toMatchObject({
    kind: 'tool',
    title: 'Ran bash',
    command: 'cd /app && ls',
  })
})
