import { afterEach, expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import { requireViewerUser } from './require-viewer-user.ts'

vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

function viewerRequest(headers: Record<string, string>) {
  return {
    node: { req: { headers } },
    context: {},
  } as unknown as H3Event
}

afterEach(() => vi.unstubAllGlobals())

test('viewer identity comes from the session', async () => {
  const user = { id: 'viewer-id' }
  const session = vi.fn().mockResolvedValue({ user })
  vi.stubGlobal('requireUserSession', session)
  const event = viewerRequest({})
  await requireViewerUser(event)
  expect(session).toHaveBeenCalledWith(event)
  expect(event.context.viewerUser).toEqual(user)
})

test('viewer guard rejects ServiceAccount tokens even when a session cookie is present', async () => {
  const session = vi.fn()
  vi.stubGlobal('requireUserSession', session)
  const event = viewerRequest({
    authorization: 'Bearer projected-token',
    cookie: 'nuxt-auth-session=viewer-session',
  })
  await expect(requireViewerUser(event)).rejects.toMatchObject({ statusCode: 401 })
  expect(session).not.toHaveBeenCalled()
  expect(event.context.viewerUser).toBeUndefined()
})
