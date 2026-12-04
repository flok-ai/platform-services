import { createError, defineEventHandler, getRequestHeader, isNuxtError, sendRedirect } from 'nuxt/server'
import type { RequestEvent } from 'nuxt/server'
import { z } from 'zod'
import { useDB } from '../../db/use-db.ts'
import { logSecurityEvent } from '../../utils/log-security-event.utils.ts'
import { refreshViewerUser } from '../../utils/user/repository.utils.ts'

const profileSchema = z.object({
  id: z.int().positive(),
  login: z.string().min(1),
  name: z.string().nullable(),
  avatar_url: z.string().nullable(),
})

function signInFailed(event: RequestEvent, reason: string, error?: unknown) {
  // OAuth, DB and session errors can carry credentials or profile data in their details.
  logSecurityEvent(event, reason, { statusCode: isNuxtError(error) ? error.status : undefined })
  return sendRedirect(event, '/login?error=github')
}

// GitHub authenticates the caller; only a seeded flok account can receive a session.
const githubOAuth = defineOAuthGitHubEventHandler({
  config: { scope: [] },
  async onSuccess(event: RequestEvent, { user }: { user: unknown }) {
    const profile = profileSchema.safeParse(user)
    if (!profile.success) {
      return signInFailed(event, 'viewer_github_invalid_profile')
    }

    let account
    try {
      account = await refreshViewerUser(useDB(), profile.data)
    } catch (error) {
      return signInFailed(event, 'viewer_github_account_refresh_failed', error)
    }

    try {
      if (!account) {
        logSecurityEvent(event, 'viewer_github_user_unseeded', { githubId: profile.data.id })
        await clearUserSession(event)
        return sendRedirect(event, '/login/unauthorized')
      }

      await replaceUserSession(event, { user: account })
      return sendRedirect(event, '/viewer')
    } catch (error) {
      return signInFailed(event, 'viewer_github_session_failed', error)
    }
  },
  onError(event: RequestEvent, error: unknown) {
    return signInFailed(event, 'viewer_github_oauth_rejected', error)
  },
})

export default defineEventHandler(async (event) => {
  if (getRequestHeader(event, 'authorization') !== undefined) {
    logSecurityEvent(event, 'viewer_authorization_header')
    throw createError({
      status: 401,
      message: 'Unauthorized',
    })
  }
  try {
    return await githubOAuth(event)
  } catch (error) {
    return signInFailed(event, 'viewer_github_oauth_request_failed', error)
  }
})
