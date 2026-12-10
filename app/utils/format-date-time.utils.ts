const dateTimeFormat = new Intl.DateTimeFormat('en-US', {
  timeZone: 'UTC',
  year: 'numeric',
  month: 'short',
  day: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  timeZoneName: 'short',
  hourCycle: 'h23',
})

/**
 * Format an instant as an absolute UTC date and time, e.g. "Dec 9, 2026, 07:19 UTC".
 * @param iso - an ISO 8601 instant
 * @returns the formatted date and time
 */
export function formatDateTime(iso: string): string {
  return dateTimeFormat.format(new Date(iso))
}
