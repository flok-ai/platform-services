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

test('omits the opening user prompt but keeps later user messages', () => {
  const text = (value: string) => [
    {
      type: 'text',
      text: value,
    },
  ]
  expect(transcriptMessages({
    conversation: [
      {
        role: 'user',
        content: text('Long prompt'),
      },
      {
        role: 'assistant',
        content: text('Working'),
      },
      {
        role: 'user',
        content: text('Follow-up'),
      },
    ],
  })).toEqual([
    {
      role: 'assistant',
      blocks: [
        {
          kind: 'text',
          text: 'Working',
        },
      ],
    },
    {
      role: 'user',
      blocks: [
        {
          kind: 'text',
          text: 'Follow-up',
        },
      ],
    },
  ])
})

test('omits messages marked not user-visible and merges consecutive speakers', () => {
  const text = (value: string) => [
    {
      type: 'text',
      text: value,
    },
  ]
  expect(transcriptMessages({
    conversation: [
      {
        role: 'user',
        content: text('Prompt'),
      },
      {
        role: 'user',
        content: text('Context'),
        metadata: { userVisible: false },
      },
      {
        role: 'assistant',
        content: text('First'),
      },
      {
        role: 'assistant',
        content: text('Second'),
      },
      {
        role: 'user',
        content: text('Reply'),
      },
    ],
  })).toEqual([
    {
      role: 'assistant',
      blocks: [
        {
          kind: 'text',
          text: 'First',
        },
        {
          kind: 'text',
          text: 'Second',
        },
      ],
    },
    {
      role: 'user',
      blocks: [
        {
          kind: 'text',
          text: 'Reply',
        },
      ],
    },
  ])
})

test('carries message times so tool calls report their duration', () => {
  const conversation = [
    {
      role: 'user',
      content: [
        {
          type: 'text',
          text: 'Prompt',
        },
      ],
      created: 10,
    },
    {
      role: 'assistant',
      created: 20,
      content: [
        {
          type: 'toolRequest',
          id: 't',
          toolCall: {
            value: {
              name: 'shell',
              arguments: { command: 'make' },
            },
          },
        },
      ],
    },
    {
      role: 'user',
      created: 43,
      content: [
        {
          type: 'toolResponse',
          id: 't',
          toolResult: { value: [] },
        },
      ],
    },
  ]
  expect(transcriptMessages({ conversation })).toMatchObject([
    {
      role: 'assistant',
      blocks: [{ durationSeconds: 23 }],
    },
  ])
})
