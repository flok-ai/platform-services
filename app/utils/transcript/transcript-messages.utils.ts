/**
 * Convert a Goose session export into conversation messages for the step viewer.
 * @module
 */
import { asObject } from './as-object.utils.ts'
import { transcriptBlock } from './transcript-block.utils.ts'

/**
 * Build display messages in export order. Pair tool calls and responses by ID even when
 * a response appears before its call. Keep unpaired responses visible and omit empty messages.
 * Omit the opening user message, which is the agent's prompt, and messages Goose marks as not user-visible.
 * Merge consecutive messages from the same speaker.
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
      // Goose marks injected context, such as the turn context, as not meant for the user.
      hidden: asObject(message?.metadata)?.userVisible === false,
      // Goose stamps each message with the Unix time, in whole seconds, at which it was created.
      created: typeof message?.created === 'number' ? message.created : undefined,
      content: Array.isArray(content) ? content.map(asObject).filter(block => block !== undefined) : [],
    }
  })
  const results = new Map<string, Record<string, unknown>>()
  const calls = new Set<string>()

  // Index first so results can be paired regardless of arrival order.
  for (const { content, created } of messages) {
    for (const block of content) {
      if (typeof block.id !== 'string') {
        continue
      }
      if (block.type === 'toolRequest') {
        calls.add(block.id)
      }
      if (block.type === 'toolResponse') {
        // Keep the time with the response so a call can report how long it took.
        results.set(block.id, {
          ...block,
          created,
        })
      }
    }
  }

  const visible = messages.flatMap(({
    role, content, hidden, created,
  }) => {
    if (hidden) {
      return []
    }
    const blocks = content.map(block => transcriptBlock(block, calls, results, created)).filter(block => block !== undefined)
    return blocks.length
      ? [
        {
          role,
          blocks,
        },
      ]
      : []
  })

  const conversation = visible[0]?.role === 'user' ? visible.slice(1) : visible

  // Consecutive turns from one speaker, such as an agent running several tools, read as one message.
  return conversation.reduce<typeof conversation>((merged, message) => {
    const previous = merged.at(-1)
    if (previous?.role === message.role) {
      previous.blocks.push(...message.blocks)
    } else {
      merged.push({
        role: message.role,
        blocks: [...message.blocks],
      })
    }
    return merged
  }, [])
}

/** One message of the viewer: a speaker and the display blocks they produced. */
export type TranscriptMessage = ReturnType<typeof transcriptMessages>[number]
