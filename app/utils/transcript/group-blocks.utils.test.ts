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

test('groups consecutive tool calls and keeps text between them in order', () => {
  expect(groupTranscriptBlocks([
    tool('a'),
    tool('b'),
    {
      kind: 'text',
      text: 'Next',
    },
    tool('c'),
  ])).toEqual([
    {
      kind: 'tools',
      blocks: [tool('a'), tool('b')],
    },
    {
      kind: 'text',
      text: 'Next',
    },
    {
      kind: 'tools',
      blocks: [tool('c')],
    },
  ])
})

test('returns nothing for no blocks', () => {
  expect(groupTranscriptBlocks([])).toEqual([])
})
