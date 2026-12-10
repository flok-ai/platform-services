import { readdir, readFile } from 'node:fs/promises'
import { relative } from 'node:path'
import { fileURLToPath } from 'node:url'
import { expect, test } from 'vitest'

const apiDirectory = new URL('../../api/', import.meta.url)
const userRoutes = [
  'projects/index.get.ts',
  'projects/index.post.ts',
  'projects/[projectId]/runs.get.ts',
  'repositories/[repositoryId]/runs.get.ts',
  'runs/index.get.ts',
  'runs/[runId].get.ts',
  'runs/[runId]/steps/[stepId]/transcript.get.ts',
]
const runWriteRoles = new Map([['runs/index.post.ts', 'foreman'], ['runs/report.post.ts', 'run-reporter']])
// Unknown API paths only return JSON 404. The OAuth callback verifies GitHub identity
// before issuing a sealed session.
const unguardedRoutes = ['[...path].ts', 'auth/github.get.ts']

// These checks cover visible guard placement. They do not prove runtime control flow.
const authenticationFirst = /\bdefineEventHandler\(async \(event\)(?::[^\n]*?)?\s*=>\s*{\s*await requireAuthentication\(event\)/
const protectedCall = /\b(?:readArtifactBody|readArtifactId|readBody|readValidatedBody|getQuery|getValidatedQuery|getValidatedRouterParams|getRouter\w*|useDB|useArtifactStorage)\s*\(/

const files = await readdir(apiDirectory, {
  recursive: true,
  withFileTypes: true,
})
const routes = files.filter(file => file.isFile() && !file.name.endsWith('.md')).map(file =>
  relative(fileURLToPath(apiDirectory), file.parentPath + '/' + file.name),
)

for (const route of routes) {
  test('API route ' + route + ' authenticates first and authorizes before protected work', async () => {
    const source = await readFile(new URL(route, apiDirectory), 'utf8')
    if (route === 'auth/github.get.ts') {
      expect(source).toMatch(/\bdefineOAuthGitHubEventHandler\s*\(/)
      return
    }
    if (unguardedRoutes.includes(route)) {
      return
    }

    const authentication = source.match(authenticationFirst)
    expect(authentication, 'The first handler statement must authenticate the request').not.toBeNull()
    const afterAuthentication = source.slice(authentication!.index! + authentication![0].length)
    expect(afterAuthentication).not.toMatch(/\b(?:requireWorkflowCaller|requireUserSession|requireAuthentication)\s*\(/)
    const firstProtectedCall = afterAuthentication.search(protectedCall)
    expect(firstProtectedCall).toBeGreaterThanOrEqual(0)
    const authorization = afterAuthentication.slice(0, firstProtectedCall)
    if (userRoutes.includes(route)) {
      expect(authorization).toMatch(/\brequireUser\(event\)/)
    } else if (route.startsWith('artifacts/') || route === 'steps/report.post.ts') {
      expect(authorization).toMatch(/\bawait requireStepContext\(event\)/)
    } else {
      const role = runWriteRoles.get(route)
      expect(role, 'Classify the required authorization for ' + route).toBeDefined()
      const kindCheck = authorization.indexOf('requirePodPrincipal(event)')
      expect(kindCheck).toBeGreaterThanOrEqual(0)
      expect(authorization.indexOf('caller.role !== \'' + role + '\'')).toBeGreaterThan(kindCheck)
    }
  })
}

test('unguarded route allow-list contains only existing routes', () => {
  for (const route of unguardedRoutes) {
    expect(routes).toContain(route)
  }
})
