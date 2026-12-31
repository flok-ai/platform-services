/**
 * Workflow registration and per-node step persistence.
 * @module
 */
import { RUN_STATUSES } from '../../../shared/enums/run-status.ts'
import { STEP_ROLES } from '../../../shared/enums/step-role.ts'
import { randomUUID } from 'node:crypto'
import { and, asc, eq, isNotNull, isNull, sql } from 'drizzle-orm'
import { STEP_FAILURE_CAUSES } from '../../../shared/enums/step-failure-cause.ts'
import type { CreateRunRequest, RunReportRequest, StepRole } from '../../../shared/utils/zod-schemas/run.schema.ts'
import type { StepFailureCause, StepReportRequest } from '../../../shared/utils/zod-schemas/step-report.schema.ts'
import { estimateStepCost } from './model-prices.utils.ts'
import type { Database } from '../../db/connection.ts'
import { issues, pullRequests, repositories, runs, steps } from '../../db/schema.ts'

/**
 * Register the Workflow once and link shared issue context. Repeat calls preserve the original run metadata.
 * @param db - Application client or isolated test database.
 * @param workflowUid - UID from the authenticated foreman pod's owner reference.
 * @param metadata - Validated registration payload.
 * @returns The stored run ID, or undefined when the repository is unregistered.
 */
export async function createRun(db: Database, workflowUid: string, metadata: CreateRunRequest): Promise<string | undefined> {
  const {
    repository, issueNumber, issue, ...fields
  } = metadata
  const [registered] = await db.select({ id: repositories.id }).from(repositories)
    .where(sql`lower(${repositories.fullName}) = lower(${repository})`)
  if (!registered) {
    return undefined
  }

  return db.transaction(async (tx) => {
    const [existingRun] = await tx.select({ id: runs.id }).from(runs).where(eq(runs.workflowUid, workflowUid))
    if (existingRun) {
      return existingRun.id
    }
    const [task] = await tx.insert(issues).values({
      repositoryId: registered.id,
      number: issueNumber,
      ...issue,
    }).onConflictDoUpdate({
      target: [issues.repositoryId, issues.number],
      set: {
        number: issueNumber,
        ...(issue ? { title: issue.title } : {}),
        ...(issue?.tldr != null
          ? {
            tldr: issue.tldr,
            tldrModel: issue.tldrModel,
            tldrSourceHash: issue.tldrSourceHash,
          }
          : {}),
      },
    }).returning({ id: issues.id })
    const [created] = await tx.insert(runs).values({
      id: randomUUID(),
      workflowUid,
      ...fields,
      repositoryId: registered.id,
      issueId: task!.id,
    })
      .onConflictDoNothing({ target: runs.workflowUid }).returning({ id: runs.id })
    if (created) {
      return created.id
    }
    const [existing] = await tx.select({ id: runs.id }).from(runs).where(eq(runs.workflowUid, workflowUid))
    return existing!.id
  })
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
    eq(steps.role, STEP_ROLES.PLANNER),
  ))
  return {
    step,
    planner,
  }
}

/**
 * Record the first report, truncate its summary and save role-validated run context atomically with cost.
 * @param db - Application client or isolated test database.
 * @param runId - Authenticated pod's run.
 * @param stepId - Authenticated pod's step.
 * @param podMetadata - Model and image metadata from the verified live pod.
 * @param podMetadata.model - Model ID used for cost estimation.
 * @param podMetadata.agentImage - Full image reference declared in the pod spec for the main container.
 * @param podMetadata.agentImageId - Image ID observed for the main container.
 * @param report - Validated report payload.
 * @returns The saved result, or undefined when the report loses to an earlier write.
 */
