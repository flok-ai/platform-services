/**
 * Slug generation for new projects.
 * @module
 */
import { randomInt } from 'node:crypto'
import { slugify } from '../../../shared/utils/slugify.utils.ts'
import { PROJECT_SLUG_SUFFIX_ALPHABET, PROJECT_SLUG_SUFFIX_LENGTH } from '../../../shared/utils/zod-schemas/project-write.schema.ts'

/**
 * Build a URL slug for a project name: the slugified name, a hyphen and four random characters from an alphabet without look-alikes (no 0, o, i or l).
 * The suffix keeps project URLs from ever equalling a platform route and from colliding with a similar name.
 * @param name - A validated project name that slugifies to at least one character.
 * @returns A new slug on every call, such as `aks-architect-3fa9`.
 */
export function generateProjectSlug(name: string) {
  const suffix = Array.from({ length: PROJECT_SLUG_SUFFIX_LENGTH }, () => PROJECT_SLUG_SUFFIX_ALPHABET[randomInt(PROJECT_SLUG_SUFFIX_ALPHABET.length)]).join('')
  return `${slugify(name)}-${suffix}`
}
