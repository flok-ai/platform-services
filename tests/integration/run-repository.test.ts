import { afterAll, beforeAll, expect, test } from 'vitest'
import { randomUUID } from 'node:crypto'
import assert from 'node:assert/strict'
import { eq } from 'drizzle-orm'
import { issues, pullRequests, projects, repositories, runs, steps } from '../../server/db/schema.ts'
import { createRun, findOrCreateStep, recordRunReport, recordStepReport } from '../../server/utils/run/repository.utils.ts'
import { findRun, listRuns } from '../../server/utils/run/read-repository.utils.ts'
import type { StepFailureCause, StepReportRequest } from '../../shared/utils/zod-schemas/step-report.schema.ts'
import { runDetailSchema } from '../../shared/utils/zod-schemas/run-read.schema.ts'
import { createTestDatabase } from './support/database.ts'

let database: Awaited<ReturnType<typeof createTestDatabase>>
let connection: ReturnType<typeof database.connect>
beforeAll(async () => {
  database = await createTestDatabase()
  connection = database.connect()
})
afterAll(async () => {
  await connection?.pool.end()
  await database?.drop()
})

const metadata = {
  workflowType: 'initial-release',
  repository: 'flok-ai/infrastructure',
  issueNumber: 69,
  stepModels: {
    planner: 'example-model',
    coder: 'example-model',
  },
}

const emptyPodMetadata = {
  model: null,
  agentImage: null,
  agentImageId: null,
}

test('registers a workflow once with the original metadata', async () => {
  const workflowUid = randomUUID()
  const db = connection.db
  const ids = await Promise.all([createRun(db, workflowUid, metadata), createRun(db, workflowUid, metadata)])
  expect(ids[1]).toBe(ids[0])
  expect(await createRun(db, workflowUid, {
    ...metadata,
    repository: 'Flok-AI/Infrastructure',
    issueNumber: 1,
    workflowsVersion: 'v0.4.0',
    stepTurnCaps: { coder: 100 },
  })).toBe(ids[0])
  const rows = await db.select().from(runs).where(eq(runs.workflowUid, workflowUid))
  expect(rows).toEqual([
    {
      repositoryId: database.repositoryId,
      issueId: expect.any(String),
      pullRequestId: null,
      branch: null,
      assessment: null,
      stepModels: metadata.stepModels,
      workflowsVersion: null,
      stepTurnCaps: null,
      workflowType: metadata.workflowType,
      id: ids[0],
      workflowUid,
      createdAt: expect.any(Date),
      costUsd: '0.000000',
      status: null,
      durationSeconds: null,

      failures: null,
      reportedAt: null,
      cause: null,
    },
  ])
})

test('does not register an unknown repository', async () => {
  const workflowUid = randomUUID()
  const { db } = connection
  expect(await createRun(db, workflowUid, {
    ...metadata,
    repository: 'flok-ai/unmapped',
  })).toBeUndefined()
  expect(await db.select().from(runs).where(eq(runs.workflowUid, workflowUid))).toEqual([])
})

test('a second pod of the same role gets a distinct record and the same plan binding', async () => {
  const db = connection.db
  const workflowUid = randomUUID()
  expect(await findOrCreateStep(db, workflowUid, 'unregistered', 'coder')).toBeUndefined()
  const runId = await createRun(db, workflowUid, metadata)
  assert.ok(runId)
  const planner = await findOrCreateStep(db, workflowUid, 'planner-node', 'planner')
  expect(planner?.step.runId).toBe(runId)
  const [coder, repeated] = await Promise.all([findOrCreateStep(db, workflowUid, 'coder-node', 'coder'), findOrCreateStep(db, workflowUid, 'coder-node', 'coder')])
  expect(coder?.step.id).toBeDefined()
  expect(repeated).toEqual(coder)
  const secondCoder = await findOrCreateStep(db, workflowUid, 'other-coder-node', 'coder')
  expect(secondCoder?.step.id).toBeDefined()
  expect(secondCoder?.step.id).not.toBe(coder?.step.id)
  expect(secondCoder?.planner?.id).toBe(planner?.step.id)
  expect(await findOrCreateStep(db, workflowUid, 'planner-node', 'coder')).toBeUndefined()
  expect(await findOrCreateStep(db, workflowUid, 'other-planner-node', 'planner')).toBeUndefined()
})

