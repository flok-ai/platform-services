import { afterEach, expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import { requireUser } from './require-user.ts'

vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

function userRequest(headers: Record<string, string>) {
  return {
    node: { req: { headers } },
    context: {},
  } as unknown as H3Event
}

afterEach(() => vi.unstubAllGlobals())

test('user identity comes from the session', async () => {
  const user = { id: 'user-id' }
  const session = vi.fn().mockResolvedValue({ user })
  vi.stubGlobal('requireUserSession', session)
  const event = userRequest({})
  await requireUser(event)
  expect(session).toHaveBeenCalledWith(event)
  expect(event.context.user).toEqual(user)
})

test('user guard rejects ServiceAccount tokens even when a session cookie is present', async () => {
  const session = vi.fn()
  vi.stubGlobal('requireUserSession', session)
  const event = userRequest({
    authorization: 'Bearer projected-token',
    cookie: 'nuxt-auth-session=user-session',
  })
  await expect(requireUser(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(session).not.toHaveBeenCalled()
  expect(event.context.user).toBeUndefined()
})
