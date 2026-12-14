/**
 * List the tool calls of a transcript with their keys.
 * @module
 */
import { groupTranscriptBlocks, type ToolBlock } from './group-blocks.utils.ts'
import { toolCallKey } from './tool-call-key.utils.ts'
import type { TranscriptMessage } from './transcript-messages.utils.ts'

/**
 * Collect every tool call in display order, as the viewer groups them.
 * @param messages - The viewer's messages.
 * @returns Each tool call with the key the viewer uses for it. Thinking notes are not tool calls.
 */
export function transcriptToolCalls(messages: readonly TranscriptMessage[]): {
  key: string
  block: ToolBlock
}[] {
  return messages.flatMap((message, messageIndex) =>
    groupTranscriptBlocks(message.blocks).flatMap((group, groupIndex) =>
      group.actions.flatMap((block, blockIndex) =>
        block.kind === 'tool'
          ? [
            {
              key: toolCallKey(messageIndex, groupIndex, blockIndex),
              block,
            },
          ]
          : [])))
}
