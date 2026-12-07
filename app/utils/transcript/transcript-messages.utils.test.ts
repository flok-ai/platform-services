import { expect, test } from 'vitest'
import { transcriptMessages } from './transcript-messages.utils.ts'

test('preserves message and call order when responses arrive early or out of order', () => {
  const conversation = [
    {
      role: 'user',
      content: [
        {
          type: 'toolResponse',
          id: 'second',
          toolResult: { value: 'second result' },
        },
      ],
    },
    {
      role: 'assistant',
      content: [
        {
          type: 'text',
          text: 'Start',
        },
        {
          type: 'toolRequest',
          id: 'first',
          toolCall: { value: { name: 'First' } },
        },
        {
          type: 'toolRequest',
          id: 'second',
          toolCall: { value: { name: 'Second' } },
        },
      ],
    },
    {
      role: 'user',
      content: [
        {
          type: 'toolResponse',
          id: 'first',
          toolResult: { value: 'first result' },
        },
        {
          type: 'text',
          text: 'Continue',
        },
      ],
    },
  ]
  expect(transcriptMessages({ conversation })).toMatchObject([
    {
      role: 'assistant',
      blocks: [
        { text: 'Start' },
        {
          name: 'First',
          output: 'first result',
        },
        {
          name: 'Second',
          output: 'second result',
        },
      ],
    },
    {
      role: 'user',
      blocks: [{ text: 'Continue' }],
    },
  ])
})

test('accepts the older messages field and omits invalid or empty messages', () => {
  expect(transcriptMessages({ conversation: {} })).toEqual([])
  expect(transcriptMessages({
    messages: [
      null,
      { content: [null, 42] },
      {
        content: [
          {
            type: 'text',
            text: 'Hello',
          },
        ],
      },
    ],
  })).toEqual([
    {
      role: 'Message',
      blocks: [
        {
          kind: 'text',
          text: 'Hello',
        },
      ],
    },
  ])
})
