/**
 * Read projections for run summaries and detail.
 * @module
 */
import { RUN_STATUSES } from '../../../shared/enums/run-status.ts'
import { and, asc, desc, eq } from 'drizzle-orm'
import type { GetColumnData } from 'drizzle-orm'
import type { RunDetail, RunSummary } from '../../../shared/utils/zod-schemas/run-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { projects, repositories, runs, steps } from '../../db/schema.ts'

const runFields = {
  id: runs.id,
  repository: repositories.fullName,
  repositoryId: runs.repositoryId,
  repositorySlug: repositories.slug,
  projectId: projects.id,
  projectSlug: projects.slug,
  projectName: projects.name,
  issueNumber: runs.issueNumber,
  prUrl: runs.prUrl,
  status: runs.status,
  durationSeconds: runs.durationSeconds,
  costUsd: runs.costUsd,
  createdAt: runs.createdAt,
}

function toSummary(row: {
  [Field in keyof typeof runFields]: GetColumnData<(typeof runFields)[Field]>
}): RunSummary {
  return {
    ...row,
    durationSeconds: row.durationSeconds === null ? null : Number(row.durationSeconds),
    costUsd: Number(row.costUsd),
    createdAt: row.createdAt.toISOString(),
  }
}

/**
 * List recorded runs newest first, with stable ordering for equal creation times.
 * @param db - Application client or isolated test database.
 * @param filter - Optional scope. `projectId` keeps runs of repositories currently in that project, and `repositoryId` keeps runs of that repository.
 * @param filter.projectId
 * @param filter.repositoryId
 * @returns Run summaries, including runs that have yet to report an outcome.
 */
export async function listRuns(db: Database, filter: {
  projectId?: string
  repositoryId?: string
} = {}): Promise<RunSummary[]> {
  const rows = await db.select(runFields).from(runs)
    .innerJoin(repositories, eq(repositories.id, runs.repositoryId))
    .innerJoin(projects, eq(projects.id, repositories.projectId))
    .where(and(
      filter.projectId === undefined ? undefined : eq(projects.id, filter.projectId),
      filter.repositoryId === undefined ? undefined : eq(repositories.id, filter.repositoryId),
    ))
    .orderBy(desc(runs.createdAt), desc(runs.id))
  return rows.map(toSummary)
}

/**
 * Fetch a run and its steps from a single snapshot of reporting data.
 * @param db - Application client or isolated test database.
 * @param runId - Validated logical run ID.
 * @returns The run with steps in start order, or undefined if the run is absent.
 */
export async function findRun(db: Database, runId: string): Promise<RunDetail | undefined> {
  const rows = await db.select({
    run: {
      ...runFields,
      workflowsVersion: runs.workflowsVersion,
      stepTurnCaps: runs.stepTurnCaps,
    },
    step: {
      id: steps.id,
      role: steps.role,
      model: steps.model,
      agentImage: steps.agentImage,
      agentImageId: steps.agentImageId,
      startedAt: steps.startedAt,
      finishedAt: steps.finishedAt,
      exitCode: steps.exitCode,
      cause: steps.cause,
      inputTokens: steps.inputTokens,
      outputTokens: steps.outputTokens,
      cacheReadInputTokens: steps.cacheReadInputTokens,
      cacheWriteInputTokens: steps.cacheWriteInputTokens,
      costUsd: steps.costUsd,
    },
  }).from(runs)
    .innerJoin(repositories, eq(repositories.id, runs.repositoryId))
    .innerJoin(projects, eq(projects.id, repositories.projectId))
    .leftJoin(steps, eq(steps.runId, runs.id))
    .where(eq(runs.id, runId))
    .orderBy(asc(steps.startedAt), asc(steps.id))
  const [first] = rows
  if (!first) {
    return undefined
  }

  const {
    workflowsVersion, stepTurnCaps, ...summary
  } = first.run
  return {
    ...toSummary(summary),
    workflowsVersion,
    stepTurnCaps,
    steps: rows.flatMap(({ step }) => {
      if (!step) {
        return []
      }
      const {
        startedAt, finishedAt, costUsd, ...fields
      } = step
      return [
        {
          ...fields,
          status: step.exitCode === null ? null : step.exitCode === 0 ? RUN_STATUSES.SUCCEEDED : RUN_STATUSES.FAILED,
          durationSeconds: startedAt && finishedAt ? (Date.parse(finishedAt) - Date.parse(startedAt)) / 1000 : null,
          costUsd: costUsd === null ? null : Number(costUsd),
        },
      ]
    }),
  }
}
