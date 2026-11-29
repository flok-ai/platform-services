/**
 * Workflow registration and per-node step persistence.
 * @module
 */
import { randomUUID } from 'node:crypto'
import { and, eq } from 'drizzle-orm'
import type { CreateRunRequest, StepRole } from '../../../shared/utils/zod-schemas/run.schema.ts'
import type { Database } from '../../db/connection.ts'
import { runs, steps } from '../../db/schema.ts'

/**
 * Register the Workflow once, keeping its original metadata on repeat calls.
 * @param db - Application client or isolated test database.
 * @param workflowUid - UID from the authenticated foreman pod's owner reference.
 * @param metadata - Validated registration payload.
 * @returns The stored run ID.
 */
export async function createRun(db: Database, workflowUid: string, metadata: CreateRunRequest): Promise<string> {
  const [created] = await db.insert(runs).values({
    id: randomUUID(),
    workflowUid,
    ...metadata,
  })
    .onConflictDoNothing({ target: runs.workflowUid }).returning({ id: runs.id })
  if (created) {
    return created.id
  }
  const [existing] = await db.select({ id: runs.id }).from(runs).where(eq(runs.workflowUid, workflowUid))
  return existing!.id
}

/**
 * Establish a pod's step and its run's plan binding after authenticating the pod.
 * @param db - Application client or isolated test database.
 * @param workflowUid - UID from the verified pod's Workflow owner reference.
 * @param nodeId - Argo node ID annotation from that pod.
 * @param role - Role from the verified ServiceAccount.
 * @returns The step and optional plan producer, or undefined for an unknown run or conflicting step.
 */
export async function findOrCreateStep(db: Database, workflowUid: string, nodeId: string, role: StepRole) {
  const [run] = await db.select({ id: runs.id }).from(runs).where(eq(runs.workflowUid, workflowUid))
  if (!run) {
    return undefined
  }
  await db.insert(steps).values({
    id: randomUUID(),
    runId: run.id,
    nodeId,
    role,
  }).onConflictDoNothing()
  const [step] = await db.select().from(steps).where(and(
    eq(steps.runId, run.id),
    eq(steps.nodeId, nodeId),
    eq(steps.role, role),
  ))
  if (!step) {
    return undefined
  }
  const [planner] = await db.select({ id: steps.id }).from(steps).where(and(
    eq(steps.runId, run.id),
    eq(steps.role, 'planner'),
  ))
  return {
    step,
    planner,
  }
}
