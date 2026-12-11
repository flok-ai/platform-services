/**
 * Convert individual Goose content blocks for the conversation view.
 * @module
 */
import { asObject } from './as-object.utils.ts'
import { formatTranscriptValue } from './format-transcript-value.utils.ts'
import { toolOutput } from './tool-output.utils.ts'
import { toolSummary, type ToolChange } from './tool-summary.utils.ts'

/** A message block rendered as conversation text, a note that the model was thinking, or a tool call with its available result. */
export type TranscriptBlock
  = | {
    kind: 'text'
    text: string
    // Unix seconds when the message was created, when the export records it.
    createdAt?: number
  }
  | {
    kind: 'thinking'
    createdAt?: number
  }
  | {
    kind: 'tool'
    createdAt?: number
    // Unix seconds when the matching result arrived.
    completedAt?: number
    // Whole seconds between the call and its result, when both are timestamped.
    durationSeconds?: number
    name: string
    title: string
    // The shell command, when this is a shell call. Its output reads as a terminal session.
    command?: string
    // The text a write or edit call changed, for display as a diff.
    change?: ToolChange
    input: string
    output: string | undefined
    failed: boolean
  }

/**
 * Format a content block. Place a matched response beside its tool call and omit the response
 * from its original position. Render unfamiliar blocks as formatted JSON.
 * @param block - The decoded Goose content block.
 * @param calls - IDs of tool calls found anywhere in the export.
 * @param results - Tool response blocks keyed by their matching call IDs. A response may carry a numeric
 * `created` time.
 * @param createdAt - Unix seconds when the message holding this block was created.
 * @returns A display block, or undefined when a tool response is rendered beside its call.
 */
export function transcriptBlock(
  block: Record<string, unknown>,
  calls: ReadonlySet<string>,
  results: ReadonlyMap<string, Record<string, unknown>>,
  createdAt?: number,
): TranscriptBlock | undefined {
  if (block.type === 'text' && typeof block.text === 'string') {
    return {
      kind: 'text',
      text: block.text,
      createdAt,
    }
  }
  // Reasoning is empty or an opaque signature in the exports we have seen, so only note that it happened.
  if (block.type === 'thinking' || block.type === 'redactedThinking') {
    return {
      kind: 'thinking',
      createdAt,
    }
  }
  if (block.type === 'toolRequest') {
    const call = asObject(block.toolCall)
    const request = asObject(call?.value)
    const response = typeof block.id === 'string' ? results.get(block.id) : undefined
    const result = asObject(response?.toolResult)
    const name = typeof request?.name === 'string' ? request.name : 'Tool call'
    const summary = toolSummary(name, request?.arguments)
    const completedAt = typeof response?.created === 'number' ? response.created : undefined
    return {
      kind: 'tool',
      createdAt,
      completedAt,
      durationSeconds: createdAt !== undefined && completedAt !== undefined ? Math.max(0, completedAt - createdAt) : undefined,
      name,
      title: summary.title,
      command: summary.command,
      change: summary.change,
      // A shell command reads better as itself than as an escaped JSON string.
      input: summary.command ?? formatTranscriptValue(request?.arguments),
      output: call?.status === 'error' ? formatTranscriptValue(call.error) : response && toolOutput(result),
      failed: call?.status === 'error' || result?.status === 'error' || asObject(result?.value)?.isError === true,
    }
  }
  if (block.type === 'toolResponse') {
    if (typeof block.id === 'string' && calls.has(block.id)) {
      return undefined
    }
    const result = asObject(block.toolResult)
    return {
      kind: 'tool',
      name: 'Unpaired tool result',
      title: 'Unpaired tool result',
      input: '',
      output: toolOutput(result),
      failed: result?.status === 'error' || asObject(result?.value)?.isError === true,
    }
  }
  return {
    kind: 'text',
    text: formatTranscriptValue(block),
    createdAt,
  }
}
