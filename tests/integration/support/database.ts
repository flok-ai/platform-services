import { randomUUID } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import pg from 'pg'
import { eq } from 'drizzle-orm'
import { migrate } from 'drizzle-orm/node-postgres/migrator'
import { createDatabase } from '../../../server/db/connection.ts'
import { repositories } from '../../../server/db/schema.ts'
import { workflowRecords } from '../../support/artifact-fixtures.ts'

// Defaults match compose.yaml (`npm run db:up`). Override for another disposable server.
const adminUrl = process.env.TEST_DATABASE_URL ?? 'postgres://postgres:postgres@localhost:5432/postgres'
const migrationsFolder = fileURLToPath(new URL('../../../server/db/migrations', import.meta.url))

async function admin(statement: string) {
  const client = new pg.Client({ connectionString: adminUrl })
  await client.connect()
  try {
    await client.query(statement)
  } finally {
    await client.end()
  }
}

/**
 * Create an isolated, migrated and seeded database for one test file, so test
 * files can run in parallel. An alternate initial migration folder lets a test
 * seed historical data before applying the full migration history.
 */
export async function createTestDatabase(initialMigrationsFolder = migrationsFolder) {
  const name = `artifact_test_${randomUUID().replaceAll('-', '')}`
  await admin(`CREATE DATABASE ${name}`)
  const url = new URL(adminUrl)
  url.pathname = `/${name}`
  const connectionString = url.toString()
  const connect = () => createDatabase(connectionString)
  const { db, pool } = connect()
  await migrate(db, { migrationsFolder: initialMigrationsFolder })
  const [repository] = await db.select({ id: repositories.id }).from(repositories)
    .where(eq(repositories.fullName, 'flok-ai/infrastructure'))
  // Seed the columns shared by current and historical migration snapshots.
  for (const run of workflowRecords.runs) {
    await pool.query('INSERT INTO runs (id, repository_id) VALUES ($1, $2)', [run.id, repository!.id])
  }
  for (const step of workflowRecords.steps) {
    await pool.query('INSERT INTO steps (id, run_id, role) VALUES ($1, $2, $3)', [
      step.id,
      step.runId,
      step.role,
    ])
  }
  await pool.end()
  return {
    connect,
    repositoryId: repository!.id,
    migrate: (database: ReturnType<typeof connect>['db']) => migrate(database, { migrationsFolder }),
    drop: () => admin(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`),
  }
}
