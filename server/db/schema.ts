/**
 * Drizzle schema for artifact persistence and the workflow tables it references.
 * Migrations are generated from this file (`npm run db:generate`).
 * @module
 */
import { ARTIFACT_STATES } from '../../shared/enums/artifact-state.ts'
import { RUN_STATUSES } from '../../shared/enums/run-status.ts'
import { STEP_ROLES } from '../../shared/enums/step-role.ts'
import { sql } from 'drizzle-orm'
import { bigint, check, index, integer, jsonb, numeric, pgTable, text, timestamp, unique, uniqueIndex, uuid } from 'drizzle-orm/pg-core'
import type { RunReportRequest, RunStatus, StepRole } from '../../shared/utils/zod-schemas/run.schema.ts'
import { STEP_FAILURE_CAUSES } from '../../shared/enums/step-failure-cause.ts'
import type { StepFailureCause } from '../../shared/utils/zod-schemas/step-report.schema.ts'
import type { ArtifactState } from '../../shared/utils/zod-schemas/artifact.schema.ts'

const failureCauses = sql.raw(Object.values(STEP_FAILURE_CAUSES).map(cause => `'${cause}'`).join(', '))

/** A group of repositories shown together in run history. */
export const projects = pgTable('projects', {
  id: uuid('id').primaryKey().defaultRandom(),
  name: text('name').notNull().unique(),
  // URL path segment: lowercase words joined by hyphens. 'all' is reserved for the all-projects view.
  slug: text('slug').notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [check('projects_slug_check', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND ${table.slug} <> 'all'`)])

/** A registered GitHub repository and its current project. */
export const repositories = pgTable('repositories', {
  id: uuid('id').primaryKey().defaultRandom(),
  projectId: uuid('project_id').notNull().references(() => projects.id, { onDelete: 'restrict' }),
  githubRepoId: bigint('github_repo_id', { mode: 'bigint' }).notNull().unique(),
  fullName: text('full_name').notNull(),
  // URL path segment from the owner and name at registration ('flok-ai/infrastructure' is 'flok-ai-infrastructure'). Fixed after creation, so a GitHub rename does not change URLs. 'all' is reserved.
  slug: text('slug').notNull().unique(),
  description: text('description'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  uniqueIndex('repositories_full_name_lower_unique').on(sql`lower(${table.fullName})`),
  index('repositories_project_id_idx').on(table.projectId),
  check('repositories_slug_check', sql`${table.slug} ~ '^[a-z0-9]+(-[a-z0-9]+)*$' AND ${table.slug} <> 'all'`),
])

/** GitHub issue identity and generated task context shared by runs. */
export const issues = pgTable('issues', {
  id: uuid('id').primaryKey().defaultRandom(),
  repositoryId: uuid('repository_id').notNull().references(() => repositories.id, { onDelete: 'restrict' }),
  number: integer('number').notNull(),
  title: text('title'),
  tldr: text('tldr'),
  tldrModel: text('tldr_model'),
  tldrSourceHash: text('tldr_source_hash'),
}, table => [unique('issues_repository_number_unique').on(table.repositoryId, table.number)])

/** GitHub pull request identity; lifecycle fields await later backfill. */
export const pullRequests = pgTable('pull_requests', {
  id: uuid('id').primaryKey().defaultRandom(),
  repositoryId: uuid('repository_id').notNull().references(() => repositories.id, { onDelete: 'restrict' }),
  number: integer('number').notNull(),
  issueId: uuid('issue_id').references(() => issues.id, { onDelete: 'restrict' }),
  title: text('title'),
  tldr: text('tldr'),
  tldrModel: text('tldr_model'),
  tldrSourceHash: text('tldr_source_hash'),
  state: text('state'),
  mergedAt: timestamp('merged_at', { withTimezone: true }),
  closedAt: timestamp('closed_at', { withTimezone: true }),
  refreshedAt: timestamp('refreshed_at', { withTimezone: true }),
}, table => [unique('pull_requests_repository_number_unique').on(table.repositoryId, table.number)])

/** A workflow run. */
export const runs = pgTable('runs', {
  id: uuid('id').primaryKey(),
  workflowUid: uuid('workflow_uid').unique(),
  workflowType: text('workflow_type'),
  workflowsVersion: text('workflows_version'),
  repositoryId: uuid('repository_id').notNull().references(() => repositories.id, { onDelete: 'restrict' }),
  issueId: uuid('issue_id').references(() => issues.id, { onDelete: 'restrict' }),
  pullRequestId: uuid('pull_request_id').references(() => pullRequests.id, { onDelete: 'restrict' }),
  branch: text('branch'),
  assessment: jsonb('assessment').$type<import('../../shared/utils/zod-schemas/step-report.schema.ts').StepReportRequest['assessment']>(),
  stepModels: jsonb('step_models').$type<Record<string, string>>(),
  stepTurnCaps: jsonb('step_turn_caps').$type<Record<string, number>>(),
  costUsd: numeric('cost_usd', {
    precision: 12,
    scale: 6,
  }).notNull().default('0'),
  status: text('status').$type<RunStatus>(),
  durationSeconds: numeric('duration_seconds', {
    precision: 10,
    scale: 1,
  }),
  failures: jsonb('failures').$type<RunReportRequest['failures']>(),
  reportedAt: timestamp('reported_at', { withTimezone: true }),
  cause: text('cause').$type<StepFailureCause>(),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  check('runs_status_check', sql`${table.status} IN (${sql.raw(Object.values(RUN_STATUSES).map(status => `'${status}'`).join(', '))})`),
  check('runs_cause_check', sql`${table.cause} IN (${failureCauses})`),
  index('runs_repository_id_idx').on(table.repositoryId),
])

/** A step of a run: the producer that owns artifacts. Deleting a run with steps is restricted. */
export const steps = pgTable('steps', {
  id: uuid('id').primaryKey(),
  runId: uuid('run_id').notNull().references(() => runs.id, { onDelete: 'restrict' }),
  nodeId: text('node_id'),
  role: text('role').$type<StepRole>().notNull(),
  model: text('model'),
  agentImage: text('agent_image'),
  agentImageId: text('agent_image_id'),
  startedAt: timestamp('started_at', {
    withTimezone: true,
    mode: 'string',
  }),
  finishedAt: timestamp('finished_at', {
    withTimezone: true,
    mode: 'string',
  }),
  reportedAt: timestamp('reported_at', { withTimezone: true }),
  summary: text('summary'),
  exitCode: integer('exit_code'),
  cause: text('cause').$type<StepFailureCause>(),
  inputTokens: integer('input_tokens'),
  outputTokens: integer('output_tokens'),
  cacheReadInputTokens: integer('cache_read_input_tokens'),
  cacheWriteInputTokens: integer('cache_write_input_tokens'),
  costUsd: numeric('cost_usd', {
    precision: 12,
    scale: 6,
  }),
}, table => [
  check('steps_role_check', sql`${table.role} IN (${sql.raw(Object.values(STEP_ROLES).map(role => `'${role}'`).join(', '))})`),
  check('steps_cause_check', sql`${table.cause} IN (${failureCauses})`),
  unique('steps_run_node_unique').on(table.runId, table.nodeId),
  // Legacy steps have no node ID and are kept for existing artifacts.
  uniqueIndex('steps_one_planner_per_run').on(table.runId).where(sql`${table.role} = ${sql.raw(`'${STEP_ROLES.PLANNER}'`)} AND ${table.nodeId} IS NOT NULL`),
])

/**
 * One current artifact per producing step/name. No attempt, revision, SAS or
 * blob-key columns: the blob key is derived from run/step/name.
 *
 * Constraints: `(producer_step_id, name)` is unique, and the check constraint ties
 * `state` to the report columns: `reserved` has no size, hash or details; `uploaded`
 * has size and hash; `failed` has neither. Details are optional after any report.
 */
export const artifacts = pgTable('artifacts', {
  id: uuid('id').primaryKey().defaultRandom(),
  producerStepId: uuid('producer_step_id').notNull().references(() => steps.id, { onDelete: 'restrict' }),
  name: text('name').notNull(),
  contentType: text('content_type').notNull(),
  kind: text('kind'),
  title: text('title'),
  description: text('description'),
  state: text('state').$type<ArtifactState>().notNull().default(ARTIFACT_STATES.RESERVED),
  sizeBytes: integer('size_bytes'),
  sha256: text('sha256'),
  details: text('details'),
  // Insert defaults only. Writes set updatedAt explicitly; reads never touch it.
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
}, table => [
  unique('artifacts_producer_step_id_name_unique').on(table.producerStepId, table.name),
  check('artifacts_state_check', sql`(${table.state} = ${sql.raw(`'${ARTIFACT_STATES.RESERVED}'`)} AND ${table.sizeBytes} IS NULL AND ${table.sha256} IS NULL AND ${table.details} IS NULL)
    OR (${table.state} = ${sql.raw(`'${ARTIFACT_STATES.UPLOADED}'`)} AND ${table.sizeBytes} IS NOT NULL AND ${table.sha256} IS NOT NULL)
    OR (${table.state} = ${sql.raw(`'${ARTIFACT_STATES.FAILED}'`)} AND ${table.sizeBytes} IS NULL AND ${table.sha256} IS NULL)`),
])

/** Seeded account allowed to sign in. */
export const users = pgTable('users', {
  id: uuid('id').primaryKey().defaultRandom(),
  githubId: bigint('github_id', { mode: 'number' }).notNull(),
  username: text('username').notNull(),
  displayName: text('display_name'),
  avatarUrl: text('avatar_url'),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastLoginAt: timestamp('last_login_at', { withTimezone: true }),
}, table => [uniqueIndex('users_github_id_idx').on(table.githubId)])
