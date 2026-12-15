import { cp, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { expect, test } from 'vitest'
import { workflowRecords } from '../support/artifact-fixtures.ts'
import { createTestDatabase } from './support/database.ts'

test('backfills shared issue and PR identities before removing legacy run columns', async () => {
  const source = new URL('../../server/db/migrations/', import.meta.url)
  const previous = await mkdtemp(join(tmpdir(), 'platform-migrations-'))
  let database: Awaited<ReturnType<typeof createTestDatabase>> | undefined
  try {
    await cp(source, previous, { recursive: true })
    const journalPath = join(previous, 'meta/_journal.json')
    const journal = JSON.parse(await readFile(journalPath, 'utf8'))
    const migrationIndex = journal.entries.findIndex((entry: { tag: string }) => entry.tag === '0012_quick_lenny_balinger')
    expect(migrationIndex).toBeGreaterThan(0)
    journal.entries = journal.entries.slice(0, migrationIndex)
    await writeFile(journalPath, JSON.stringify(journal))

    database = await createTestDatabase(previous)
    const { db, pool } = database.connect()
    try {
      const ids = workflowRecords.runs.map(run => run.id)
      await pool.query('UPDATE runs SET issue_number = 117, pr_url = $1 WHERE id = ANY($2::uuid[])', ['https://github.com/flok-ai/infrastructure/pull/42', ids])
      await database.migrate(db)
      const result = await pool.query(`SELECT i.number AS issue, p.number AS pr, i.title, i.tldr, p.title AS pr_title, p.tldr AS pr_tldr
        FROM runs r JOIN issues i ON i.id = r.issue_id JOIN pull_requests p ON p.id = r.pull_request_id
        WHERE r.id = ANY($1::uuid[])`, [ids])
      expect(result.rows).toEqual(ids.map(() => ({
        issue: 117,
        pr: 42,
        title: null,
        tldr: null,
        pr_title: null,
        pr_tldr: null,
      })))
      expect((await pool.query('SELECT count(*)::int AS count FROM issues')).rows).toEqual([{ count: 1 }])
      expect((await pool.query('SELECT count(*)::int AS count FROM pull_requests')).rows).toEqual([{ count: 1 }])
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