test.each<[number, StepReportRequest['stopSignal'], StepFailureCause | null]>([
  [
    0,
    'credits_exhausted',
    null,
  ],
  [
    75,
    undefined,
    'upstream_unavailable',
  ],
  [
    75,
    'credits_exhausted',
    'upstream_unavailable',
  ],
  [
    78,
    'auth_failed',
    'precondition_failed',
  ],
  [
    143,
    'turn_limit_reached',
    'timed_out',
  ],
  [
    2,
    'credits_exhausted',
    'credits_exhausted',
  ],
  [
    1,
    'auth_failed',
    'auth_failed',
  ],
  [
    1,
    'turn_limit_reached',
    'turn_limit_reached',
  ],
  [
    1,
    'context_exceeded',
    'context_exceeded',
  ],
  [
    1,
    null,
    'unclassified',
  ],
  [
    1,
    undefined,
    'unclassified',
  ],
])('classifies step exit %i with stop signal %s as %s', async (exitCode, stopSignal, cause) => {
  const { db } = connection
  const workflowUid = randomUUID()
  const runId = await createRun(db, workflowUid, metadata)
  assert.ok(runId)
  const result = await findOrCreateStep(db, workflowUid, 'planner-node', 'planner')
  assert.ok(result)
  const saved = await recordStepReport(db, runId, result.step.id, emptyPodMetadata, {
    startedAt: '2026-12-09T07:19:13Z',
    finishedAt: '2026-12-09T07:19:50Z',
    exitCode,
    usage: null,
    ...(stopSignal === undefined ? {} : { stopSignal }),
  })
  expect(saved?.cause).toBe(cause)
})

test('keeps the first report and adds each stored, rounded step cost exactly once', async () => {
  const db = connection.db
  const workflowUid = randomUUID()
  const runId = await createRun(db, workflowUid, metadata)
  assert.ok(runId)
  const first = (await findOrCreateStep(db, workflowUid, 'coder-1', 'coder'))!.step
  const second = (await findOrCreateStep(db, workflowUid, 'coder-2', 'coder'))!.step
  const report = {
    startedAt: '2026-11-30T10:00:00Z',
    finishedAt: '2026-11-30T10:01:00Z',
    exitCode: 143,
    usage: {
      inputTokens: 22,
      outputTokens: null,
      cacheReadInputTokens: 20,
      cacheWriteInputTokens: null,
    },
  }
  const podMetadata = {
    ...emptyPodMetadata,
    model: 'openai/gpt-5.2-codex',
  }
  const results = await Promise.all([
    recordStepReport(db, runId, first.id, podMetadata, report),
    recordStepReport(db, runId, first.id, podMetadata, report),
    recordStepReport(db, runId, second.id, podMetadata, {
      ...report,
      exitCode: 78,
      usage: {
        ...report.usage,
        inputTokens: 2,
        cacheReadInputTokens: null,
      },
    }),
  ])
  expect(results.slice(0, 2).filter(Boolean)).toEqual([
    {
      costUsd: '0.000007',
      cause: 'timed_out',
    },
  ])
  expect(results[2]).toEqual({
    costUsd: '0.000004',
    cause: 'precondition_failed',
  })
  expect(await recordStepReport(db, runId, first.id, emptyPodMetadata, {
    ...report,
    exitCode: 0,
    usage: null,
  })).toBeUndefined()
  const [saved] = await db.select().from(steps).where(eq(steps.id, first.id))
  expect(saved).toMatchObject({
    ...podMetadata,
    reportedAt: expect.any(Date),
    inputTokens: 22,
    cacheReadInputTokens: 20,
    exitCode: 143,
    costUsd: '0.000007',
  })
  const [run] = await db.select().from(runs).where(eq(runs.id, runId))
  expect(run?.costUsd).toBe('0.000011')
})

