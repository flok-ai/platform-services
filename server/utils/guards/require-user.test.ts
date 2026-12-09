import { expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import type { RequestPrincipal } from '../../types/request-context.d.ts'
import { requireUser } from './require-user.ts'

vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

function request(principal: RequestPrincipal | undefined) {
  return { context: { principal } } as H3Event
}

test('allows an authenticated human', () => {
  const event = request({
    kind: 'human',
    user: {
      id: 'user-id',
      username: 'test-user',
      displayName: null,
      avatarUrl: null,
    },
  })
  expect(() => requireUser(event)).not.toThrow()
})

test.each([
  {
    kind: 'pod',
    pod: {
      role: 'coder',
      workflowUid: 'workflow-uid',
      model: null,
      agentImage: null,
      agentImageId: null,
    },
  },
  undefined,
] as const)('rejects a request without a human principal', (principal) => {
  expect(() => requireUser(request(principal))).toThrow(expect.objectContaining({ statusCode: 401 }))
})
