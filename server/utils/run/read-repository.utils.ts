/**
 * Read projections for run summaries and detail.
 * @module
 */
import { RUN_STATUSES } from '../../../shared/enums/run-status.ts'
import { deriveTaskSize } from '../../../shared/utils/derive-task-size.utils.ts'
import { and, asc, desc, eq, sql } from 'drizzle-orm'
import type { SQL, GetColumnData } from 'drizzle-orm'
import type { RunDetail, RunSummary } from '../../../shared/utils/zod-schemas/run-read.schema.ts'
import type { Database } from '../../db/connection.ts'
import { issues, pullRequests, projects, repositories, runs, steps } from '../../db/schema.ts'

const runFields = {
  id: runs.id,
  repository: repositories.fullName,
  repositoryId: runs.repositoryId,
  repositorySlug: repositories.slug,
  projectId: projects.id,
  projectSlug: projects.slug,
  projectName: projects.name,
  issueNumber: sql<number | null>`${issues.number}`,
  issueTitle: issues.title,
  issueTldr: issues.tldr,
  prNumber: sql<number | null>`${pullRequests.number}`,
  prTitle: pullRequests.title,
  prUrl: sql<string | null>`(select 'https://github.com/' || ${repositories.fullName} || '/pull/' || number from pull_requests where id = ${runs.pullRequestId})`,
  status: runs.status,
  durationSeconds: runs.durationSeconds,
  costUsd: runs.costUsd,
  createdAt: runs.createdAt,
}

// A step has an outcome once it reports an exit code.
function stepStatus(exitCode: number | null) {
  return exitCode === null ? null : exitCode === 0 ? RUN_STATUSES.SUCCEEDED : RUN_STATUSES.FAILED
}

function toSummary(row: {
  [Field in keyof typeof runFields]: (typeof runFields)[Field] extends SQL<infer T> ? T : GetColumnData<Extract<(typeof runFields)[Field], import('drizzle-orm').Column>>
}): Omit<RunSummary, 'steps'> {
  const {
    issueNumber, issueTitle, issueTldr, prNumber, prTitle, ...fields
  } = row
  return {
    ...fields,
    issueNumber,
    issue: issueNumber === null
      ? null
      : {
        number: issueNumber,
        title: issueTitle,
        tldr: issueTldr,
      },
    pullRequest: prNumber === null
      ? null
      : {
        number: prNumber,
        title: prTitle,
      },
    durationSeconds: row.durationSeconds === null ? null : Number(row.durationSeconds),
    costUsd: Number(row.costUsd),
    createdAt: row.createdAt.toISOString(),
  }
}

// Role and outcome of every reported step of the runs in scope, grouped by run in start order.
async function listStepSummaries(db: Database, scope: SQL | undefined) {
  const rows = await db.select({
    runId: steps.runId,
    role: steps.role,
    exitCode: steps.exitCode,
  }).from(steps)
    .innerJoin(runs, eq(runs.id, steps.runId))
    .innerJoin(repositories, eq(repositories.id, runs.repositoryId))
    .innerJoin(projects, eq(projects.id, repositories.projectId))
    .where(scope)
    .orderBy(asc(steps.startedAt), asc(steps.id))
  const byRun = new Map<string, RunSummary['steps']>()
  for (const {
    runId, role, exitCode,
  } of rows) {
    const summaries = byRun.get(runId) ?? []
    summaries.push({
      role,
      status: stepStatus(exitCode),
    })
    byRun.set(runId, summaries)
  }
  return byRun
}

/**
 * List recorded runs newest first, with stable ordering for equal creation times.
 * @param db - Application client or isolated test database.
 * @param filter - Optional scope. `projectId` keeps runs of repositories currently in that project, and `repositoryId` keeps runs of that repository.
 * @param filter.projectId
 * @param filter.repositoryId
 * @returns Run summaries, including runs that have yet to report an outcome. Each carries the role and outcome of its reported steps in start order, an empty list for a run that has reported none.
 */
export async function listRuns(db: Database, filter: {
  projectId?: string
  repositoryId?: string
} = {}): Promise<RunSummary[]> {
  const scope = and(
    filter.projectId === undefined ? undefined : eq(projects.id, filter.projectId),
    filter.repositoryId === undefined ? undefined : eq(repositories.id, filter.repositoryId),
  )
  const rows = await db.select(runFields).from(runs)
    .leftJoin(issues, eq(issues.id, runs.issueId))
    .leftJoin(pullRequests, eq(pullRequests.id, runs.pullRequestId))
    .innerJoin(repositories, eq(repositories.id, runs.repositoryId))
    .innerJoin(projects, eq(projects.id, repositories.projectId))
    .where(scope)
    .orderBy(desc(runs.createdAt), desc(runs.id))
  const stepSummaries = await listStepSummaries(db, scope)
  return rows.map(row => ({
    ...toSummary(row),
    steps: stepSummaries.get(row.id) ?? [],
  }))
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
      branch: runs.branch,
      assessment: runs.assessment,
      prTldr: pullRequests.tldr,
      prState: pullRequests.state,
      prMergedAt: pullRequests.mergedAt,
      prClosedAt: pullRequests.closedAt,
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
      summary: steps.summary,
      inputTokens: steps.inputTokens,
      outputTokens: steps.outputTokens,
      cacheReadInputTokens: steps.cacheReadInputTokens,
      cacheWriteInputTokens: steps.cacheWriteInputTokens,
      costUsd: steps.costUsd,
    },
  }).from(runs)
    .leftJoin(issues, eq(issues.id, runs.issueId))
    .leftJoin(pullRequests, eq(pullRequests.id, runs.pullRequestId))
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
    workflowsVersion, stepTurnCaps, branch, assessment, prTldr, prState, prMergedAt, prClosedAt, ...summary
  } = first.run
  const projected = toSummary(summary)
  return {
    ...projected,
    pullRequest: projected.pullRequest === null
      ? null
      : {
        ...projected.pullRequest,
        url: projected.prUrl!,
        tldr: prTldr,
        state: prState,
        mergedAt: prMergedAt?.toISOString() ?? null,
        closedAt: prClosedAt?.toISOString() ?? null,
      },
    branch,
    assessment: assessment == null
      ? null
      : {
        ...assessment,
        size: deriveTaskSize(assessment.estimatedMinutes),
      },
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
          startedAt: startedAt === null ? null : new Date(startedAt).toISOString(),
          status: stepStatus(step.exitCode),
          durationSeconds: startedAt && finishedAt ? (Date.parse(finishedAt) - Date.parse(startedAt)) / 1000 : null,
          costUsd: costUsd === null ? null : Number(costUsd),
        },
      ]
    }),
  }
}
