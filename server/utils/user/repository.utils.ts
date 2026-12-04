/**
 * Persistence for the viewer's seeded GitHub accounts.
 * @module
 */
import { eq } from 'drizzle-orm'
import type { Database } from '../../db/connection.ts'
import { users } from '../../db/schema.ts'

/** Profile returned by GitHub after OAuth. */
export interface GitHubProfile {
  id: number
  login: string
  name: string | null
  avatar_url: string | null
}

/**
 * Refresh the seeded account matching GitHub's immutable ID.
 * @param db - Platform database client.
 * @param profile - Verified GitHub identity and current profile.
 * @returns The flok identity to seal in the session, or undefined for an unseeded ID.
 */
export async function refreshViewerUser(db: Database, profile: GitHubProfile) {
  const matches = await db.update(users).set({
    username: profile.login,
    displayName: profile.name,
    avatarUrl: profile.avatar_url,
    lastLoginAt: new Date(),
  }).where(eq(users.githubId, profile.id)).returning({
    id: users.id,
    username: users.username,
    displayName: users.displayName,
    avatarUrl: users.avatarUrl,
  })
  return matches.at(0)
}
