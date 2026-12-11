import { expect, test } from 'vitest'
import { toolSummary } from './tool-summary.utils.ts'

test('names a shell call after its program and drops the leading cd', () => {
  expect(toolSummary('shell', { command: 'cd /workspace/repository && gh issue view 66\n  --comments' })).toEqual({
    title: 'Ran GitHub CLI',
    command: 'cd /workspace/repository && gh issue view 66\n  --comments',
  })
  expect(toolSummary('shell', { command: 'git status' }).title).toBe('Ran Git')
  expect(toolSummary('shell', { command: 'cat AGENTS.md' }).title).toBe('Ran bash')
})

test('falls back when a shell call has no command', () => {
  expect(toolSummary('shell', undefined)).toEqual({ title: 'Ran bash' })
  expect(toolSummary('shell', { command: 42 })).toEqual({ title: 'Ran bash' })
})

test('describes write and tree calls and leaves other tools alone', () => {
  expect(toolSummary('write', {
    path: '/workspace/plan.md',
    content: 'x',
  })).toEqual({
    title: 'Wrote plan.md',
    change: {
      path: '/workspace/plan.md',
      added: 'x',
    },
  })
  expect(toolSummary('tree', { path: '/workspace/repository' })).toEqual({
    title: 'Listed files',
  })
  expect(toolSummary('edit', {
    path: '/app/src/main.ts',
    before: 'a',
    after: 'b',
  })).toEqual({
    title: 'Edited main.ts',
    change: {
      path: '/app/src/main.ts',
      removed: 'a',
      added: 'b',
    },
  })
  expect(toolSummary('edit', {
    path: '/app/src/main.ts',
    before: 'a',
  })).toEqual({ title: 'Edited main.ts' })
  expect(toolSummary('edit', {})).toEqual({ title: 'edit' })
  expect(toolSummary('tree', {})).toEqual({ title: 'Listed files' })
  expect(toolSummary('Check', {})).toEqual({ title: 'Check' })
})
