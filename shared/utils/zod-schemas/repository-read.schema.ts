import { z } from 'zod'
import { uuidSchema } from './common.schema.ts'

export const repositoryParametersSchema = z.strictObject({ repositoryId: uuidSchema })

// URL path segment for a repository: lowercase words joined by hyphens, such as 'flok-ai-infrastructure'.
export const repositorySlugSchema = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
