import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import listRepositoryRunsHandler from '#server/api/repositories/[repositoryId]/runs.get.ts'
import { requireAuthentication } from '../guards/require-authentication.ts'
import { requireUser } from '../guards/require-user.ts'
import { listRepositoryRuns } from './list-repository-runs.utils.ts'

vi.mock('../guards/require-authentication.ts', () => ({ requireAuthentication: vi.fn() }))
vi.mock('../guards/require-user.ts', () => ({ requireUser: vi.fn() }))
vi.mock('./list-repository-runs.utils.ts', () => ({ listRepositoryRuns: vi.fn() }))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))

const repositoryId = '30000000-0000-4000-8000-000000000001'
const run = {
  id: '10000000-0000-4000-8000-000000000001',
  repository: 'flok-ai/platform-services',
  repositoryId,
  repositorySlug: 'flok-ai-platform-services',
  projectId: '40000000-0000-4000-8000-000000000001',
  projectSlug: 'flok-3fa9',
  projectName: 'Flok',
  issueNumber: null,
  issue: null,
  pullRequest: null,
  prUrl: null,
  status: null,
  durationSeconds: null,
  costUsd: 0,
  createdAt: '2026-12-05T00:00:00.000Z',
  steps: [],
}

function eventFor(id: string) {
  const request = new IncomingMessage(new Socket())
  request.method = 'GET'
  const event = createEvent(request, new ServerResponse(request))
  event.context.params = { repositoryId: id }
  return event
}

beforeEach(() => {
  vi.resetAllMocks()
})

test('returns the runs of the repository and prevents caching', async () => {
  vi.mocked(listRepositoryRuns).mockResolvedValue([run])
  const event = eventFor(repositoryId)
  expect(await listRepositoryRunsHandler(event)).toEqual([run])
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(listRepositoryRuns).toHaveBeenCalledWith({}, repositoryId)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated reads before validation or lookup', async () => {
  vi.mocked(requireAuthentication).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(listRepositoryRunsHandler(eventFor('invalid'))).rejects.toMatchObject({ statusCode: 401 })
  expect(listRepositoryRuns).not.toHaveBeenCalled()
})

test('rejects an invalid repository ID with a field error', async () => {
  await expect(listRepositoryRunsHandler(eventFor('invalid'))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { repositoryId: [expect.any(String)] } },
  })
  expect(listRepositoryRuns).not.toHaveBeenCalled()
})

test('returns 404 for a valid ID without a matching repository', async () => {
  vi.mocked(listRepositoryRuns).mockResolvedValue(undefined)
  await expect(listRepositoryRunsHandler(eventFor(repositoryId))).rejects.toMatchObject({ statusCode: 404 })
})
