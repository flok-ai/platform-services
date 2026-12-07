/**
 * Inspect decoded transcript values before reading fields.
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
