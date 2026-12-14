/**
 * Read which step panel a run page URL asks for.
 * @module
 */

/** The panel tabs a URL can select. */
export type StepPanelTab = 'overview' | 'transcript'

/** The step and tab a run page URL selects, with no step when only the run is shown. */
export type StepRoute = {
  stepId?: string
  tab: StepPanelTab
}

/**
 * Interpret the part of a run page path after the run ID: nothing, `steps/{stepId}` or
 * `steps/{stepId}/transcript`.
 * @param panel - The catch-all route param, an array of path segments or a single string.
 * @returns The selected step, lowercased, and tab, or undefined when the path is anything else, so the page can treat it as not found.
 */
export function parseStepRoute(panel: string | string[] | undefined): StepRoute | undefined {
  const parts = (Array.isArray(panel) ? panel : [panel ?? '']).filter(part => part !== '')
  if (!parts.length) {
    return { tab: 'overview' }
  }
  const [
    steps,
    stepId,
    tab,
    ...rest
  ] = parts
  if (steps !== 'steps' || !stepId || rest.length || (tab !== undefined && tab !== 'transcript')) {
    return undefined
  }
  return {
    stepId: stepId.toLowerCase(),
    tab: tab === 'transcript' ? 'transcript' : 'overview',
  }
}
