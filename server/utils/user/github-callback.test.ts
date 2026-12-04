import { afterEach, expect, test, vi } from 'vitest'
import type { RequestEvent } from 'nuxt/server'
import { sendRedirect } from 'nuxt/server'
import { logSecurityEvent } from '../log-security-event.utils.ts'
import { refreshViewerUser } from './repository.utils.ts'

vi.mock('../../db/use-db.ts', () => ({ useDB: vi.fn() }))
vi.mock('./repository.utils.ts', () => ({ refreshViewerUser: vi.fn() }))
vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))
vi.mock('nuxt/server', () => ({
  isNuxtError: vi.fn(() => false),
  defineEventHandler: (handler: unknown) => handler,
  getRequestHeader: vi.fn(),
  sendRedirect: vi.fn(),
}))

afterEach(() => {
  vi.unstubAllGlobals()
  vi.resetAllMocks()
  vi.resetModules()
})

const account = {
  id: 'viewer-id',
  username: 'viewer',
  displayName: null,
  avatarUrl: null,
}

test.each([
  {
    label: 'refuses an unseeded GitHub ID',
    user: undefined,
    destination: '/login/unauthorized',
  },
  {
    label: 'seals only the seeded flok user',
    user: account,
    destination: '/viewer',
  },
])('$label', async ({ user, destination }) => {
  const profile = {
    id: 123,
    login: 'viewer',
    name: null,
    avatar_url: null,
  }
  const defineOAuthHandler = vi.fn(({ onSuccess }: {
    config?: { scope?: string[] }
    onSuccess: (event: RequestEvent, result: {
      user: typeof profile
      tokens: { access_token: string }
    }) => unknown
  }) => (event: RequestEvent) => onSuccess(event, {
    user: profile,
    tokens: { access_token: 'github-token' },
  }))
  vi.stubGlobal('defineOAuthGitHubEventHandler', defineOAuthHandler)
  vi.stubGlobal('clearUserSession', vi.fn())
  const writeSession = vi.fn()
  vi.stubGlobal('replaceUserSession', writeSession)
  vi.mocked(refreshViewerUser).mockResolvedValue(user)

  const { default: callback } = await import('../../api/auth/github.get.ts')
  const event = {} as RequestEvent
  await callback(event)

  expect(defineOAuthHandler).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ config: { scope: [] } }))
  expect(refreshViewerUser).toHaveBeenCalledWith(undefined, profile)
  expect(sendRedirect).toHaveBeenCalledWith(event, destination)
  if (user) {
    expect(writeSession).toHaveBeenCalledExactlyOnceWith(event, { user })
  } else {
    expect(logSecurityEvent).toHaveBeenCalledWith(event, 'viewer_github_user_unseeded', { githubId: profile.id })
    expect(writeSession).not.toHaveBeenCalled()
  }
})
