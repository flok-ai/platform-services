/**
 * Match the run's stored turn caps to the steps that report them.
 * @module
 */

/**
 * Look up the turn cap of every step by step ID.
 *
 * The run stores caps by workflow step name, but a step only reports its role. A second coder step
 * is the conditional fix step, so it takes the 'coder-fix' cap.
 *
 * TODO(#115): this is a heuristic, not a lookup. It assumes the fix step is the second coder step
 * and breaks if the workflow adds steps or repeats a role. The reliable fix is for GET /api/runs/{id}
 * to expose the workflow step name on each step (the stored nodeId is internal and not exposed), so
 * the cap can be read by name. Replace this function with that lookup when the API has it.
 * @param steps - Steps in the order the API returns them.
 * @param caps - Configured caps from the run, or null when unavailable.
 * @returns The cap per step ID; steps without a known cap are mapped to undefined.
 */
export function turnCapsByStep(
  steps: {
    id: string
    role: string
  }[],
  caps: Record<string, number> | null,
) {
  let coderSteps = 0
  return new Map(steps.map((step) => {
    const name = step.role === 'coder' && coderSteps++ > 0 ? 'coder-fix' : step.role
    return [step.id, caps?.[name]]
  }))
}