export async function recordStepReport(
  db: Database,
  runId: string,
  stepId: string,
  podMetadata: {
    model: string | null
    agentImage: string | null
    agentImageId: string | null
  },
  report: StepReportRequest,
): Promise<{
  costUsd: string | null
  cause: StepFailureCause | null
} | undefined> {
  const causes: Partial<Record<number, StepFailureCause>> = {
    75: STEP_FAILURE_CAUSES.UPSTREAM_UNAVAILABLE, // EX_TEMPFAIL denotes a temporary upstream failure.
    78: STEP_FAILURE_CAUSES.PRECONDITION_FAILED, // EX_CONFIG denotes a failed precondition.
    143: STEP_FAILURE_CAUSES.TIMED_OUT, // Argo stops timed-out pods with SIGTERM.
  }
  const {
    startedAt, finishedAt, exitCode, usage, stopSignal,
  } = report
  const cause = exitCode === 0 ? null : causes[exitCode] ?? stopSignal ?? STEP_FAILURE_CAUSES.UNCLASSIFIED
  const costUsd = estimateStepCost(podMetadata.model, usage)
  return db.transaction(async (tx) => {
    const [saved] = await tx.update(steps).set({
      model: podMetadata.model,
      agentImage: podMetadata.agentImage,
      agentImageId: podMetadata.agentImageId,
      summary: report.summary?.slice(0, 1500) ?? null,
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
    if (saved && (report.assessment !== undefined || report.branch != null)) {
      await tx.update(runs).set({
        assessment: report.assessment,
        // A later coder can fail before checkout; retain the known branch.
        branch: report.branch ?? undefined,
      }).where(eq(runs.id, runId))
    }
    if (saved?.costUsd != null) {
      await tx.update(runs).set({ costUsd: sql`${runs.costUsd} + ${saved.costUsd}` }).where(eq(runs.id, runId))
    }
    return saved
  })
}

/**
 * Look up a registered run for the verified Workflow and return its report scope.
 * @param db - Application client or isolated test database.
 * @param workflowUid - UID from the authenticated pod's Workflow owner reference.
 * @returns The run ID and registered repository, or undefined if unregistered.
 */
export async function findRunForReport(db: Database, workflowUid: string) {
  const [run] = await db.select({
    id: runs.id,
    repository: repositories.fullName,
  }).from(runs).innerJoin(repositories, eq(repositories.id, runs.repositoryId)).where(eq(runs.workflowUid, workflowUid))
  return run
}

/**
 * Save the first final report and shared PR context, deriving its cause from the earliest failed step.
 * @param db - Application client or isolated test database.
 * @param runId - ID of the authenticated Workflow's registered run.
 * @param report - Validated report for the run's registered repository.
 * @returns The stored run ID, or undefined when no row changed.
 */
export async function recordRunReport(db: Database, runId: string, report: RunReportRequest) {
  return db.transaction(async (tx) => {
    const [run] = await tx.select().from(runs).where(eq(runs.id, runId)).for('update')
    if (!run || run.reportedAt) {
      return undefined
    }
    const {
      prUrl, pullRequest, ...fields
    } = report
    let pullRequestId: string | null = null
    if (prUrl) {
      const number = Number(prUrl.split('/').at(-1))
      const [pr] = await tx.insert(pullRequests).values({
        repositoryId: run.repositoryId,
        number,
        issueId: run.issueId,
        ...pullRequest,
      }).onConflictDoUpdate({
        target: [pullRequests.repositoryId, pullRequests.number],
        set: {
          ...(run.issueId ? { issueId: run.issueId } : {}),
          ...(pullRequest ? { title: pullRequest.title } : {}),
          ...(pullRequest?.tldr != null
            ? {
              tldr: pullRequest.tldr,
              tldrModel: pullRequest.tldrModel,
              tldrSourceHash: pullRequest.tldrSourceHash,
            }
            : {}),
          number,
        },
      }).returning({ id: pullRequests.id })
      pullRequestId = pr!.id
    }
    const firstCause = tx.select({ cause: steps.cause }).from(steps).where(and(
      eq(steps.runId, runId),
      isNotNull(steps.reportedAt),
      isNotNull(steps.cause),
    )).orderBy(asc(steps.finishedAt), asc(steps.id)).limit(1)

    const [saved] = await tx.update(runs).set({
      ...fields,
      pullRequestId,
      durationSeconds: String(report.durationSeconds),
      reportedAt: new Date(),
      cause: report.status === RUN_STATUSES.SUCCEEDED ? null : sql`coalesce((${firstCause}), ${STEP_FAILURE_CAUSES.UNCLASSIFIED})`,
    }).where(and(eq(runs.id, runId), isNull(runs.reportedAt))).returning({ runId: runs.id })
    return saved
  })
}
