import { IncomingMessage, ServerResponse } from 'node:http'
import { Socket } from 'node:net'
import { Readable } from 'node:stream'
import { createError, createEvent } from 'h3'
import { beforeEach, expect, test, vi } from 'vitest'
import getTranscript from '#server/api/runs/[runId]/steps/[stepId]/transcript.get.ts'
import { listArtifactsByReferences } from '../artifact/repository.utils.ts'
import type { ArtifactRecord } from '../artifact/repository.utils.ts'
import { useArtifactStorage } from '../artifact/use-artifact-storage.ts'
import { requireAuthentication } from '../guards/require-authentication.ts'
import { requireUser } from '../guards/require-user.ts'

vi.mock('nitropack/runtime', () => ({ useRuntimeConfig: () => ({ artifactMaxBytesTranscript: 1000 }) }))
vi.mock('#server/db/use-db.ts', () => ({ useDB: () => ({}) }))
vi.mock('../guards/require-authentication.ts', () => ({ requireAuthentication: vi.fn() }))
vi.mock('../guards/require-user.ts', () => ({ requireUser: vi.fn() }))
vi.mock('../guards/require-artifact-configuration.ts', () => ({ requireArtifactConfiguration: vi.fn() }))
vi.mock('../artifact/repository.utils.ts', () => ({ listArtifactsByReferences: vi.fn() }))
vi.mock('../artifact/use-artifact-storage.ts', () => ({ useArtifactStorage: vi.fn() }))
vi.mock('../use-logger.ts', () => ({ useLogger: () => ({ warn: logWarning }) }))

const runId = '10000000-0000-4000-8000-000000000001'
const stepId = '20000000-0000-4000-8000-000000000001'
const artifact: ArtifactRecord = {
  id: '30000000-0000-4000-8000-000000000001',
  reference: {
    runId,
    producerStepId: stepId,
    name: 'transcript',
  },
  metadata: { contentType: 'application/json' },
  state: 'uploaded',
  sizeBytes: 123,
  sha256: 'a'.repeat(64),
  createdAt: '2026-12-05T00:00:00.000Z',
  updatedAt: '2026-12-05T00:01:00.000Z',
}

const download = vi.fn()
const logWarning = vi.fn()
const getBlobClient = vi.fn(() => ({ download }))
const getContainerClient = vi.fn(() => ({
  containerName: 'artifacts',
  getBlobClient,
}))
const storage = {
  service: { getContainerClient },
  container: 'artifacts',
} as unknown as ReturnType<typeof useArtifactStorage>

function eventFor(params = {
  runId,
  stepId,
}) {
  const request = new IncomingMessage(new Socket())
  request.method = 'GET'
  const event = createEvent(request, new ServerResponse(request))
  event.context.params = params
  return event
}

function response(body: string) {
  return {
    contentLength: Buffer.byteLength(body),
    readableStreamBody: Readable.from([Buffer.from(body)]),
  }
}

beforeEach(() => {
  vi.clearAllMocks()
  download.mockReset()
  vi.mocked(listArtifactsByReferences).mockResolvedValue([artifact])
  vi.mocked(useArtifactStorage).mockReturnValue(storage)
})

test('returns the full transcript using the registered blob key', async () => {
  const transcript = {
    conversation: [{ content: [{ text: 'Example transcript' }] }],
    extension_data: { example: true },
  }
  download.mockResolvedValue(response(JSON.stringify(transcript)))
  const event = eventFor()
  expect(await getTranscript(event)).toEqual(transcript)
  expect(requireUser).toHaveBeenCalledWith(event)
  expect(listArtifactsByReferences).toHaveBeenCalledWith({}, [artifact.reference])
  expect(getContainerClient).toHaveBeenCalledWith('artifacts')
  expect(getBlobClient).toHaveBeenCalledWith(`v1/runs/${runId}/steps/${stepId}/artifacts/transcript.json`)
  expect(event.node.res.getHeader('Cache-Control')).toBe('no-store')
})

test('rejects unauthenticated requests before looking up the transcript', async () => {
  vi.mocked(requireAuthentication).mockRejectedValueOnce(createError({ statusCode: 401 }))
  await expect(getTranscript(eventFor())).rejects.toMatchObject({ statusCode: 401 })
  expect(listArtifactsByReferences).not.toHaveBeenCalled()
  expect(download).not.toHaveBeenCalled()
})

test.each(['runId', 'stepId'] as const)('rejects an invalid %s before looking up the transcript', async (field) => {
  await expect(getTranscript(eventFor({
    runId,
    stepId,
    [field]: 'invalid',
  }))).rejects.toMatchObject({
    statusCode: 400,
    data: { fieldErrors: { [field]: [expect.any(String)] } },
  })
  expect(listArtifactsByReferences).not.toHaveBeenCalled()
})

test('returns 404 when no transcript matches the run and step', async () => {
  vi.mocked(listArtifactsByReferences).mockResolvedValueOnce([])
  await expect(getTranscript(eventFor())).rejects.toMatchObject({ statusCode: 404 })
  expect(download).not.toHaveBeenCalled()
  expect(logWarning).not.toHaveBeenCalled()
})

test.each(['reserved', 'failed'] as const)('never reads a %s transcript blob', async (state) => {
  vi.mocked(listArtifactsByReferences).mockResolvedValueOnce([
    {
      ...artifact,
      state,
    },
  ])
  await expect(getTranscript(eventFor())).rejects.toMatchObject({ statusCode: 404 })
  expect(download).not.toHaveBeenCalled()
})

test('logs the missing Azure blob and returns 404', async () => {
  download.mockRejectedValue(Object.assign(new Error('Azure diagnostic'), { code: 'BlobNotFound' }))
  await expect(getTranscript(eventFor())).rejects.toMatchObject({ statusCode: 404 })
  expect(logWarning).toHaveBeenCalledWith({
    container: 'artifacts',
    blobName: `v1/runs/${runId}/steps/${stepId}/artifacts/transcript.json`,
    code: 'BlobNotFound',
  }, `Artifact blob is missing from Azure Storage: /artifacts/v1/runs/${runId}/steps/${stepId}/artifacts/transcript.json`)
})

test.each([
  'invalid JSON',
  '[]',
  JSON.stringify({ text: 'x'.repeat(1000) }),
])('rejects an invalid or oversized export', async (body) => {
  download.mockResolvedValue(response(body))
  await expect(getTranscript(eventFor())).rejects.toMatchObject({
    statusCode: 502,
    message: 'Transcript could not be read',
  })
})

test('keeps upstream errors out of the HTTP response', async () => {
  download.mockRejectedValue(new Error('Azure diagnostic'))
  await expect(getTranscript(eventFor())).rejects.toMatchObject({
    statusCode: 502,
    message: 'Transcript could not be read',
  })
})
