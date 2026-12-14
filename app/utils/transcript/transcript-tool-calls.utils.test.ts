import { expect, test } from 'vitest'
import { toolCallKey } from './tool-call-key.utils.ts'
import { transcriptMessages } from './transcript-messages.utils.ts'
import { transcriptToolCalls } from './transcript-tool-calls.utils.ts'

const exported = {
  conversation: [
    {
      role: 'assistant',
      content: [
        {
          type: 'text',
          text: 'Looking',
        },
        {
          type: 'toolRequest',
          id: 'a',
          toolCall: {
            value: {
              name: 'shell',
              arguments: { command: 'ls' },
            },
          },
        },
        {
          type: 'toolResponse',
          id: 'a',
          toolResult: {
            value: {
              content: [
                {
                  type: 'text',
                  text: 'file',
                },
              ],
            },
          },
        },
      ],
    },
  ],
}

test('lists each tool call with its key', () => {
  const calls = transcriptToolCalls(transcriptMessages(exported))
  expect(calls).toHaveLength(1)
  expect(calls[0]!.key).toBe(toolCallKey(0, 0, 0))
  expect(calls[0]!.block.name).toBe('shell')
})

test('is empty without tool calls', () => {
  expect(transcriptToolCalls([])).toEqual([])
})
