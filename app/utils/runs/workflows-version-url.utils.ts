/**
 * Link a recorded workflows version to its source on GitHub.
 * @module
 */

const WORKFLOWS_REPOSITORY_URL = 'https://github.com/flok-ai/workflows'

/**
 * Build the GitHub URL of the workflows source a run used. A version from `git describe`, such as
 * `v0.3.1-2-g1a2b3c4`, points at its commit because the tag alone would show the wrong source; a plain tag
 * or branch name points at that ref.
 * @param version - The workflows version the foreman recorded.
 * @returns The URL of the workflows repository at that version.
 */
export function workflowsVersionUrl(version: string): string {
  const commit = /-g([0-9a-f]{7,40})$/.exec(version)?.[1]
  return `${WORKFLOWS_REPOSITORY_URL}/tree/${encodeURIComponent(commit ?? version)}`
}
