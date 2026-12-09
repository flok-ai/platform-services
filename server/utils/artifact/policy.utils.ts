/**
 * Artifact access policy: decides, from the trusted step context, whether a
 * caller may read, create or update an exact reference.
 * @module
 */
import { STEP_ROLES } from '../../../shared/enums/step-role.ts'
import type { ArtifactRef, StepContext } from '../../../shared/types/artifact.ts'
import { readStepContext } from './context.utils.ts'

/**
 * Action a caller may be granted on an artifact reference. Create and update stay
 * distinct, mirroring Azure's create (`c`) and write (`w`) SAS permissions, even
 * though the POC planner currently holds both.
 */
export type ArtifactAction = 'create' | 'read' | 'update'

/**
 * Whether two references name the same run, producing step and slot.
 * @param left - First logical artifact slot.
 * @param right - Second logical artifact slot.
 * @returns Whether run, producing step and slot name all match.
 */
export function sameArtifactReference(left: ArtifactRef, right: ArtifactRef): boolean {
  return left.runId === right.runId && left.producerStepId === right.producerStepId && left.name === right.name
}

/**
 * Role access policy for one reference and action.
 * - `planner`: creates and updates its own `plan` outputs; reads nothing.
 * - `coder` and `reviewer`: read `plan` references among its inputs and outputs; writes nothing.
 * - All three roles can create and update their own transcript, with no read access.
 * - Any other step role, or an invalid context: no access.
 *
 * Check {@link isArtifactVisible} first: a visible artifact with a missing action is a 403.
 * @param step - Trusted step context.
 * @param reference - Exact artifact slot targeted by the operation.
 * @param action - Requested capability; create and update are distinct.
 * @returns Whether role policy and exact bindings grant the action; invalid contexts grant nothing.
 */
export function canAccessArtifact(step: StepContext, reference: ArtifactRef, action: ArtifactAction): boolean {
  // Fail closed even for typed values supplied by unvalidated JavaScript callers.
  if (!readStepContext({ step }).ok) {
    return false
  }
  if (reference.name === 'transcript') {
    return (action === 'create' || action === 'update')
      && (step.role === STEP_ROLES.PLANNER || step.role === STEP_ROLES.CODER || step.role === STEP_ROLES.REVIEWER)
      && reference.runId === step.runId && reference.producerStepId === step.stepId
  }
  if (reference.name !== 'plan') {
    return false
  }
  if (step.role === STEP_ROLES.PLANNER) {
    return (action === 'create' || action === 'update') && step.outputs.some(ref => sameArtifactReference(ref, reference))
  }
  if (step.role === STEP_ROLES.CODER || step.role === STEP_ROLES.REVIEWER) {
    return action === 'read' && [...step.inputs, ...step.outputs].some(ref => sameArtifactReference(ref, reference))
  }
  return false
}

/**
 * Whether the caller holds any action on the reference. Invisible artifacts are
 * reported as 404 so that a caller cannot learn whether they exist.
 * @param step - Trusted caller context with server-derived bindings.
 * @param reference - Exact artifact slot whose visibility is checked.
 * @returns Whether the caller holds any action on the slot.
 */
export function isArtifactVisible(step: StepContext, reference: ArtifactRef): boolean {
  return ([
    'create',
    'read',
    'update',
  ] as const).some(action => canAccessArtifact(step, reference, action))
}

/**
 * References the caller may read, for discovery. They need not be registered;
 * listing returns only the records that exist.
 * @param step - Trusted step context.
 * @returns Bound references granted read access, or an empty list for invalid or write-only contexts.
 */
export function readableArtifactReferences(step: StepContext): ArtifactRef[] {
  if (!readStepContext({ step }).ok) {
    return []
  }
  return [...step.inputs, ...step.outputs].filter(ref => canAccessArtifact(step, ref, 'read'))
}
