/**
 * Pick a syntax highlighting language for a file the agent edited.
 * @module
 */

/**
 * Name the language to highlight a file in, taken from its extension. The highlighter maps
 * extensions it knows to grammars and shows anything else as plain text, so this does not validate them.
 * @param path - A file path from a write or edit call.
 * @returns The lowercase extension, the file name for extensionless names such as `Makefile`
 * and `Dockerfile`, or undefined when the path has no file name.
 */
export function fileLanguage(path: string): string | undefined {
  const name = path.split('/').at(-1)
  if (!name) {
    return undefined
  }
  const dot = name.lastIndexOf('.')
  return (dot > 0 ? name.slice(dot + 1) : name).toLowerCase()
}
