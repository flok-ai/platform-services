/**
 * Slug generation for new projects.
 * @module
 */
import { randomInt } from 'node:crypto'
import { slugify } from '../../../shared/utils/slugify.utils.ts'

const SUFFIX_LENGTH = 4

/**
 * Build a URL slug for a project name: the slugified name, a hyphen and four random base-36 characters.
 * The suffix keeps project URLs from ever equalling a platform route and from colliding with a similar name.
 * @param name - A validated project name that slugifies to at least one character.
 * @returns A new slug on every call, such as `aks-architect-3fa9`.
 */
export function generateProjectSlug(name: string) {
  const suffix = randomInt(0, 36 ** SUFFIX_LENGTH).toString(36).padStart(SUFFIX_LENGTH, '0')
  return `${slugify(name)}-${suffix}`
}
