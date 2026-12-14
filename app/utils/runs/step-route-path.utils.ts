/**
 * Build the URL that opens a step's panel on a run page.
 * @module
 */
import type { StepPanelTab } from './parse-step-route.utils.ts'

/**
 * Join a run page URL with the panel segments for a step and tab.
 * @param runPath - The run page path, without a trailing slash.
 * @param stepId - The step to open.
 * @param tab - The tab to show.
 * @returns `{runPath}/steps/{stepId}` for the overview, or the same with `/transcript` for the transcript.
 */
export function stepRoutePath(runPath: string, stepId: string, tab: StepPanelTab): string {
  const path = `${runPath}/steps/${encodeURIComponent(stepId)}`
  return tab === 'transcript' ? `${path}/transcript` : path
}
