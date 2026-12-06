function record(value: unknown): Record<string, unknown> | undefined {
  if (typeof value === 'object' && value !== null && !Array.isArray(value)) {
    return value as Record<string, unknown>
  }
}

function array(value: unknown): unknown[] {
  return Array.isArray(value) ? value : []
}

function display(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? ''
}

function toolOutput(result: Record<string, unknown> | undefined): string {
  if (result?.status === 'error') {
    return display(result.error)
  }

  // Goose has exported both an array of MCP blocks and the full MCP result.
  const value = result?.value
  const content = Array.isArray(value) ? value : record(value)?.content
  if (Array.isArray(content) && content.length) {
    return content.map((block: unknown) => {
      const item = record(block)
      return item?.type === 'text' ? display(item.text) : display(block)
    }).join('\n\n')
  }
  return display(value)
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

export function transcriptMessages(exported: unknown) {
  const session = record(exported)
  const messages = array(session?.conversation ?? session?.messages).map((value) => {
    const message = record(value)
    return {
      role: typeof message?.role === 'string' ? message.role : 'Message',
      content: array(message?.content).map(record).filter(block => block !== undefined),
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
        const call = record(block.toolCall)
        const request = record(call?.value)
        const response = typeof block.id === 'string' ? results.get(block.id) : undefined
        const result = record(response?.toolResult)
        return {
          kind: 'tool',
          name: typeof request?.name === 'string' ? request.name : 'Tool call',
          input: display(request?.arguments),
          output: call?.status === 'error' ? display(call.error) : response && toolOutput(result),
          failed: call?.status === 'error' || result?.status === 'error' || record(result?.value)?.isError === true,
        }
      }
      if (block.type === 'toolResponse') {
        if (typeof block.id === 'string' && calls.has(block.id)) {
          return []
        }
        const result = record(block.toolResult)
        return {
          kind: 'tool',
          name: 'Unpaired tool result',
          input: '',
          output: toolOutput(result),
          failed: result?.status === 'error' || record(result?.value)?.isError === true,
        }
      }
      return {
        kind: 'text',
        text: display(block),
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

export function transcriptJsonTokens(value: unknown) {
  const json = JSON.stringify(value, null, 2) ?? ''
  const syntax = /"(?:[^"\\]|\\.)*"(?<key>\s*:)?|(?<number>-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)|(?<literal>true|false|null)/gi
  const tokens: {
    text: string
    kind?: 'key' | 'string' | 'number' | 'literal'
  }[] = []
  let offset = 0

  for (const match of json.matchAll(syntax)) {
    if (match.index > offset) {
      tokens.push({ text: json.slice(offset, match.index) })
    }

    const suffix = match.groups?.key ?? ''
    const kind = suffix ? 'key' : match.groups?.number ? 'number' : match.groups?.literal ? 'literal' : 'string'
    tokens.push({
      text: match[0].slice(0, match[0].length - suffix.length),
      kind,
    })
    if (suffix) {
      tokens.push({ text: suffix })
    }
    offset = match.index + match[0].length
  }

  tokens.push({ text: json.slice(offset) })
  return tokens
}
