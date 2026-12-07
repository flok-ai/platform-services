type JsonToken = {
  text: string
  kind?: 'key' | 'string' | 'number' | 'literal'
}

const highlightedJsonValues = /"(?:[^"\\]|\\.)*"|(?<number>-?\d+(?:\.\d+)?(?:e[+-]?\d+)?)|(?<literal>true|false|null)/g

/** Split pretty-printed JSON into text spans for highlighting while preserving every character. */
export function toJsonTokens(value: unknown): JsonToken[] {
  const json = JSON.stringify(value, null, 2) ?? ''
  const tokens: JsonToken[] = []
  let offset = 0

  for (const match of json.matchAll(highlightedJsonValues)) {
    if (match.index > offset) {
      tokens.push({ text: json.slice(offset, match.index) })
    }

    const text = match[0]
    offset = match.index + text.length
    // JSON.stringify places a colon immediately after each object key.
    let kind: JsonToken['kind'] = 'string'
    if (json[offset] === ':') {
      kind = 'key'
    } else if (match.groups?.number) {
      kind = 'number'
    } else if (match.groups?.literal) {
      kind = 'literal'
    }

    tokens.push({
      text,
      kind,
    })
  }

  if (offset < json.length) {
    tokens.push({ text: json.slice(offset) })
  }
  return tokens
}
