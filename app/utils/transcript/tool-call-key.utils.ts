/**
 * Identify a tool call within a transcript.
 * @module
 */

/**
 * Name a tool call by where it sits, so its open state can be kept apart from every other call's.
 * @param messageIndex - Position of the message in the viewer's message list.
 * @param groupIndex - Position of the group within the message.
 * @param blockIndex - Position of the action within the group.
 * @returns A key that is stable for one export and unique per call.
 */
export function toolCallKey(messageIndex: number, groupIndex: number, blockIndex: number): string {
  return `${messageIndex}:${groupIndex}:${blockIndex}`
}
