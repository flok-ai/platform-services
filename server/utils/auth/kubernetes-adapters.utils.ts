/**
 * Pod-bound Kubernetes authentication, ported from the GitHub token broker.
 * @module
 */
import { readFile } from 'node:fs/promises'
import { uuidSchema } from '../../../shared/utils/zod-schemas/common.schema.ts'

/** TokenReview outcome and the bound identity when the review succeeds. */
export type TokenReviewResult
  = | {
    authenticated: false
    audienceMatches: boolean
  }
  | {
    authenticated: true
    audienceMatches: boolean
    namespace: string
    serviceAccount: string
    podName: string
    podUid: string
  }

/** Review a presented token for the configured audience. */
export type TokenValidator = (token: string) => Promise<TokenReviewResult>
/** Fetch the pod and its workflow metadata after reviewing its credential. */
export type PodLookup = (pod: {
  namespace: string
  podName: string
}) => Promise<{
  uid: string
  serviceAccount: string
  annotations: Record<string, string>
  agentImage: string | null
  agentImageId: string | null
  workflowUid?: string
}>

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

/** Sanitized failure from the Kubernetes API or the mounted service credential. */
export class KubernetesDependencyError extends Error {
  constructor() {
    super('Kubernetes dependency unavailable')
    this.name = 'KubernetesDependencyError'
  }
}

interface Connection {
  api: URL
  tokenPath: string
}

type Pod = Awaited<ReturnType<PodLookup>>

const defaultApiUrl = 'https://kubernetes.default.svc'
const defaultTokenPath = '/var/run/secrets/kubernetes.io/serviceaccount/token'
const denied = Object.freeze({
  authenticated: false,
  audienceMatches: false,
} as const)

function nonempty(value: unknown): value is string {
  return typeof value === 'string' && /^\S+$/.test(value)
}

// Namespace is a DNS label; pod and ServiceAccount names are DNS subdomains.
function name(value: unknown, namespace = false): value is string {
  return typeof value === 'string' && value.length <= (namespace ? 63 : 253)
    && (!namespace || !value.includes('.'))
    && value.split('.').every(label => /^[a-z0-9](?:[-a-z0-9]*[a-z0-9])?$/.test(label))
}

function singleExtra(value: unknown): value is [string] {
  return Array.isArray(value) && value.length === 1 && nonempty(value[0])
}

function isStringMap(value: unknown): value is Record<string, string> {
  return isRecord(value) && Object.values(value).every(entry => typeof entry === 'string')
}

function hasCredentials(url: URL): boolean {
  return url.username !== '' || url.password !== ''
}

function isOriginOnly(url: URL): boolean {
  return url.pathname === '/' && url.search === '' && url.hash === ''
}

function isApiOrigin(url: URL): boolean {
  return url.protocol === 'https:' && !hasCredentials(url) && isOriginOnly(url)
}

function hasReviewError(error: unknown): boolean {
  return error !== undefined && error !== ''
}

function hasAudience(audiences: unknown, audience: string): boolean {
  return Array.isArray(audiences)
    && audiences.every(audience => typeof audience === 'string')
    && audiences.includes(audience)
}

function isAudienceReview(status: Record<string, unknown>, audience: string): boolean {
  return status.authenticated === true && !hasReviewError(status.error) && hasAudience(status.audiences, audience)
}

// ServiceAccount usernames have the form system:serviceaccount:<namespace>:<name>.
function parseServiceAccount(username: unknown): {
  namespace: string
  serviceAccount: string
} | undefined {
  const parts = typeof username === 'string' ? username.split(':') : []
  const [
    system,
    kind,
    namespace,
    serviceAccount,
  ] = parts
  if (parts.length !== 4 || system !== 'system' || kind !== 'serviceaccount') {
    return undefined
  }
  if (!name(namespace, true) || !name(serviceAccount)) {
    return undefined
  }
  return {
    namespace,
    serviceAccount,
  }
}

function parseBoundPod(extra: Record<string, unknown>): {
  podName: string
  podUid: string
} | undefined {
  const podNames = extra['authentication.kubernetes.io/pod-name']
  const podUids = extra['authentication.kubernetes.io/pod-uid']
  if (!singleExtra(podNames) || !name(podNames[0]) || !singleExtra(podUids)) {
    return undefined
  }
  return {
    podName: podNames[0],
    podUid: podUids[0],
  }
}

function parseTokenReview(result: unknown, audience: string): TokenReviewResult {
  if (!isRecord(result) || !isRecord(result.status)) {
    return denied
  }
  const status = result.status
  if (!isAudienceReview(status, audience) || !isRecord(status.user)) {
    return denied
  }
  const account = parseServiceAccount(status.user.username)
  const pod = isRecord(status.user.extra) ? parseBoundPod(status.user.extra) : undefined
  if (!account || !pod) {
    return denied
  }
  return {
    authenticated: true,
    audienceMatches: true,
    namespace: account.namespace,
    serviceAccount: account.serviceAccount,
    podName: pod.podName,
    podUid: pod.podUid,
  }
}

