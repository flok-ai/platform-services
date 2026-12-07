/**
 * Format the MCP content returned by Goose tools.
 * @module
 */
import { asObject } from './as-object.utils.ts'
import { formatTranscriptValue } from './format-transcript-value.utils.ts'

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
