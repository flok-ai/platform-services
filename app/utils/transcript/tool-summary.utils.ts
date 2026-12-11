/**
 * Summarize a Goose tool call as a short title and detail for the step viewer.
 * @module
 */
import { asObject } from './as-object.utils.ts'

/** A one-line description of a tool call, plus the shell command when there is one. */
export type ToolSummary = {
  title: string
  detail?: string
  command?: string
}

const PROGRAM_LABELS: Record<string, string> = {
  gh: 'GitHub CLI',
  git: 'Git',
}

/**
 * Describe a tool call for display. Shell calls are named after the program they run, with the
 * command as the detail, because the raw tool name `shell` says nothing about what happened.
 * @param name - The tool name from the export.
 * @param args - The decoded tool arguments, which may be missing or malformed.
 * @returns A title, an optional detail line, and the shell command for shell calls. Unfamiliar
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
    const detail = command.replace(/^\s*cd\s+\S+\s*&&\s*/, '').replace(/\s+/g, ' ').trim()
    const program = detail.split(' ')[0] ?? ''
    return {
      title: `Ran ${PROGRAM_LABELS[program] ?? 'bash'}`,
      detail,
      command,
    }
  }
  const path = typeof values?.path === 'string' ? values.path : undefined
  if (name === 'write' && path) {
    return {
      title: `Wrote ${path.split('/').at(-1)}`,
      detail: path,
    }
  }
  if (name === 'tree') {
    return path
      ? {
        title: 'Listed files',
        detail: path,
      }
      : { title: 'Listed files' }
  }
  return { title: name }
}