test('stores a report with no cost for an unlisted model', async () => {
  const db = connection.db
  const workflowUid = randomUUID()
  const runId = await createRun(db, workflowUid, metadata)
  assert.ok(runId)
  const { id } = (await findOrCreateStep(db, workflowUid, 'reviewer', 'reviewer'))!.step
  expect(await recordStepReport(db, runId, id, {
    ...emptyPodMetadata,
    model: 'unlisted',
  }, {
    startedAt: '2026-11-30T10:00:00Z',
    finishedAt: '2026-11-30T10:01:00Z',
    exitCode: 1,
    usage: {
      inputTokens: 100,
      outputTokens: 100,
      cacheReadInputTokens: 0,
      cacheWriteInputTokens: null,
    },
  })).toEqual({
    costUsd: null,
    cause: 'unclassified',
  })
  const [run] = await db.select().from(runs).where(eq(runs.id, runId))
  expect(run?.costUsd).toBe('0.000000')
})

test('records one concurrent report and uses the earliest finished step with a cause', async () => {
  const db = connection.db
  const workflowUid = randomUUID()
  const runId = await createRun(db, workflowUid, metadata)
  assert.ok(runId)
  const first = (await findOrCreateStep(db, workflowUid, 'first', 'planner'))!.step
  const later = (await findOrCreateStep(db, workflowUid, 'later', 'coder'))!.step
  const report = {
    startedAt: '2026-11-30T10:00:00Z',
    finishedAt: '2026-11-30T10:05:00Z',
    exitCode: 143,
    usage: null,
  }
  await recordStepReport(db, runId, later.id, emptyPodMetadata, report)
  await recordStepReport(db, runId, first.id, emptyPodMetadata, {
    ...report,
    finishedAt: '2026-11-30T10:01:00Z',
    exitCode: 75,
  })
  const finalReport = {
    status: 'Failed',
    durationSeconds: 734.25,
    prUrl: null,
    failures: [
      {
        displayName: 'planner',
        templateName: 'planner',
        phase: 'Failed',
        message: 'Error (exit code 75)',
        podName: 'planner-pod',
        finishedAt: '2026-11-30T10:01:00Z',
      },
    ],
  } as const
  const payload = {
    ...finalReport,
    failures: [...finalReport.failures],
  }
  const results = await Promise.all([recordRunReport(db, runId, payload), recordRunReport(db, runId, payload)])
  expect(results.filter(Boolean)).toEqual([{ runId }])
  const [saved] = await db.select().from(runs).where(eq(runs.id, runId))
  expect(saved).toMatchObject({
    status: payload.status,
    failures: payload.failures,
    pullRequestId: null,
    durationSeconds: '734.3',
    cause: 'upstream_unavailable',
    reportedAt: expect.any(Date),
  })
  await expect(recordRunReport(db, runId, {
    ...payload,
    status: 'Succeeded',
    failures: [],
  })).resolves.toBeUndefined()
  expect(await db.select().from(runs).where(eq(runs.id, runId))).toEqual([saved])
})

test.each([['Succeeded', null], ['Error', 'unclassified']] as const)('stores %s with empty failures and no failed step', async (status, cause) => {
  const db = connection.db
  const runId = await createRun(db, randomUUID(), metadata)
  assert.ok(runId)
  await expect(recordRunReport(db, runId, {
    status,
    durationSeconds: 0,
    prUrl: null,
    failures: [],
  })).resolves.toEqual({ runId })
  const [saved] = await db.select().from(runs).where(eq(runs.id, runId))
  expect(saved).toMatchObject({
    status,
    cause,
    failures: [],
  })
})

