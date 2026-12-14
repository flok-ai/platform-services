import { expect, test } from 'vitest'
import type { ToolBlock } from './group-blocks.utils.ts'
import { toolCallStartsOpen } from './tool-call-starts-open.utils.ts'

const call = (output?: string): ToolBlock => ({
  kind: 'tool',
  name: 'shell',
  title: 'Ran bash',
  input: '',
  output,
  failed: false,
})

test('opens a call without output or with short output', () => {
  expect(toolCallStartsOpen(call())).toBe(true)
  expect(toolCallStartsOpen(call('done'))).toBe(true)
})

test('folds output over 1000 characters', () => {
  expect(toolCallStartsOpen(call('x'.repeat(1000)))).toBe(true)
  expect(toolCallStartsOpen(call('x'.repeat(1001)))).toBe(false)
})

test('folds output over 12 lines', () => {
  expect(toolCallStartsOpen(call(Array.from({ length: 12 }, () => 'a').join('\n')))).toBe(true)
  expect(toolCallStartsOpen(call(Array.from({ length: 13 }, () => 'a').join('\n')))).toBe(false)
})
