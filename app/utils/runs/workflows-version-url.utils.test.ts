import { expect, test } from 'vitest'
import { workflowsVersionUrl } from './workflows-version-url.utils.ts'

test('links a tag to that tag', () => {
  expect(workflowsVersionUrl('v0.3.0')).toBe('https://github.com/flok-ai/workflows/tree/v0.3.0')
})

test('links a git describe version to its commit', () => {
  expect(workflowsVersionUrl('v0.3.1-2-g1a2b3c4')).toBe('https://github.com/flok-ai/workflows/tree/1a2b3c4')
})

test('encodes characters that are not safe in a path', () => {
  expect(workflowsVersionUrl('v1+build.5')).toBe('https://github.com/flok-ai/workflows/tree/v1%2Bbuild.5')
})
