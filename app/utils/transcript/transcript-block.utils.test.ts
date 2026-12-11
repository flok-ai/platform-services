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

test('times a tool call from its message to its result', () => {
  const call = {
    type: 'toolRequest',
    id: 'slow',
    toolCall: {
      value: {
        name: 'shell',
        arguments: { command: 'sleep 5' },
      },
    },
  }
  const response = {
    type: 'toolResponse',
    id: 'slow',
    created: 1015,
    toolResult: { value: [] },
  }
  expect(transcriptBlock(call, new Set(['slow']), new Map([['slow', response]]), 1000)).toMatchObject({
    createdAt: 1000,
    completedAt: 1015,
    durationSeconds: 15,
  })
  expect(transcriptBlock(call, new Set(['slow']), new Map([['slow', response]]))).toMatchObject({
    durationSeconds: undefined,
  })
})

test('notes thinking without its signature or text', () => {
  const thinking = {
    type: 'thinking',
    thinking: '',
    signature: 'opaque',
  }
  expect(transcriptBlock(thinking, new Set(), new Map(), 5)).toEqual({
    kind: 'thinking',
    createdAt: 5,
  })
  expect(transcriptBlock({
    type: 'redactedThinking',
    data: 'x',
  }, new Set(), new Map())).toEqual({ kind: 'thinking' })
})
