/**
 * Format instants as short relative phrases such as "2 days ago".
 * @module
 */

const units = [
  ['year', 365 * 24 * 3600],
  ['month', 30 * 24 * 3600],
  ['day', 24 * 3600],
  ['hour', 3600],
  ['minute', 60],
] as const
const relativeFormat = new Intl.RelativeTimeFormat('en-US', { numeric: 'auto' })

/**
 * Describe how long before `now` an instant happened, using the largest whole unit.
 * @param iso - UTC instant from the API.
 * @param now - Reference time in epoch milliseconds. Pass a value that is stable across server and client rendering to avoid hydration mismatches.
 * @returns A phrase like "2 days ago", or "just now" within a minute or for instants in the future.
 */
export function formatRelativeTime(iso: string, now: number) {
  const seconds = Math.floor((now - Date.parse(iso)) / 1000)
  for (const [unit, size] of units) {
    if (seconds >= size) {
      return relativeFormat.format(-Math.floor(seconds / size), unit)
    }
  }
  return 'just now'
}
