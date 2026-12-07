/**
 * Format text and structured values from a transcript for display.
 * @module
 */
/**
 * Format tool arguments and output for display as text. Goose tools may return multiline
 * strings, structured JSON, or content blocks that the viewer does not recognize.
 * @param value - The decoded JSON value to display, or undefined for a missing field.
 * @returns The original string, indented JSON for other values, or an empty string for a missing field.
 */
export function formatTranscriptValue(value: unknown): string {
  return typeof value === 'string' ? value : JSON.stringify(value, null, 2) ?? ''
}
