/**
 * Turn free text into lowercase ASCII words joined by single hyphens.
 * Accents are dropped ('Café' becomes 'cafe'); other characters outside letters and digits separate words.
 * @param text - Any text, such as a project name.
 * @returns The slug base, or an empty string if the text has no ASCII letters or digits.
 */
export function slugify(text: string) {
  return text
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}
