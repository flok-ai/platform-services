/**
 * Describe which runs a page of the runs table shows, e.g. "Showing 1–10 of 19 runs".
 * @param first - 1-based position of the first run on the page
 * @param last - 1-based position of the last run on the page
 * @param total - number of runs across all pages
 * @returns the label, using the singular for a single run
 */
export function formatPageRange(first: number, last: number, total: number): string {
  if (total === 1) {
    return 'Showing 1 run'
  }
  return `Showing ${first}–${last} of ${total} runs`
}
