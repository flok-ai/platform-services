import { afterEach, expect, test, vi } from 'vitest'
import type { RequestEvent } from 'nuxt/server'
import { sendRedirect } from 'nuxt/server'
import { refreshViewerUser } from './repository.utils.ts'

vi.mock('../../db/use-db.ts', () => ({ useDB: vi.fn() }))
vi.mock('./repository.utils.ts', () => ({ refreshViewerUser: vi.fn() }))
const warn = vi.hoisted(() => vi.fn())
vi.mock('../use-logger.ts', () => ({ useLogger: () => ({ warn }) }))
vi.mock('nuxt/server', () => ({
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
  vi.stubGlobal('defineOAuthGitHubEventHandler', ({ onSuccess }: {
    onSuccess: (event: RequestEvent, result: {
      user: typeof profile
      tokens: { access_token: string }
    }) => unknown
  }) => (event: RequestEvent) => onSuccess(event, {
    user: profile,
    tokens: { access_token: 'github-token' },
  }))
  vi.stubGlobal('clearUserSession', vi.fn())
  const writeSession = vi.fn()
  vi.stubGlobal('replaceUserSession', writeSession)
  vi.mocked(refreshViewerUser).mockResolvedValue(user)

  const { default: callback } = await import('../../api/auth/github.get.ts')
  const event = {} as RequestEvent
  await callback(event)

  expect(refreshViewerUser).toHaveBeenCalledWith(undefined, profile)
  expect(sendRedirect).toHaveBeenCalledWith(event, destination)
  if (user) {
    expect(writeSession).toHaveBeenCalledExactlyOnceWith(event, { user })
  } else {
    expect(warn).toHaveBeenCalledWith({ reason: 'viewer_github_user_unseeded' }, 'GitHub sign-in refused')
    expect(writeSession).not.toHaveBeenCalled()
  }
})
