/**
 * Read a registered step transcript through the server's Blob identity.
 * @module
 */
import { json } from 'node:stream/consumers'
import { createError } from 'h3'
import type { ContainerClient } from '@azure/storage-blob'
import { transcriptSchema } from '../../../shared/utils/zod-schemas/run-read.schema.ts'
import type { ArtifactRef } from '../../../shared/types/artifact.ts'
import { useLogger } from '../use-logger.ts'
import { deriveBlobName } from './blob.utils.ts'

/**
 * Fetch a transcript as a JSON object while preserving its exporter-specific fields.
 * @param container - Azure client for the configured artifact container.
 * @param reference - Server-selected reference to the uploaded transcript.
 * @param maxBytes - Configured maximum transcript size.
 * @returns The transcript, or undefined if the registered blob is missing.
 * @throws H3Error 502 if storage fails or the export cannot be read as a bounded JSON object.
 */
export async function readTranscript(container: ContainerClient, reference: ArtifactRef, maxBytes: number) {
  const blobName = deriveBlobName(reference)
  const blob = container.getBlobClient(blobName)
  try {
    const { contentLength, readableStreamBody } = await blob.download()
    if (!readableStreamBody || contentLength === undefined || contentLength > maxBytes) {
      // The Node SDK exposes the body as a readable stream. Release an unread response.
      if (readableStreamBody && 'destroy' in readableStreamBody && typeof readableStreamBody.destroy === 'function') {
        readableStreamBody.destroy()
      }
      throw new Error('Invalid transcript response')
    }
    return transcriptSchema.parse(await json(readableStreamBody))
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'BlobNotFound') {
      useLogger('artifact').warn({
        container: container.containerName,
        blobName,
        code: error.code,
      }, 'Transcript blob is missing from Azure Storage')
      return undefined
    }
    throw createError({
      statusCode: 502,
      message: 'Transcript could not be read',
    })
  }
}
