/**
 * Decide whether a tool call is shown open until the reader chooses.
 * @module
 */
import type { ToolBlock } from './group-blocks.utils.ts'

const MAX_OPEN_CHARACTERS = 1000
const MAX_OPEN_LINES = 12

/**
 * Open a call when its output is short enough to read in place, and fold long output away.
 * @param block - The tool call.
 * @returns True when the output is at most 1000 characters and 12 lines, or the call has no output.
 */
export function toolCallStartsOpen(block: ToolBlock): boolean {
  const output = block.output ?? ''
  return output.length <= MAX_OPEN_CHARACTERS && output.split('\n', MAX_OPEN_LINES + 1).length <= MAX_OPEN_LINES
}
