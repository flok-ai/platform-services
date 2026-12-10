import { z } from 'zod'
import { slugify } from '../slugify.utils.ts'
import { descriptionSchema } from './common.schema.ts'
import { projectSlugSchema } from './project-read.schema.ts'

// No surrounding whitespace or line breaks. The name must also yield a slug, so it needs a letter or digit.
export const projectNameSchema = z.string().min(1).max(100).regex(/^\S(?:[^\r\n]*\S)?$/).refine(name => slugify(name) !== '')

export const createProjectRequestSchema = z.strictObject({
  name: projectNameSchema,
  description: descriptionSchema.nullable().optional(),
})
export type CreateProjectRequest = z.infer<typeof createProjectRequestSchema>

// The API generates every slug: the slugified name plus '-' and four random characters, so it can
// never equal a platform route. Callers never send one. The alphabet leaves out look-alikes: no
// 0 or o, and no i or l next to 1.
export const PROJECT_SLUG_SUFFIX_ALPHABET = '123456789abcdefghjkmnpqrstuvwxyz'
export const PROJECT_SLUG_SUFFIX_LENGTH = 4
export const generatedProjectSlugSchema = projectSlugSchema.regex(
  new RegExp('-[' + PROJECT_SLUG_SUFFIX_ALPHABET + ']{' + PROJECT_SLUG_SUFFIX_LENGTH + '}$'),
)
