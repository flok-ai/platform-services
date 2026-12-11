/**
 * Group a message's blocks into the agent's prose and the tool calls that follow it.
 * @module
 */
import type { TranscriptBlock } from './transcript-block.utils.ts'

/** A tool call block with its result when one was found. */
export type ToolBlock = Extract<TranscriptBlock, { kind: 'tool' }>

/** One step of a message: optional text, then the tool calls that followed it. */
export type TranscriptBlockGroup = {
  text?: string
  tools: ToolBlock[]
}

/**
 * Pair each text block with the tool calls after it, because an agent states what it is about to do
 * and then does it. Tool calls with no text before them form a group without text. Order is preserved.
 * @param blocks - The display blocks of one message, in export order.
 * @returns One group per text block, plus a leading group when the message starts with tool calls.
 */
export function groupTranscriptBlocks(blocks: readonly TranscriptBlock[]): TranscriptBlockGroup[] {
  const groups: TranscriptBlockGroup[] = []
  for (const block of blocks) {
    if (block.kind === 'text') {
      groups.push({
        text: block.text,
        tools: [],
      })
      continue
    }
    const last = groups.at(-1)
    if (last) {
      last.tools.push(block)
    } else {
      groups.push({ tools: [block] })
    }
  }
  return groups
}
