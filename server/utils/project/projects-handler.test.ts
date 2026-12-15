import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import listProjectsHandler from '#server/api/projects/index.get.ts'
import createProjectHandler from '#server/api/projects/index.post.ts'
import listProjectRunsHandler from '#server/api/projects/[projectId]/runs.get.ts'
import { requireAuthentication } from '../guards/require-authentication.ts'
import { requireUser } from '../guards/require-user.ts'
import { createProject } from './create-project.utils.ts'
import { listProjectRuns } from './list-project-runs.utils.ts'
import { listProjects } from './list-projects.utils.ts'

vi.mock('../guards/require-authentication.ts', () => ({ requireAuthentication: vi.fn() }))
vi.mock('../guards/require-user.ts', () => ({ requireUser: vi.fn() }))
vi.mock('./create-project.utils.ts', () => ({ createProject: vi.fn() }))
vi.mock('./list-projects.utils.ts', () => ({ listProjects: vi.fn() }))
vi.mock('./list-project-runs.utils.ts', () => ({ listProjectRuns: vi.fn() }))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))

const project = {
  id: '40000000-0000-4000-8000-000000000001',
  name: 'Flok',
  slug: 'flok',
  description: null,
  repositories: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      fullName: 'flok-ai/platform-services',
      slug: 'flok-ai-platform-services',
      description: null,
      runCount: 0,
      lastRun: null,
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

const projectId = '40000000-0000-4000-8000-000000000001'
const run = {
  id: '10000000-0000-4000-8000-000000000001',
  repository: 'flok-ai/platform-services',
  repositoryId: '30000000-0000-4000-8000-000000000001',
  repositorySlug: 'flok-ai-platform-services',
  projectId,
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

function runsEventFor(id: string) {
  const event = eventFor()
  event.context.params = { projectId: id }
  return event
}

test('returns the runs of the project and prevents caching', async () => {
  vi.mocked(listProjectRuns).mockResolvedValue([run])
  const event = runsEventFor(projectId)
  expect(await listProjectRunsHandler(event)).toEqual([run])
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(listProjectRuns).toHaveBeenCalledWith({}, projectId)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated project run reads before validation or lookup', async () => {
  vi.mocked(requireAuthentication).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(listProjectRunsHandler(runsEventFor('invalid'))).rejects.toMatchObject({ statusCode: 401 })
  expect(listProjectRuns).not.toHaveBeenCalled()
})

test('rejects an invalid project ID with a field error', async () => {
  await expect(listProjectRunsHandler(runsEventFor('invalid'))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { projectId: [expect.any(String)] } },
  })
  expect(listProjectRuns).not.toHaveBeenCalled()
})

test('returns 404 for a valid ID without a matching project', async () => {
  vi.mocked(listProjectRuns).mockResolvedValue(undefined)
  await expect(listProjectRunsHandler(runsEventFor(projectId))).rejects.toMatchObject({ statusCode: 404 })
})

function postEventFor(body: unknown) {
  const request = new IncomingMessage(new Socket())
  request.method = 'POST'
  const json = Buffer.from(JSON.stringify(body))
  request.headers['content-type'] = 'application/json'
  request.headers['content-length'] = String(json.length)
  request.push(json)
  request.push(null)
  return createEvent(request, new ServerResponse(request))
}

test('creates a project and returns it with status 201', async () => {
  vi.mocked(createProject).mockResolvedValue({
    project: {
      ...project,
      repositories: [],
    },
  })
  const event = postEventFor({ name: 'Flok' })
  expect(await createProjectHandler(event)).toEqual({
    ...project,
    repositories: [],
  })
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(createProject).toHaveBeenCalledWith({}, { name: 'Flok' })
  expect(event.node.res.statusCode).toBe(201)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated creation before reading the body', async () => {
  vi.mocked(requireAuthentication).mockRejectedValue(createError({ statusCode: 401 }))
  await expect(createProjectHandler(postEventFor({ name: 'Flok' }))).rejects.toMatchObject({ statusCode: 401 })
  expect(createProject).not.toHaveBeenCalled()
})

test.each([
  {},
  { name: '' },
  {
    name: 'Flok',
    slug: 'flok-abcd',
  },
])('rejects the invalid body %j with a 400', async (body) => {
  await expect(createProjectHandler(postEventFor(body))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: expect.any(Object) },
  })
  expect(createProject).not.toHaveBeenCalled()
})

test('returns 409 when the name is taken', async () => {
  vi.mocked(createProject).mockResolvedValue({ conflict: 'name' })
  await expect(createProjectHandler(postEventFor({ name: 'Flok' }))).rejects.toMatchObject({ statusCode: 409 })
})
