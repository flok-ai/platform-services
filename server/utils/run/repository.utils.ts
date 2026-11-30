/**
 * Workflow registration and per-node step persistence.
 * @module
 */
import { randomUUID } from 'node:crypto'
import { and, eq, isNull, sql } from 'drizzle-orm'
import type { CreateRunRequest, StepRole } from '../../../shared/utils/zod-schemas/run.schema.ts'
import type { StepFailureCause, StepReportRequest } from '../../../shared/utils/zod-schemas/step-report.schema.ts'
import { estimateStepCost } from './model-prices.utils.ts'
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
  const [step] = await db.select({
    id: steps.id,
    runId: steps.runId,
    nodeId: steps.nodeId,
    role: steps.role,
  }).from(steps).where(and(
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

/**
 * Record the first report and increment the run's total by the stored step cost.
 * @param db - Application client or isolated test database.
 * @param runId - Authenticated pod's run.
 * @param stepId - Authenticated pod's step.
 * @param model - Exact model ID from the live pod.
 * @param report - Validated report payload.
 * @returns The saved result, or undefined when the report loses to an earlier write.
 */
export async function recordStepReport(
  db: Database, runId: string, stepId: string, model: string | null, report: StepReportRequest,
): Promise<{
  costUsd: string | null
  cause: StepFailureCause | null
} | undefined> {
  // EX_CONFIG denotes a failed precondition. Argo stops timed-out pods with SIGTERM.
  const causes: Record<number, StepFailureCause> = {
    78: 'precondition',
    143: 'time-limit',
  }
  const {
    startedAt, finishedAt, exitCode, usage,
  } = report
  const cause = exitCode === 0 ? null : causes[exitCode] ?? 'unclassified'
  const costUsd = estimateStepCost(model, usage)
  return db.transaction(async (tx) => {
    const [saved] = await tx.update(steps).set({
      model,
      startedAt,
      finishedAt,
      reportedAt: new Date(),
      exitCode,
      cause,
      inputTokens: usage?.inputTokens ?? null,
      outputTokens: usage?.outputTokens ?? null,
      cacheReadInputTokens: usage?.cacheReadInputTokens ?? null,
      cacheWriteInputTokens: usage?.cacheWriteInputTokens ?? null,
      costUsd,
    }).where(and(eq(steps.id, stepId), eq(steps.runId, runId), isNull(steps.reportedAt)))
      .returning({
        costUsd: steps.costUsd,
        cause: steps.cause,
      })
    if (saved?.costUsd != null) {
      await tx.update(runs).set({ costUsd: sql`${runs.costUsd} + ${saved.costUsd}` }).where(eq(runs.id, runId))
    }
    return saved
  })
}
