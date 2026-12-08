import type { ContainerClient } from '@azure/storage-blob'
import { expect, test, vi } from 'vitest'
import { planP1 } from '../../../tests/support/artifact-fixtures.ts'
import { downloadArtifactBlob } from './download-artifact-blob.utils.ts'

vi.mock('../use-logger.ts', () => ({ useLogger: () => ({ warn }) }))

const warn = vi.fn()

test('logs the physical plan path when Azure reports a missing artifact', async () => {
  const download = vi.fn().mockRejectedValue(Object.assign(new Error('Azure diagnostic'), { code: 'BlobNotFound' }))
  const container = {
    containerName: 'artifacts',
    getBlobClient: vi.fn(() => ({ download })),
  } as unknown as ContainerClient

  await expect(downloadArtifactBlob(container, planP1)).resolves.toBeUndefined()
  expect(warn).toHaveBeenCalledWith({
    container: 'artifacts',
    blobName: `v1/runs/${planP1.runId}/steps/${planP1.producerStepId}/artifacts/plan.md`,
    code: 'BlobNotFound',
  }, `Artifact blob is missing from Azure Storage: /artifacts/v1/runs/${planP1.runId}/steps/${planP1.producerStepId}/artifacts/plan.md`)
})
