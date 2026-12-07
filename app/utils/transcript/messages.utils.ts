/**
 * Convert a Goose session export into conversation messages and tool output for the step viewer.
 * @module
 */
/**
 * Narrow values before reading named fields in the Goose export.
 * @param value - A session, message, content block, or nested value from the decoded JSON.
 * @returns The original object for field access, or undefined for arrays, null, and scalar values.
 */
export function asObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
}

/**
 * Format tool arguments and output for display as text. Goose tools may return multiline
 * strings, structured JSON, or content blocks that the viewer does not recognize.
 * @param value - The decoded JSON value to display, or undefined for a missing field.
 * @returns The original string, indented JSON for other values, or an empty string for a missing field.
 */
export function formatTranscriptValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? ''
}

/**
 * Read displayable output from a Goose tool result. Exports can contain either a list of MCP
 * content blocks or an MCP result object with a content list.
 * @param result - The decoded `toolResult` object from a response block, if present.
 * @returns The error message, blocks separated by blank lines, or the formatted result value
 * when there are no content blocks. A missing result value produces an empty string.
 */
export function toolOutput(result: Record<string, unknown> | undefined): string {
  if (result?.status === 'error') {
    return formatTranscriptValue(result.error)
  }

  // Goose has exported both an array of MCP blocks and the full MCP result.
  const value = result?.value
  const content = Array.isArray(value) ? value : asObject(value)?.content
  if (Array.isArray(content) && content.length) {
    return content.map((block: unknown) => {
      const item = asObject(block)
      return item?.type === 'text' ? formatTranscriptValue(item.text) : formatTranscriptValue(block)
    }).join('\n\n')
  }
  return formatTranscriptValue(value)
}

/** A message block rendered as conversation text or as a tool call with its available result. */
export type TranscriptBlock
  = | {
    kind: 'text'
    text: string
  }
  | {
    kind: 'tool'
    name: string
    input: string
    output: string | undefined
    failed: boolean
  }

/**
 * Build display messages in export order. Pair tool calls and responses by ID even when
 * a response appears before its call. Keep unpaired responses visible and omit empty messages.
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

  return messages.flatMap(({ role, content }) => {
    const blocks = content.flatMap<TranscriptBlock>((block) => {
      if (block.type === 'text' && typeof block.text === 'string') {
        return {
          kind: 'text',
          text: block.text,
        }
      }
      if (block.type === 'toolRequest') {
        const call = asObject(block.toolCall)
        const request = asObject(call?.value)
        const response = typeof block.id === 'string' ? results.get(block.id) : undefined
        const result = asObject(response?.toolResult)
        return {
          kind: 'tool',
          name: typeof request?.name === 'string' ? request.name : 'Tool call',
          input: formatTranscriptValue(request?.arguments),
          output: call?.status === 'error' ? formatTranscriptValue(call.error) : response && toolOutput(result),
          failed: call?.status === 'error' || result?.status === 'error' || asObject(result?.value)?.isError === true,
        }
      }
      if (block.type === 'toolResponse') {
        if (typeof block.id === 'string' && calls.has(block.id)) {
          return []
        }
        const result = asObject(block.toolResult)
        return {
          kind: 'tool',
          name: 'Unpaired tool result',
          input: '',
          output: toolOutput(result),
          failed: result?.status === 'error' || asObject(result?.value)?.isError === true,
        }
      }
      return {
        kind: 'text',
        text: formatTranscriptValue(block),
      }
    })
    return blocks.length
      ? [
        {
          role,
          blocks,
        },
      ]
      : []
  })
}