test('reads summaries and the selected run’s steps without internal fields', async () => {
  const db = connection.db
  const olderId = randomUUID()
  const newerId = randomUUID()
  const finishedStepId = randomUUID()
  const pendingStepId = randomUUID()
  const [issue] = await db.insert(issues).values({
    repositoryId: database.repositoryId,
    number: 777,
  }).returning()
  await db.insert(runs).values([
    {
      id: olderId,
      repositoryId: database.repositoryId,
      createdAt: new Date('2026-01-01T00:00:00Z'),
    },
    {
      id: newerId,
      repositoryId: database.repositoryId,
      issueId: issue!.id,
      createdAt: new Date('2026-01-02T00:00:00Z'),
      status: 'Failed',
      durationSeconds: '12.3',
      costUsd: '0.012345',
    },
  ])
  await db.insert(steps).values([
    {
      id: pendingStepId,
      runId: newerId,
      role: 'reviewer',
    },
    {
      id: finishedStepId,
      runId: newerId,
      role: 'planner',
      nodeId: 'internal-node',
      model: 'example-model',
      startedAt: '2026-01-02T00:00:00Z',
      finishedAt: '2026-01-02T00:00:02.500Z',
      exitCode: 143,
      cause: 'timed_out',
      inputTokens: 10,
      costUsd: '0.012345',
    },
    {
      id: randomUUID(),
      runId: olderId,
      role: 'coder',
    },
  ])

  const summaries = (await listRuns(db)).filter(run => run.id === olderId || run.id === newerId)
  expect(summaries.map(run => run.id)).toEqual([newerId, olderId])
  expect(summaries[0]).toEqual({
    id: newerId,
    repository: metadata.repository,
    repositoryId: database.repositoryId,
    repositorySlug: 'flok-ai-infrastructure',
    projectId: expect.any(String),
    projectSlug: 'flok',
    projectName: 'Flok',
    issueNumber: 777,
    issue: {
      number: 777,
      title: null,
      tldr: null,
    },
    pullRequest: null,
    prUrl: null,
    status: 'Failed',
    durationSeconds: 12.3,
    costUsd: 0.012345,
    createdAt: '2026-01-02T00:00:00.000Z',
    steps: [
      {
        role: 'planner',
        status: 'Failed',
      },
      {
        role: 'reviewer',
        status: null,
      },
    ],
  })
  expect(summaries[1]).toMatchObject({
    status: null,
    durationSeconds: null,
    steps: [
      {
        role: 'coder',
        status: null,
      },
    ],
  })

  const detail = await findRun(db, newerId)
  expect(detail).toEqual({
    ...summaries[0],
    workflowsVersion: null,
    stepTurnCaps: null,
    branch: null,
    assessment: null,
    steps: [
      {
        id: finishedStepId,
        role: 'planner',
        model: 'example-model',
        agentImage: null,
        agentImageId: null,
        startedAt: '2026-01-02T00:00:00.000Z',
        status: 'Failed',
        exitCode: 143,
        cause: 'timed_out',
        summary: null,
        durationSeconds: 2.5,
        inputTokens: 10,
        outputTokens: null,
        cacheReadInputTokens: null,
        cacheWriteInputTokens: null,
        costUsd: 0.012345,
      },
      {
        id: pendingStepId,
        role: 'reviewer',
        model: null,
        agentImage: null,
        agentImageId: null,
        startedAt: null,
        status: null,
        exitCode: null,
        cause: null,
        summary: null,
        durationSeconds: null,
        inputTokens: null,
        outputTokens: null,
        cacheReadInputTokens: null,
        cacheWriteInputTokens: null,
        costUsd: null,
      },
    ],
  })
  expect(runDetailSchema.safeParse(detail).success).toBe(true)
  expect(await findRun(db, randomUUID())).toBeUndefined()
  const noStepsId = randomUUID()
  await db.insert(runs).values({
    id: noStepsId,
    repositoryId: database.repositoryId,
  })
  expect(await findRun(db, noStepsId)).toMatchObject({
    id: noStepsId,
    issue: null,
    pullRequest: null,
    branch: null,
    assessment: null,
    issueNumber: null,
    prUrl: null,
    steps: [],
  })
  expect((await listRuns(db)).find(run => run.id === noStepsId)).toMatchObject({
    issue: null,
    pullRequest: null,
    issueNumber: null,
    prUrl: null,
    steps: [],
  })
})

