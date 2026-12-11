/**
 * Group a message's blocks so runs of tool calls display together.
 * @module
 */
import type { TranscriptBlock } from './transcript-block.utils.ts'

/** A tool call block with its result when one was found. */
export type ToolBlock = Extract<TranscriptBlock, { kind: 'tool' }>

/** Either one block of text or a run of consecutive tool calls. */
export type TranscriptBlockGroup
  = | {
    kind: 'text'
    text: string
  }
  | {
    kind: 'tools'
    blocks: ToolBlock[]
  }

/**
 * Collect consecutive tool calls into one group so the viewer can set them apart from the
 * agent's prose. Order is preserved, and each text block stays its own group.
 * @param blocks - The display blocks of one message, in export order.
 * @returns Text groups and tool groups in the same order as the input.
 */
export function groupTranscriptBlocks(blocks: readonly TranscriptBlock[]): TranscriptBlockGroup[] {
  const groups: TranscriptBlockGroup[] = []
  for (const block of blocks) {
    if (block.kind === 'text') {
      groups.push({
        kind: 'text',
        text: block.text,
      })
      continue
    }
    const last = groups.at(-1)
    if (last?.kind === 'tools') {
      last.blocks.push(block)
    } else {
      groups.push({
        kind: 'tools',
        blocks: [block],
      })
    }
  }
  return groups
}
