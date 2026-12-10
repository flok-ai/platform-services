/**
 * Recognize PostgreSQL unique violations raised through the database client.
 * @module
 */

/**
 * Name the constraint behind a unique violation (SQLSTATE 23505).
 * @param error - A caught database error, possibly wrapped with the driver error as its `cause`.
 * @returns The violated constraint name, or undefined if the error is not a unique violation.
 */
export function uniqueViolationConstraint(error: unknown): string | undefined {
  const candidates = [error, error && typeof error === 'object' && 'cause' in error ? error.cause : undefined]
  for (const candidate of candidates) {
    if (candidate && typeof candidate === 'object' && 'code' in candidate && candidate.code === '23505') {
      return 'constraint' in candidate && typeof candidate.constraint === 'string' ? candidate.constraint : undefined
    }
  }
  return undefined
}
