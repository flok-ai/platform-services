import { createError, defineEventHandler, getRequestHeader, sendRedirect } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { z } from 'zod'
import { useDB } from '../../db/use-db.ts'
import { useLogger } from '../../utils/use-logger.ts'
import { refreshViewerUser } from '../../utils/user/repository.utils.ts'

const profileSchema = z.object({
  id: z.int().positive(),
  login: z.string().min(1),
  name: z.string().nullable(),
  avatar_url: z.string().nullable(),
})

function oauthFailed(event: RequestEvent) {
  useLogger('security').warn({ reason: 'viewer_github_oauth_failed' }, 'GitHub sign-in failed')
  return sendRedirect(event, '/login?error=github')
}

// GitHub authenticates the caller; only a seeded flok account can receive a session.
const githubOAuth = defineOAuthGitHubEventHandler({
  config: { scope: [] },
  async onSuccess(event: RequestEvent, { user }: { user: unknown }) {
    const profile = profileSchema.parse(user)
    const account = await refreshViewerUser(useDB(), profile)
    if (!account) {
      useLogger('security').warn({ reason: 'viewer_github_user_unseeded' }, 'GitHub sign-in refused')
      await clearUserSession(event)
      return sendRedirect(event, '/login/unauthorized')
    }

    await replaceUserSession(event, { user: account })
    return sendRedirect(event, '/viewer')
  },
  onError: oauthFailed,
})

export default defineEventHandler(async (event) => {
  if (getRequestHeader(event, 'authorization') !== undefined) {
    useLogger('security').warn({ reason: 'viewer_authorization_header' }, 'GitHub sign-in refused')
    throw createError({
      status: 401,
      message: 'Unauthorized',
    })
  }
  try {
    return await githubOAuth(event)
  } catch {
    // OAuth and DB errors can carry credentials or profile data in their details.
    return oauthFailed(event)
  }
})
