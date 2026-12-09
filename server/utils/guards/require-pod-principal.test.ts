import { beforeEach, expect, test, vi } from 'vitest'
import type { H3Event } from 'h3'
import type { RequestPrincipal } from '../../types/request-context.d.ts'
import { logSecurityEvent } from '../log-security-event.utils.ts'
import { requirePodPrincipal } from './require-pod-principal.ts'

vi.mock('../log-security-event.utils.ts', () => ({ logSecurityEvent: vi.fn() }))

function request(principal: RequestPrincipal | undefined) {
  return { context: { principal } } as H3Event
}

beforeEach(() => vi.clearAllMocks())

test('allows a verified pod without logging a denial', () => {
  const event = request({
    kind: 'pod',
    pod: {
      role: 'coder',
      workflowUid: 'workflow-uid',
      model: null,
      agentImage: null,
      agentImageId: null,
    },
  })
  expect(() => requirePodPrincipal(event)).not.toThrow()
  expect(logSecurityEvent).not.toHaveBeenCalled()
})

test.each([
  {
    kind: 'human',
    user: {
      id: 'human-id',
      username: 'test-user',
      displayName: null,
      avatarUrl: null,
    },
  },
  undefined,
] as const)('logs and rejects a request without a pod principal', (principal) => {
  const event = request(principal)
  expect(() => requirePodPrincipal(event)).toThrow(expect.objectContaining({ statusCode: 401 }))
  expect(logSecurityEvent).toHaveBeenCalledExactlyOnceWith(event, 'pod_principal_required')
})