function workflowUid(references: unknown): string | undefined {
  if (!Array.isArray(references)) {
    return undefined
  }
  const owners = references.filter(owner => isRecord(owner)
    && owner.apiVersion === 'argoproj.io/v1alpha1' && owner.kind === 'Workflow' && owner.controller === true)
  const uid = uuidSchema.safeParse(owners[0]?.uid)
  return owners.length === 1 && uid.success ? uid.data : undefined
}

function mainImageId(status: unknown): string | null {
  if (!isRecord(status) || !Array.isArray(status.containerStatuses)) {
    return null
  }
  const main: unknown = status.containerStatuses.find(container => isRecord(container) && container.name === 'main')
  return isRecord(main) && nonempty(main.imageID) ? main.imageID : null
}

function parsePod(result: unknown): Pod {
  if (!isRecord(result) || !isRecord(result.metadata) || !isRecord(result.spec)) {
    throw new KubernetesDependencyError()
  }
  if (!nonempty(result.metadata.uid) || !name(result.spec.serviceAccountName)) {
    throw new KubernetesDependencyError()
  }
  const annotations = result.metadata.annotations ?? {}
  if (!isStringMap(annotations)) {
    throw new KubernetesDependencyError()
  }
  const containers = result.spec.containers
  const main: unknown = Array.isArray(containers)
    ? containers.find(container => isRecord(container) && container.name === 'main')
    : undefined
  return {
    uid: result.metadata.uid,
    serviceAccount: result.spec.serviceAccountName,
    annotations,
    agentImage: isRecord(main) && nonempty(main.image)
      ? main.image
      : annotations['flok-ai.com/agent-image']?.trim() || null,
    // Keep Kubernetes imageID terminology for the observed value.
    agentImageId: mainImageId(result.status),
    workflowUid: workflowUid(result.metadata.ownerReferences),
  }
}

function parseApiUrl(value: string | undefined): URL {
  let api: URL
  try {
    api = new URL(value ?? defaultApiUrl)
  } catch {
    throw new KubernetesDependencyError()
  }
  if (!isApiOrigin(api)) {
    throw new KubernetesDependencyError()
  }
  return api
}

function tokenReviewRequest(token: string, audience: string): RequestInit {
  return {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      apiVersion: 'authentication.k8s.io/v1',
      kind: 'TokenReview',
      spec: {
        token,
        audiences: [audience],
      },
    }),
  }
}

// Read the mounted token per call so projected-token refreshes are observed.
async function readServiceToken(tokenPath: string): Promise<string> {
  const token = (await readFile(tokenPath, 'utf8')).trim()
  if (!nonempty(token)) {
    throw new KubernetesDependencyError()
  }
  return token
}

// A successful review with malformed JSON is an unauthenticated result.
// Body transport failures still become dependency errors in request().
async function readJson(response: Response): Promise<unknown> {
  try {
    return await response.json()
  } catch (error) {
    if (error instanceof SyntaxError) {
      return undefined
    }
    throw error
  }
}

async function request(connection: Connection, path: string, options: RequestInit, expectedStatus: number): Promise<unknown> {
  try {
    const token = await readServiceToken(connection.tokenPath)
    const response = await fetch(new URL(path, connection.api), {
      ...options,
      headers: {
        ...options.headers,
        authorization: `Bearer ${token}`,
        accept: 'application/json',
      },
      redirect: 'error',
      signal: AbortSignal.timeout(30_000),
    })
    if (response.status !== expectedStatus) {
      await response.body?.cancel()
      throw new KubernetesDependencyError()
    }
    return await readJson(response)
  } catch {
    // Neither API error bodies nor filesystem/network causes may escape.
    throw new KubernetesDependencyError()
  }
}

/**
 * Build TokenReview and bound-pod lookups using the in-cluster service credential.
 * @param audience - Required audience for presented pod tokens.
 * @param env - Optional Kubernetes endpoint and service credential path overrides.
 * @returns Validator and lookup with sanitized dependency errors.
 */
export function createKubernetesAdapters(
  audience: string,
  env: NodeJS.ProcessEnv = process.env,
): {
  tokenValidator: TokenValidator
  podLookup: PodLookup
} {
  const connection: Connection = {
    api: parseApiUrl(env.KUBERNETES_API_URL),
    tokenPath: env.KUBERNETES_SERVICE_ACCOUNT_TOKEN_PATH ?? defaultTokenPath,
  }

  const tokenValidator: TokenValidator = async (token) => {
    const result = await request(connection, '/apis/authentication.k8s.io/v1/tokenreviews', tokenReviewRequest(token, audience), 201)
    return parseTokenReview(result, audience)
  }

  const podLookup: PodLookup = async ({ namespace, podName }) => {
    if (!name(namespace, true) || !name(podName)) {
      throw new KubernetesDependencyError()
    }
    const result = await request(connection, `/api/v1/namespaces/${encodeURIComponent(namespace)}/pods/${encodeURIComponent(podName)}`, { method: 'GET' }, 200)
    return parsePod(result)
  }

  return {
    tokenValidator,
    podLookup,
  }
}
