/**
 * Group a message's blocks into the agent's prose and the tool calls that follow it.
 * @module
 */
import type { TranscriptBlock } from './transcript-block.utils.ts'

/** A tool call block with its result when one was found. */
export type ToolBlock = Extract<TranscriptBlock, { kind: 'tool' }>

/** A step the agent took: a tool call, or a note that the model was thinking. */
export type ActionBlock = Extract<TranscriptBlock, { kind: 'tool' | 'thinking' }>

/** One step of a message: optional text, then the tool calls and thinking that followed it. */
export type TranscriptBlockGroup = {
  text?: string
  actions: ActionBlock[]
  // Whole seconds from the start of the text to the last tool result, when the export has timestamps.
  durationSeconds?: number
}

/**
 * Pair each text block with the tool calls and thinking after it, because an agent states what it is about to do
 * and then does it. Tool calls with no text before them form a group without text. Order is preserved.
 * @param blocks - The display blocks of one message, in export order.
 * @returns One group per text block, plus a leading group when the message starts with tool calls.
 * A group with timestamps also reports how long it took, from its first message to its last tool result.
 */
export function groupTranscriptBlocks(blocks: readonly TranscriptBlock[]): TranscriptBlockGroup[] {
  const groups: TranscriptBlockGroup[] = []
  // The first and last known times of each group, in Unix seconds.
  const spans: {
    start?: number
    end?: number
  }[] = []
  const extend = (index: number, ...times: (number | undefined)[]) => {
    const span = spans[index]!
    for (const time of times) {
      if (time === undefined) {
        continue
      }
      span.start = Math.min(span.start ?? time, time)
      span.end = Math.max(span.end ?? time, time)
    }
  }

  for (const block of blocks) {
    if (block.kind === 'text') {
      groups.push({
        text: block.text,
        actions: [],
      })
      spans.push({})
      extend(groups.length - 1, block.createdAt)
      continue
    }
    if (!groups.length) {
      groups.push({ actions: [] })
      spans.push({})
    }
    groups.at(-1)!.actions.push(block)
    extend(groups.length - 1, block.createdAt, block.kind === 'tool' ? block.completedAt : undefined)
  }

  return groups.map((group, index) => {
    const { start, end } = spans[index]!
    return start !== undefined && end !== undefined && end > start
      ? {
        ...group,
        durationSeconds: end - start,
      }
      : group
  })
}
