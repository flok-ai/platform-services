import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { workflowRecords } from '../support/artifact-fixtures.ts'
import { createTestDatabase } from './support/database.ts'

test('migrates historical run and step causes and rejects the old names', async () => {
  const source = new URL('../../server/db/migrations/', import.meta.url)
  const previous = await mkdtemp(join(tmpdir(), 'platform-migrations-'))
  let database: Awaited<ReturnType<typeof createTestDatabase>> | undefined
  try {
    await cp(source, previous, { recursive: true })
    const journalPath = join(previous, 'meta/_journal.json')
    const journal = JSON.parse(await readFile(journalPath, 'utf8'))
    const migrationIndex = journal.entries.findIndex((entry: { tag: string }) => entry.tag === '0008_step_failure_causes')
    expect(migrationIndex).toBeGreaterThan(0)
    journal.entries = journal.entries.slice(0, migrationIndex)
    await writeFile(journalPath, JSON.stringify(journal))

    database = await createTestDatabase(previous)
    const { db, pool } = database.connect()
    try {
      const legacy = [['precondition', 'precondition_failed'], ['time-limit', 'timed_out']] as const
      const targets = [
        {
          table: 'runs',
          ids: workflowRecords.runs.map(run => run.id),
        },
        {
          table: 'steps',
          ids: workflowRecords.steps.map(step => step.id),
        },
      ]
      for (const { table, ids } of targets) {
        for (const [index, [oldCause]] of legacy.entries()) {
          await pool.query(`UPDATE ${table} SET cause = $1 WHERE id = $2`, [oldCause, ids[index]])
        }
      }

      await database.migrate(db)

      const runProvenance = await pool.query('SELECT workflows_version, step_turn_caps FROM runs')
      expect(runProvenance.rows).toEqual(workflowRecords.runs.map(() => ({
        workflows_version: null,
        step_turn_caps: null,
      })))
      const stepProvenance = await pool.query('SELECT agent_image, agent_image_id FROM steps')
      expect(stepProvenance.rows).toEqual(workflowRecords.steps.map(() => ({
        agent_image: null,
        agent_image_id: null,
      })))

      for (const { table, ids } of targets) {
        for (const [index, [oldCause, newCause]] of legacy.entries()) {
          const result = await pool.query(`SELECT cause FROM ${table} WHERE id = $1`, [ids[index]])
          expect(result.rows).toEqual([{ cause: newCause }])
          await expect(pool.query(`UPDATE ${table} SET cause = $1 WHERE id = $2`, [oldCause, ids[index]]))
            .rejects.toMatchObject({
              code: '23514',
              constraint: `${table}_cause_check`,
            })
        }
      }
    } finally {
      await pool.end()
    }
  } finally {
    await database?.drop()
    await rm(previous, {
      recursive: true,
      force: true,
    })
  }
})
