/** Narrow export values before reading fields from a Goose session or content block. */
function asObject(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
}

/** Preserve the original layout of tool text and pretty-print structured values and unfamiliar blocks. */
function formatTranscriptValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? ''
}

function toolOutput(result: Record<string, unknown> | undefined): string {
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

type TranscriptBlock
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

/** Build display messages in export order, placing each matched result beside its tool call. */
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