test('run reads follow the current project when a repository moves', async () => {
  const { db } = connection
  const [original] = await db.select().from(repositories).where(eq(repositories.id, database.repositoryId))
  const [target] = await db.select().from(projects).where(eq(projects.name, 'AKS Architect'))
  assert.ok(original && target)

  const runId = await createRun(db, randomUUID(), metadata)
  assert.ok(runId)
  const [before] = await db.select().from(runs).where(eq(runs.id, runId))
  await db.update(repositories).set({
    projectId: target.id,
    updatedAt: new Date(),
  }).where(eq(repositories.id, original.id))
  try {
    const membership = {
      repositoryId: original.id,
      projectId: target.id,
      projectName: target.name,
      projectSlug: target.slug,
    }
    expect((await listRuns(db, { projectId: original.projectId })).some(run => run.id === runId)).toBe(false)
    expect((await listRuns(db, { repositoryId: original.id })).find(run => run.id === runId)).toMatchObject(membership)
    expect(await findRun(db, runId)).toMatchObject(membership)
    expect((await listRuns(db)).find(run => run.id === runId)).toMatchObject(membership)
    expect((await db.select().from(runs).where(eq(runs.id, runId)))[0]).toEqual(before)
  } finally {
    await db.update(repositories).set({
      projectId: original.projectId,
      updatedAt: new Date(),
    }).where(eq(repositories.id, original.id))
  }
})

