import { ARTIFACT_STATES } from '../../enums/artifact-state.ts'
import { z } from 'zod'
import {
  contentTypeSchema, descriptionSchema, detailsSchema, nameSchema, sha256Schema,
  sizeBytesSchema, titleSchema, utcInstantSchema, uuidSchema,
} from './common.schema.ts'
import { uploadSasSchema } from './sas.schema.ts'

export const artifactStateSchema = z.enum(ARTIFACT_STATES)
export type ArtifactState = z.infer<typeof artifactStateSchema>
const descriptiveMetadata = {
  contentType: contentTypeSchema,
  kind: nameSchema.optional(),
  title: titleSchema.optional(),
  description: descriptionSchema.optional(),
}

export const artifactIdParametersSchema = z.strictObject({ id: uuidSchema })

// Public requests never accept producing step ID, permissions or timestamps.
export const createArtifactRequestSchema = z.strictObject({
  name: nameSchema,
  ...descriptiveMetadata,
})
// An upload report: success with the reported size and hash, or failure. Each report
// replaces the previous state, size, hash and details; omitted details are cleared.
export const completeArtifactRequestSchema = z.discriminatedUnion('state', [
  z.strictObject({
    state: z.literal(ARTIFACT_STATES.UPLOADED),
    sizeBytes: sizeBytesSchema,
    sha256: sha256Schema,
    details: detailsSchema.optional(),
  }),
  z.strictObject({
    state: z.literal(ARTIFACT_STATES.FAILED),
    details: detailsSchema.optional(),
  }),
])

// Write permissions do not imply read permissions: acknowledgments exclude
// stored descriptive metadata, producing step ID and timestamps.
export const createArtifactResponseSchema = z.strictObject({
  id: uuidSchema,
  state: artifactStateSchema,
  upload: uploadSasSchema,
})
export const newArtifactResponseSchema = createArtifactResponseSchema.extend({
  state: z.literal(ARTIFACT_STATES.RESERVED),
})
export const completeArtifactResponseSchema = z.strictObject({
  id: uuidSchema,
  state: z.enum([ARTIFACT_STATES.UPLOADED, ARTIFACT_STATES.FAILED]),
})

// updatedAt changes on every accepted write: a repeated POST or a completion report.
const publicMetadata = {
  id: uuidSchema,
  name: nameSchema,
  ...descriptiveMetadata,
  createdAt: utcInstantSchema,
  updatedAt: utcInstantSchema,
}
export const reservedArtifactInfoSchema = z.strictObject({
  ...publicMetadata,
  state: z.literal(ARTIFACT_STATES.RESERVED),
})
export const uploadedArtifactInfoSchema = z.strictObject({
  ...publicMetadata,
  state: z.literal(ARTIFACT_STATES.UPLOADED),
  sizeBytes: sizeBytesSchema,
  sha256: sha256Schema,
  details: detailsSchema.optional(),
})
export const failedArtifactInfoSchema = z.strictObject({
  ...publicMetadata,
  state: z.literal(ARTIFACT_STATES.FAILED),
  details: detailsSchema.optional(),
})
export const artifactInfoSchema = z.discriminatedUnion('state', [
  reservedArtifactInfoSchema,
  uploadedArtifactInfoSchema,
  failedArtifactInfoSchema,
])
export const listArtifactsResponseSchema = z.strictObject({
  artifacts: z.array(artifactInfoSchema),
})
