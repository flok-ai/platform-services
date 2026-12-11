/**
 * Convert a Goose session export into conversation messages for the step viewer.
 * @module
 */
import { asObject } from './as-object.utils.ts'
import { transcriptBlock } from './transcript-block.utils.ts'

/**
 * Build display messages in export order. Pair tool calls and responses by ID even when
 * a response appears before its call. Keep unpaired responses visible and omit empty messages.
 * Omit the opening user message: it is the agent's prompt, which is long and not meant for readers.
 * @param exported - The decoded Goose session export. Reads `conversation` or the older `messages` field.
 * @returns Display messages with speaker roles and blocks, or an empty list if no conversation is available.
 */
export function transcriptMessages(exported: unknown) {
  const session = asObject(exported)
  const exportedMessages = session?.conversation ?? session?.messages
  if (!Array.isArray(exportedMessages)) {
    return []
  }

  const messages = exportedMessages.map((value: unknown) => {
    const message = asObject(value)
    const content = message?.content
    return {
      role: typeof message?.role === 'string' ? message.role : 'Message',
      content: Array.isArray(content) ? content.map(asObject).filter(block => block !== undefined) : [],
    }
  })
  const results = new Map<string, Record<string, unknown>>()
  const calls = new Set<string>()

  // Index first so results can be paired regardless of arrival order.
  for (const { content } of messages) {
    for (const block of content) {
      if (typeof block.id !== 'string') {
        continue
      }
      if (block.type === 'toolRequest') {
        calls.add(block.id)
      }
      if (block.type === 'toolResponse') {
        results.set(block.id, block)
      }
    }
  }

  const visible = messages.flatMap(({ role, content }) => {
    const blocks = content.map(block => transcriptBlock(block, calls, results)).filter(block => block !== undefined)
    return blocks.length
      ? [
        {
          role,
          blocks,
        },
      ]
      : []
  })

  return visible[0]?.role === 'user' ? visible.slice(1) : visible
}
