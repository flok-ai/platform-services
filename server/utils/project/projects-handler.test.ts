import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import listProjectsHandler from '#server/api/projects/index.get.ts'
import { requireAuthentication } from '../guards/require-authentication.ts'
import { requireUser } from '../guards/require-user.ts'
import { listProjects } from './list-projects.utils.ts'

vi.mock('../guards/require-authentication.ts', () => ({ requireAuthentication: vi.fn() }))
vi.mock('../guards/require-user.ts', () => ({ requireUser: vi.fn() }))
vi.mock('./list-projects.utils.ts', () => ({ listProjects: vi.fn() }))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))

const project = {
  id: '40000000-0000-4000-8000-000000000001',
  name: 'Flok',
  description: null,
  repositories: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      fullName: 'flok-ai/platform-services',
      description: null,
    },
  ],
}

function eventFor() {
  const request = new IncomingMessage(new Socket())
  request.method = 'GET'
  return createEvent(request, new ServerResponse(request))
}

beforeEach(() => {
  vi.resetAllMocks()
})

test('returns projects with repositories and prevents caching', async () => {
  vi.mocked(listProjects).mockResolvedValue([project])
  const event = eventFor()
  expect(await listProjectsHandler(event)).toEqual([project])
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated reads before the database lookup', async () => {
  vi.mocked(requireAuthentication).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(listProjectsHandler(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  expect(listProjects).not.toHaveBeenCalled()
})

test('rejects a non-user principal before the database lookup', async () => {
  vi.mocked(requireUser).mockImplementation(() => {
    throw createError({ statusCode: 401 })
  })
  await expect(listProjectsHandler(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  expect(listProjects).not.toHaveBeenCalled()
})