test('shares issue context, preserves generated TLDRs, and stores report context once', async () => {
  const { db } = connection
  const context = {
    title: 'Original',
    tldr: 'Keep me',
    tldrModel: 'model',
    tldrSourceHash: 'a'.repeat(64),
  }
  const uid = randomUUID()
  const runId = (await createRun(db, uid, {
    ...metadata,
    issueNumber: 117,
    issue: context,
  }))!
  const otherId = (await createRun(db, randomUUID(), {
    ...metadata,
    issueNumber: 117,
    issue: {
      ...context,
      title: 'Updated',
      tldr: null,
      tldrModel: null,
      tldrSourceHash: null,
    },
  }))!
  const [run, other] = await Promise.all([db.select().from(runs).where(eq(runs.id, runId)), db.select().from(runs).where(eq(runs.id, otherId))])
  expect(run[0]!.issueId).toBe(other[0]!.issueId)
  expect((await db.select().from(issues).where(eq(issues.id, run[0]!.issueId!)))[0]).toMatchObject({
    ...context,
    title: 'Updated',
  })
  const planner = (await findOrCreateStep(db, uid, 'planner', 'planner'))!.step
  const coder = (await findOrCreateStep(db, uid, 'coder', 'coder'))!.step
  const report = {
    startedAt: '2026-12-01T00:00:00Z',
    finishedAt: '2026-12-01T00:01:00Z',
    exitCode: 0,
    usage: null,
  }
  const assessment = {
    version: 1,
    kind: 'fix',
    estimatedMinutes: 45,
    specification: 'detailed',
    rationale: 'Contained',
  } as const
  await recordStepReport(db, runId, planner.id, emptyPodMetadata, {
    ...report,
    assessment,
    summary: 'x'.repeat(2000),
  })
  await recordStepReport(db, runId, coder.id, emptyPodMetadata, {
    ...report,
    branch: 'agent/117',
  })
  expect(await recordStepReport(db, runId, coder.id, emptyPodMetadata, {
    ...report,
    branch: 'overwrite',
  })).toBeUndefined()
  expect((await db.select().from(steps).where(eq(steps.id, planner.id)))[0]!.summary).toBe('x'.repeat(1500))
  const fixCoder = (await findOrCreateStep(db, uid, 'coder-fix', 'coder'))!.step
  expect(await recordStepReport(db, runId, fixCoder.id, emptyPodMetadata, {
    ...report,
    exitCode: 1,
    branch: null,
  })).toBeDefined()
  expect((await db.select().from(steps).where(eq(steps.id, fixCoder.id)))[0]!.exitCode).toBe(1)
  expect((await db.select().from(runs).where(eq(runs.id, runId)))[0]!.branch).toBe('agent/117')
  const finalReport = {
    status: 'Succeeded',
    durationSeconds: 60,
    prUrl: 'https://github.com/flok-ai/infrastructure/pull/117',
    failures: [],
    pullRequest: context,
  } as const
  await recordRunReport(db, runId, {
    ...finalReport,
    failures: [],
  })
  expect(await recordRunReport(db, runId, {
    ...finalReport,
    failures: [],
    pullRequest: {
      ...context,
      title: 'Overwrite',
    },
  })).toBeUndefined()
  const [saved] = await db.select().from(runs).where(eq(runs.id, runId))
  expect(saved).toMatchObject({
    branch: 'agent/117',
  })
  expect(saved?.assessment).toEqual(assessment)
  expect((await db.select().from(pullRequests).where(eq(pullRequests.id, saved!.pullRequestId!)))[0]).toMatchObject({
    ...context,
    repositoryId: database.repositoryId,
    number: 117,
    issueId: saved!.issueId,
    state: null,
    mergedAt: null,
    closedAt: null,
    refreshedAt: null,
  })
  const mergedAt = new Date('2026-12-02T03:04:05Z')
  await db.update(pullRequests).set({
    state: 'merged',
    mergedAt,
    closedAt: mergedAt,
  }).where(eq(pullRequests.id, saved!.pullRequestId!))
  const detail = await findRun(db, runId)
  expect(runDetailSchema.parse(detail)).toEqual(detail)
  expect(detail?.steps.find(step => step.id === planner.id)?.summary).toBe('x'.repeat(1500))
  const summary = (await listRuns(db)).find(run => run.id === runId)
  expect(summary).toMatchObject({
    issue: {
      number: 117,
      title: 'Updated',
      tldr: context.tldr,
    },
    pullRequest: {
      number: 117,
      title: context.title,
    },
  })
  expect(summary).not.toHaveProperty('assessment')
  expect(summary?.pullRequest).not.toHaveProperty('tldr')
  expect(summary?.issue).not.toHaveProperty('tldrModel')
  expect(detail?.pullRequest).not.toHaveProperty('tldrSourceHash')
  expect(detail).toMatchObject({
    issueNumber: 117,
    prUrl: finalReport.prUrl,
    issue: {
      number: 117,
      title: 'Updated',
      tldr: context.tldr,
    },
    pullRequest: {
      number: 117,
      url: finalReport.prUrl,
      title: context.title,
      tldr: context.tldr,
      state: 'merged',
      mergedAt: mergedAt.toISOString(),
      closedAt: mergedAt.toISOString(),
    },
    branch: 'agent/117',
    assessment: {
      ...assessment,
      size: 'small',
    },
  })
})

test.each([
  [1, 'trivial'],
  [14, 'trivial'],
  [15, 'small'],
  [59, 'small'],
  [60, 'medium'],
  [239, 'medium'],
  [240, 'large'],
  [959, 'large'],
  [960, 'x_large'],
  [100_000, 'x_large'],
])('stores an assessment of %i minutes and reads it as %s', async (estimatedMinutes, size) => {
  const { db } = connection
  const uid = randomUUID()
  const runId = (await createRun(db, uid, metadata))!
  const { step } = (await findOrCreateStep(db, uid, 'planner', 'planner'))!
  const assessment = {
    version: 1,
    kind: 'fix',
    estimatedMinutes,
    specification: 'detailed',
    rationale: 'Contained change',
  } as const

  await recordStepReport(db, runId, step.id, emptyPodMetadata, {
    startedAt: '2026-12-01T00:00:00Z',
    finishedAt: '2026-12-01T00:01:00Z',
    exitCode: 0,
    usage: null,
    assessment,
  })

  const [stored] = await db.select({ assessment: runs.assessment }).from(runs).where(eq(runs.id, runId))
  expect(stored?.assessment).toEqual(assessment)
  expect(runDetailSchema.parse(await findRun(db, runId)).assessment).toEqual({
    ...assessment,
    size,
  })
})
