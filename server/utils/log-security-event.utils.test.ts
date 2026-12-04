import { expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import type { RequestEvent } from 'nuxt/server'
import { logSecurityEvent } from './log-security-event.utils.ts'

const warn = vi.hoisted(() => vi.fn())
vi.mock('./use-logger.ts', () => ({
  useLogger: (domain: string) => {
    expect(domain).toBe('security')
    return { warn }
  },
}))

test('logs metadata and allowlisted context, omitting queries and credentials', () => {
  const event = {
    node: {
      req: {
        headers: {
          'authorization': 'Bearer secret-token',
          'user-agent': 'test-agent',
          'x-forwarded-for': 'untrusted-ip',
        },
        socket: { remoteAddress: '127.0.0.1' },
      },
    },
    context: {},
    method: 'POST',
    path: '/api/runs?token=secret-query',
  } as unknown as H3Event
  // Runtime allowlist must hold even if an untyped caller supplies additional fields.
  const context = {
    runId: 'run',
    token: 'secret-context',
    url: 'https://blob/?sig=secret-sas',
  }
  logSecurityEvent(event, 'invalid_admin_token', context)
  expect(warn).toHaveBeenCalledExactlyOnceWith({
    reason: 'invalid_admin_token',
    ip: '127.0.0.1',
    userAgent: 'test-agent',
    method: 'POST',
    path: '/api/runs',
    githubId: undefined,
    statusCode: undefined,
    runId: 'run',
    stepId: undefined,
    requiredActions: undefined,
    grantedActions: undefined,
  }, 'Request denied')
  expect(JSON.stringify(warn.mock.calls)).not.toContain('secret')
})

test('logs portable OAuth requests without recording callback parameters', () => {
  const url = new URL('http://localhost:4000/api/auth/github?code=private-code')
  const event: RequestEvent = {
    req: Object.assign(new Request(url, { headers: { 'user-agent': 'test-browser' } }), { ip: '127.0.0.1' }),
    url,
    res: { headers: new Headers() },
    context: {},
  }
  logSecurityEvent(event, 'viewer_github_user_unseeded', { githubId: 123 })
  expect(warn).toHaveBeenLastCalledWith(expect.objectContaining({
    reason: 'viewer_github_user_unseeded',
    githubId: 123,
    ip: '127.0.0.1',
    userAgent: 'test-browser',
    method: 'GET',
    path: '/api/auth/github',
  }), 'Request denied')
  expect(JSON.stringify(warn.mock.lastCall)).not.toContain('private-code')
})
