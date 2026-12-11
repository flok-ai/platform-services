/**
 * Summarize a Goose tool call as a short title for the step viewer.
 * @module
 */
import { asObject } from './as-object.utils.ts'

/** The text a file tool removed and added, shown as a diff. */
export type ToolChange = {
  path: string
  removed?: string
  added: string
}

/** A short title for a tool call, plus the shell command or file change when there is one. */
export type ToolSummary = {
  title: string
  command?: string
  change?: ToolChange
}

const PROGRAM_LABELS: Record<string, string> = {
  gh: 'GitHub CLI',
  git: 'Git',
}

/**
 * Describe a tool call for display. Shell calls are named after the program they run, because the raw tool name `shell` says nothing about what happened.
 * @param name - The tool name from the export.
 * @param args - The decoded tool arguments, which may be missing or malformed.
 * @returns A title, plus the shell command for shell calls and the removed and added text for
 * write and edit calls. Unfamiliar
 * tools get their own name as the title.
 */
export function toolSummary(name: string, args: unknown): ToolSummary {
  const values = asObject(args)
  if (name === 'shell') {
    const command = typeof values?.command === 'string' ? values.command : undefined
    if (command === undefined) {
      return { title: 'Ran bash' }
    }
    // Agents prefix most commands with `cd <repository> &&`, which hides what they do.
    const program = command.replace(/^\s*cd\s+\S+\s*&&\s*/, '').trim().split(/\s+/)[0] ?? ''
    return {
      title: `Ran ${PROGRAM_LABELS[program] ?? 'bash'}`,
      command,
    }
  }
  const path = typeof values?.path === 'string' ? values.path : undefined
  const file = path?.split('/').at(-1)
  if (name === 'write' && path) {
    const content = values?.content
    return typeof content === 'string'
      ? {
        title: `Wrote ${file}`,
        change: {
          path,
          added: content,
        },
      }
      : { title: `Wrote ${file}` }
  }
  if (name === 'edit' && path) {
    const { before, after } = values ?? {}
    return typeof before === 'string' && typeof after === 'string'
      ? {
        title: `Edited ${file}`,
        change: {
          path,
          removed: before,
          added: after,
        },
      }
      : { title: `Edited ${file}` }
  }
  if (name === 'tree') {
    return { title: 'Listed files' }
  }
  return { title: name }
}
