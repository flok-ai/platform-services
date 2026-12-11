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
      actions: [tool('a'), tool('b')],
    },
    {
      text: 'Second',
      actions: [tool('c')],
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
    { actions: [tool('a')] },
    {
      text: 'Done',
      actions: [],
    },
  ])
})

test('keeps thinking among the actions of a group', () => {
  const thinking = { kind: 'thinking' as const }
  expect(groupTranscriptBlocks([thinking, tool('a')])).toEqual([{ actions: [thinking, tool('a')] }])
})

test('returns nothing for no blocks', () => {
  expect(groupTranscriptBlocks([])).toEqual([])
})

test('reports how long a group took from its first message to its last tool result', () => {
  const timed = (name: string, createdAt: number, completedAt: number) => ({
    ...tool(name),
    createdAt,
    completedAt,
  })
  const [
    first,
    second,
    third,
  ] = groupTranscriptBlocks([
    {
      kind: 'text',
      text: 'First',
      createdAt: 100,
    },
    timed('a', 100, 101),
    timed('b', 104, 112),
    {
      kind: 'text',
      text: 'Second',
      createdAt: 120,
    },
    timed('c', 120, 120),
    {
      kind: 'text',
      text: 'No times',
    },
  ])
  expect(first?.durationSeconds).toBe(12)
  expect(second?.durationSeconds).toBeUndefined()
  expect(third?.durationSeconds).toBeUndefined()
})
