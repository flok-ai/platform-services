import { expect, test } from 'vitest'
import { groupTranscriptBlocks } from './group-blocks.utils.ts'

const tool = (name: string) => ({
  kind: 'tool' as const,
  name,
  title: name,
  input: '',
  output: undefined,
  failed: false,
})

test('pairs each text with the tool calls that follow it', () => {
  expect(groupTranscriptBlocks([
    {
      kind: 'text',
      text: 'First',
    },
    tool('a'),
    tool('b'),
    {
      kind: 'text',
      text: 'Second',
    },
    tool('c'),
  ])).toEqual([
    {
      text: 'First',
      tools: [tool('a'), tool('b')],
    },
    {
      text: 'Second',
      tools: [tool('c')],
    },
  ])
})

test('starts with a group without text when tool calls come first or text stands alone', () => {
  expect(groupTranscriptBlocks([
    tool('a'),
    {
      kind: 'text',
      text: 'Done',
    },
  ])).toEqual([
    { tools: [tool('a')] },
    {
      text: 'Done',
      tools: [],
    },
  ])
})

test('returns nothing for no blocks', () => {
  expect(groupTranscriptBlocks([])).toEqual([])
})
