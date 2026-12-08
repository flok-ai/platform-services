/**
 * Server-side downloads of registered artifact blobs.
 * @module
 */
import type { ContainerClient } from '@azure/storage-blob'
import type { ArtifactRef } from '../../../shared/types/artifact.ts'
import { useLogger } from '../use-logger.ts'
import { deriveBlobName } from './blob.utils.ts'

/**
 * Download an artifact blob and log when Azure reports it missing.
 * @param container - Azure client for the configured artifact container.
 * @param reference - Server-selected reference to the registered artifact.
 * @returns The Azure download response, or undefined if the blob is missing.
 * @throws The storage error for any other download failure.
 */
export async function downloadArtifactBlob(container: ContainerClient, reference: ArtifactRef) {
  const blobName = deriveBlobName(reference)
  try {
    return await container.getBlobClient(blobName).download()
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'BlobNotFound') {
      useLogger('artifact').warn({
        container: container.containerName,
        blobName,
        code: error.code,
      }, `Artifact blob is missing from Azure Storage: /${container.containerName}/${blobName}`)
      return undefined
    }
    throw error
  }
}
