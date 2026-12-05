import { afterAll, beforeAll, expect, test } from 'vitest'
import { users } from '../../server/db/schema.ts'
import { refreshUser } from '../../server/utils/user/repository.utils.ts'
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

test('refreshes only seeded GitHub IDs and leaves the original account ID intact', async () => {
  const { db } = connection
  const [seeded] = await db.insert(users).values({
    githubId: 123,
    username: 'old-login',
  }).returning()
  expect(seeded.lastLoginAt).toBeNull()

  const profile = {
    id: 123,
    login: 'new-login',
    name: 'User Name',
    avatar_url: 'https://avatars.githubusercontent.com/u/123',
  }
  await expect(refreshUser(db, {
    ...profile,
    id: 456,
    login: seeded.username,
  })).resolves.toBeUndefined()
  expect(await db.select().from(users)).toEqual([seeded])

  await expect(refreshUser(db, profile)).resolves.toEqual({
    id: seeded.id,
    username: profile.login,
    displayName: profile.name,
    avatarUrl: profile.avatar_url,
  })
  const [updated] = await db.select().from(users)
  expect(updated.createdAt).toEqual(seeded.createdAt)
  expect(updated.lastLoginAt).toBeInstanceOf(Date)
})
