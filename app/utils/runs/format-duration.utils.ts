/**
 * Format run and step durations consistently across tables and summaries.
 * @module
 */

/**
 * Convert a measured duration to whole seconds and break it into readable units.
 * @param seconds - The non-negative duration in seconds from the run API.
 * @returns A duration with seconds and any applicable minutes or hours.
 */
export function formatDuration(seconds: number) {
  const rounded = Math.round(seconds)
  const hours = Math.floor(rounded / 3600)
  const minutes = Math.floor(rounded / 60) % 60
  const remainder = rounded % 60
  if (hours) {
    return `${hours}h ${minutes}m ${remainder}s`
  }
  return minutes ? `${minutes}m ${remainder}s` : `${remainder}s`
}
