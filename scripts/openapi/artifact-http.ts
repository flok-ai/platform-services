// Handwritten HTTP metadata. Schema definitions remain in shared Zod modules;
// examples here are documentation only, not test data.
import { STEP_ROLES } from '../../shared/enums/step-role.ts'
import { READINESS_STATUSES } from '../../shared/enums/readiness-status.ts'
import { RUN_STATUSES } from '../../shared/enums/run-status.ts'
import { ARTIFACT_STATES } from '../../shared/enums/artifact-state.ts'
import { TASK_SIZES } from '../../shared/enums/task-size.ts'
import type { ReadinessReport } from '../../shared/utils/zod-schemas/readiness.schema.ts'

const artifactId = '40000000-0000-4000-8000-000000000001'
const examples = {
  createRequest: {
    name: 'plan',
    contentType: 'text/markdown',
    title: 'Implementation plan',
  },
  createResponse: {
    id: artifactId,
    state: ARTIFACT_STATES.RESERVED,
    upload: {
      url: `https://account.blob.core.windows.net/artifacts/v1/runs/10000000-0000-4000-8000-000000000001/steps/20000000-0000-4000-8000-000000000001/artifacts/plan.md?sp=w&sig=DOCUMENTATION-ONLY`,
      method: 'PUT',
      expiresAt: '2026-10-27T10:05:00.000Z',
      headers: {
        'x-ms-blob-type': 'BlockBlob',
        'Content-Type': 'text/markdown',
      },
    },
  },
  completeRequest: {
    state: ARTIFACT_STATES.UPLOADED,
    sizeBytes: 5,
    sha256: '1b4025dc7b8d27cf38df85e77b20ed44a00851a2c28b338560560d85deded8e3',
  },
  completeResponse: {
    id: artifactId,
    state: ARTIFACT_STATES.UPLOADED,
  },
  info: {
    id: artifactId,
    name: 'plan',
    contentType: 'text/markdown',
    title: 'Implementation plan',
    createdAt: '2026-10-27T10:00:00.000Z',
    updatedAt: '2026-10-27T10:01:00.000Z',
    state: ARTIFACT_STATES.UPLOADED,
    sizeBytes: 5,
    sha256: '1b4025dc7b8d27cf38df85e77b20ed44a00851a2c28b338560560d85deded8e3',
  },
  download: {
    url: `https://account.blob.core.windows.net/artifacts/v1/runs/10000000-0000-4000-8000-000000000001/steps/20000000-0000-4000-8000-000000000001/artifacts/plan.md?sp=r&sig=DOCUMENTATION-ONLY`,
    method: 'GET',
    expiresAt: '2026-10-27T10:05:00.000Z',
  },
}

const assessment = {
  version: 1,
  kind: 'fix',
  estimatedMinutes: 45,
  specification: 'detailed',
  rationale: 'The issue identifies the failing code path and expected behavior.',
}

const run = {
  id: '10000000-0000-4000-8000-000000000001',
  repository: 'flok-ai/platform-services',
  repositoryId: '30000000-0000-4000-8000-000000000001',
  repositorySlug: 'flok-ai-platform-services',
  projectId: '40000000-0000-4000-8000-000000000001',
  projectSlug: 'flok-3fa9',
  projectName: 'Flok',
  issue: {
    number: 69,
    title: null,
    tldr: null,
  },
  pullRequest: {
    number: 70,
    title: null,
  },
  issueNumber: 69,
  prUrl: 'https://github.com/flok-ai/platform-services/pull/70',
  status: RUN_STATUSES.SUCCEEDED,
  durationSeconds: 30.5,
  costUsd: 0.012345,
  createdAt: '2026-11-30T10:00:00.000Z',
  steps: [
    {
      role: 'planner',
      status: RUN_STATUSES.SUCCEEDED,
    },
    {
      role: 'coder',
      status: RUN_STATUSES.SUCCEEDED,
    },
    {
      role: 'reviewer',
      status: RUN_STATUSES.FAILED,
    },
  ],
}

const project = {
  id: '40000000-0000-4000-8000-000000000001',
  name: 'Flok',
  slug: 'flok-3fa9',
  description: 'Agentic software delivery platform',
  repositories: [
    {
      id: '30000000-0000-4000-8000-000000000001',
      fullName: 'flok-ai/platform-services',
      slug: 'flok-ai-platform-services',
      description: null,
      runCount: 3,
      lastRun: {
        id: '10000000-0000-4000-8000-000000000001',
        status: 'Succeeded',
        durationSeconds: 163.4,
        costUsd: 0.18,
        createdAt: '2026-10-27T09:00:00.000Z',
      },
    },
  ],
}

const noStoreHeaders = {
  'Cache-Control': {
    schema: {
      type: 'string',
      enum: ['no-store'],
    },
  },
}

const readinessTimestamp = '2026-10-30T13:58:04.299Z'
const readyReport: ReadinessReport = {
  status: READINESS_STATUSES.PASS,
  message: 'Server is up and running.',
  timestamp: readinessTimestamp,
  uptime: 1234,
  uptime_human_readable: '20 minutes and 34 seconds',
  checks: {
    'postgres:connection': [
      {
        componentType: 'datastore',
        status: READINESS_STATUSES.PASS,
        time: readinessTimestamp,
      },
    ],
    'azure-storage:configuration': [
      {
        componentType: 'component',
        status: READINESS_STATUSES.PASS,
        time: readinessTimestamp,
      },
    ],
    'postgres:migrations': [
      {
        componentType: 'datastore',
        status: READINESS_STATUSES.PASS,
        time: readinessTimestamp,
      },
    ],
  },
}

function readinessResponse(description: string, example: ReadinessReport) {
  return {
    description,
    headers: noStoreHeaders,
    content: {
      'application/health+json': {
        schema: { $ref: '#/components/schemas/ReadinessReport' },
        example,
      },
    },
  }
}

function jsonMedia(schema: string, value?: unknown) {
  return {
    'application/json': {
      schema: { $ref: `#/components/schemas/${schema}` },
      ...(value === undefined ? {} : { example: value }),
    },
  }
}
function response(schema: string, value: unknown, description = 'Success', headers?: object) {
  return {
    description,
    ...(headers ? { headers } : {}),
    content: jsonMedia(schema, value),
  }
}
function requestBody(schema: string, value: unknown) {
  return {
    required: true,
    content: jsonMedia(schema, value),
  }
}
const errorDescriptions: Record<number, string> = {
  400: 'Invalid body or route parameter; `data` holds z.flattenError() output',
  401: 'Missing, malformed, expired or invalid credentials, or an unauthorized principal kind',
  403: 'Caller is forbidden from establishing the required role or performing the requested action',
  404: 'Artifact is missing or not visible to the caller; the two are indistinguishable',
  409: 'Download requested while the latest report is not a successful upload',
  500: 'Unexpected database or storage failure',
  503: 'Kubernetes authentication unavailable or artifact storage not configured',
}
function errors(...statuses: number[]) {
  return Object.fromEntries(statuses.map(status => [
    status,
    {
      description: errorDescriptions[status],
      content: jsonMedia('ErrorResponse'),
    },
  ]))
}

// Operations are tagged by resource; documentation tools such as the docs site group them by tag.
const artifactTags = ['Artifacts']

// The caller receives an independent tree through buildArtifactOpenApi().
// There is no filesystem access, server validation or test-runner dependency.
export function buildArtifactHttpContract() {
  const idParameter = [
    {
      name: 'id',
      in: 'path',
      required: true,
      schema: { $ref: '#/components/schemas/Uuid' },
      example: artifactId,
    },
  ]
  return {
    'openapi': '3.0.3',
    'info': {
      title: 'Artifact service contract',
      version: '0.7.0',
      description: 'One current artifact per producing step/name. The requireAuthentication guard establishes the principal and requireStepContext establishes event.context.step; role policy and exact bindings determine access. Missing or not visible is 404; visible but wrong action is 403. Planners write their own plan; coders and reviewers read bound plans. Each agent pod can upload its own write-only transcript and report its step once. Bytes move directly between caller and Azure Blob Storage. Errors use Nitro\'s createError() JSON.',
    },
    'x-step-context': {
      location: 'event.context.step',
      schema: { $ref: '#/components/schemas/StepContext' },
    },
    'security': [{ StepBearer: [] }],
    'paths': {
      '/api/projects': {
        get: {
          operationId: 'listProjects',
          tags: ['Projects'],
          summary: 'List projects with their repositories',
          description: 'Returns every project by name, each with its current repositories by full name. A project without repositories has an empty list.',
          security: [{ UserSession: [] }],
          responses: {
            200: response('ProjectList', [project], 'Projects and repositories', noStoreHeaders),
            ...errors(401, 403, 500, 503),
          },
        },
        post: {
          operationId: 'createProject',
          tags: ['Projects'],
          summary: 'Create a project',
          description: 'Any signed-in user can create a project; there is no authorization beyond authentication yet. The server generates the slug from the name plus four random look-alike-free characters, so callers never send one. A new project has no repositories.',
          security: [{ UserSession: [] }],
          requestBody: requestBody('CreateProjectRequest', {
            name: 'Flok',
            description: 'Agentic software delivery platform',
          }),
          responses: {
            201: response('Project', {
              ...project,
              repositories: [],
            }, 'Project created', noStoreHeaders),
            ...errors(400, 401, 500, 503),
            409: {
              description: 'A project with this name already exists',
              content: jsonMedia('ErrorResponse'),
            },
          },
        },
      },
      '/api/projects/{projectId}/runs': {
        get: {
          operationId: 'listProjectRuns',
          tags: ['Projects'],
          summary: 'List the runs of one project',
          description: 'Returns the run summaries of repositories currently in the project, newest first. An existing project without runs returns an empty list; an unknown project returns 404.',
          security: [{ UserSession: [] }],
          parameters: [
            {
              name: 'projectId',
              in: 'path',
              required: true,
              schema: { $ref: '#/components/schemas/Uuid' },
              example: project.id,
            },
          ],
          responses: {
            200: response('RunList', [run], 'Run summaries', noStoreHeaders),
            ...errors(400, 401, 403, 404, 500, 503),
          },
        },
      },
      '/api/repositories/{repositoryId}/runs': {
        get: {
          operationId: 'listRepositoryRuns',
          tags: ['Repositories'],
          summary: 'List the runs of one repository',
          description: 'Returns the run summaries of the repository, newest first. An existing repository without runs returns an empty list; an unknown repository returns 404.',
          security: [{ UserSession: [] }],
          parameters: [
            {
              name: 'repositoryId',
              in: 'path',
              required: true,
              schema: { $ref: '#/components/schemas/Uuid' },
              example: run.repositoryId,
            },
          ],
          responses: {
            200: response('RunList', [run], 'Run summaries', noStoreHeaders),
            ...errors(400, 401, 403, 404, 500, 503),
          },
        },
      },
      '/api/runs': {
        get: {
          operationId: 'listRuns',
          tags: ['Runs'],
          summary: 'List run summaries',
          description: 'Returns recorded runs newest first with their repositories and current projects. Status and duration are null until a final run report is available. Each run lists its steps by role and outcome only.',
          security: [{ UserSession: [] }],
          responses: {
            200: response('RunList', [run], 'Run summaries', noStoreHeaders),
            ...errors(401, 403, 500, 503),
          },
        },
        post: {
          operationId: 'createRun',
          tags: ['Runs'],
          summary: 'Register a Workflow run',
          description: 'Foreman only. The repository must already be registered in Flok. Workflows version and per-step turn caps are optional. Repeated registration of the same Workflow UID for a registered repository returns the original run ID.',
          requestBody: requestBody('CreateRunRequest', {
            workflowType: 'initial-release',
            repository: 'flok-ai/platform-services',
            issueNumber: 69,
            workflowsVersion: 'v0.3.1-2-g1a2b3c4',
            stepTurnCaps: {
              'planner': 60,
              'coder': 150,
              'coder-fix': 100,
            },
            stepModels: {
              'planner': 'example-model',
              'coder': 'example-model',
              'coder-fix': 'example-model',
            },
          }),
          responses: {
            201: response('CreateRunResponse', {
              runId: '10000000-0000-4000-8000-000000000001',
            }, 'Run registered', noStoreHeaders),
            ...errors(400, 401, 403, 500, 503),
          },
        },
      },
      '/api/runs/{runId}': {
        get: {
          operationId: 'getRun',
          tags: ['Runs'],
          summary: 'Read one run and its steps',
          description: 'Steps are ordered by start time, with unreported steps last. Step status is derived from the reported exit code. Assessment size is derived from the planner’s reported estimate in minutes.',
          security: [{ UserSession: [] }],
          parameters: [
            {
              name: 'runId',
              in: 'path',
              required: true,
              schema: { $ref: '#/components/schemas/Uuid' },
              example: run.id,
            },
          ],
          responses: {
            200: response('RunDetail', {
              ...run,
              branch: null,
              assessment: {
                ...assessment,
                size: TASK_SIZES.SMALL,
              },
              pullRequest: {
                ...run.pullRequest,
                url: run.prUrl,
                tldr: null,
                state: null,
                mergedAt: null,
                closedAt: null,
              },
              workflowsVersion: 'v0.3.1-2-g1a2b3c4',
              stepTurnCaps: {
                'planner': 60,
                'coder': 150,
                'coder-fix': 100,
              },
              steps: [
                {
                  id: '20000000-0000-4000-8000-000000000001',
                  role: STEP_ROLES.PLANNER,
                  model: 'example-model',
                  agentImage: 'registry.example.com/agent-base:sha-abc123',
                  agentImageId: 'registry.example.com/agent-base@sha256:1b4025dc7b8d27cf38df85e77b20ed44a00851a2c28b338560560d85deded8e3',
                  startedAt: '2026-12-09T07:19:13.000Z',
                  status: RUN_STATUSES.SUCCEEDED,
                  exitCode: 0,
                  cause: null,
                  summary: null,
                  durationSeconds: 27,
                  inputTokens: 2000,
                  outputTokens: 500,
                  cacheReadInputTokens: 0,
                  cacheWriteInputTokens: 0,
                  costUsd: 0.012345,
                },
              ],
            }, 'Run and steps', noStoreHeaders),
            ...errors(400, 401, 403, 500, 503),
            404: response('ErrorResponse', undefined, 'Run not found'),
          },
        },
      },
      // Transcript is a singleton under the step. Future generated output reads
      // use /api/runs/{runId}/steps/{stepId}/artifacts/{name}, including artifacts/plan.
      '/api/runs/{runId}/steps/{stepId}/transcript': {
        get: {
          operationId: 'getStepTranscript',
          tags: ['Steps'],
          summary: 'Read a step transcript',
          description: 'Returns the complete uploaded Goose JSON export through the server. Requires a signed-in user session.',
          security: [{ UserSession: [] }],
          parameters: [
            {
              name: 'runId',
              in: 'path',
              required: true,
              schema: { $ref: '#/components/schemas/Uuid' },
              example: run.id,
            },
            {
              name: 'stepId',
              in: 'path',
              required: true,
              schema: { $ref: '#/components/schemas/Uuid' },
              example: '20000000-0000-4000-8000-000000000001',
            },
          ],
          responses: {
            200: response('Transcript', undefined, 'Complete transcript JSON object', noStoreHeaders),
            ...errors(400, 401, 403, 500, 503),
            404: response('ErrorResponse', undefined, 'No uploaded transcript for this run and step'),
            502: response('ErrorResponse', undefined, 'Transcript storage failed or the export could not be read'),
          },
        },
      },
      '/api/runs/report': {
        post: {
          operationId: 'reportRun',
          tags: ['Runs'],
          summary: 'Report the Workflow outcome',
          description: 'Only the run-reporter ServiceAccount may report its registered Workflow. Any PR URL must refer to the registered repository. Optional pullRequest context requires a non-null prUrl and updates shared PR context. The first report wins. A failed run takes the earliest reported step cause by finish time, falling back to unclassified.',
          requestBody: requestBody('RunReportRequest', {
            status: RUN_STATUSES.SUCCEEDED,
            durationSeconds: 734.2,
            prUrl: 'https://github.com/flok-ai/platform-services/pull/73',
            failures: [],
          }),
          responses: {
            200: response('CreateRunResponse', {
              runId: '10000000-0000-4000-8000-000000000001',
            }, 'Run reported', noStoreHeaders),
            ...errors(400, 401, 403, 500, 503),
            409: {
              description: 'Run already reported.',
              content: jsonMedia('ErrorResponse'),
            },
          },
        },
      },
      '/api/steps/report': {
        post: {
          operationId: 'reportStep',
          tags: ['Steps'],
          summary: 'Report the caller’s step',
          description: 'Agent pods only. Optional summary is truncated to 1500 characters at storage. Only planners may send an assessment with an estimate in minutes. Only coders may send branch. Reports with either field from another role receive 400. Timestamps are UTC and finish must be at or after start. Send null usage if the export failed. The optional stopSignal classifies non-zero exits other than 75, 78 and 143. Exit 75 indicates a temporary upstream failure. The live pod supplies the model, full declared main container image reference from the pod spec and main container image ID. The first report saves the cost estimate and adds it to the run total.',
          requestBody: requestBody('StepReportRequest', {
            startedAt: '2026-11-30T10:00:00Z',
            finishedAt: '2026-11-30T10:05:12Z',
            exitCode: 1,
            stopSignal: 'turn_limit_reached',
            assessment,
            usage: {
              inputTokens: 12345,
              outputTokens: 2345,
              cacheReadInputTokens: 1000,
              cacheWriteInputTokens: 0,
            },
          }),
          responses: {
            200: response('StepReportResponse', {
              stepId: '20000000-0000-4000-8000-000000000001',
              model: 'openai/gpt-5.2-codex',
              costUsd: 0.052859,
              cause: 'turn_limit_reached',
            }, 'Step reported'),
            ...errors(400, 401, 403, 500, 503),
            409: {
              description: 'Step already reported. Its stored report and run total are unchanged.',
              content: jsonMedia('ErrorResponse'),
            },
          },
        },
      },
      '/api/artifacts': {
        post: {
          operationId: 'createArtifact',
          tags: artifactTags,
          summary: 'Create artifact and upload SAS',
          description: 'Insert, or replace the descriptive metadata of, the caller\'s step/name artifact (last write wins; omitted optional fields are cleared). State, size and hash are kept. Every call issues a fresh write SAS for the same blob.',
          requestBody: requestBody('CreateArtifactRequest', examples.createRequest),
          responses: {
            200: response('CreateArtifactResponse', {
              ...examples.createResponse,
              state: ARTIFACT_STATES.UPLOADED,
            }, 'Existing artifact', noStoreHeaders),
            201: response('NewArtifactResponse', examples.createResponse, 'Created', noStoreHeaders),
            ...errors(401, 400, 403, 404, 500, 503),
          },
        },
        get: {
          operationId: 'listArtifacts',
          tags: artifactTags,
          summary: 'List artifacts',
          description: 'List readable metadata in any state, ordered by createdAt then id ascending. Possibly empty; never issues SAS URLs.',
          responses: {
            200: response('ListArtifactsResponse', { artifacts: [examples.info] }),
            ...errors(401, 403, 500, 503),
          },
        },
      },
      '/api/artifacts/{id}': {
        put: {
          operationId: 'completeArtifact',
          tags: artifactTags,
          summary: 'Update upload status',
          description: 'Report the outcome of the direct upload to Azure: `uploaded` with its size and SHA-256, or `failed`. Optional `details` carry free text, for example a short summary of why the upload failed. Each report replaces the previous state, size, hash and details (omitted details are cleared); no history. Uploaded bytes are not verified. Default maximum reported sizes are 1,000,000 bytes for plan and 10,000,000 bytes for transcript. Both limits are configurable.',
          parameters: idParameter,
          requestBody: requestBody('CompleteArtifactRequest', examples.completeRequest),
          responses: {
            200: response('CompleteArtifactResponse', examples.completeResponse),
            ...errors(400, 401, 403, 404, 500, 503),
          },
        },
        get: {
          operationId: 'getArtifact',
          tags: artifactTags,
          summary: 'Read artifact (without SAS)',
          parameters: idParameter,
          responses: {
            200: response('ArtifactInfo', examples.info),
            ...errors(400, 401, 403, 404, 500, 503),
          },
        },
      },
      '/api/artifacts/{id}/sas': {
        get: {
          operationId: 'getArtifactSas',
          tags: artifactTags,
          summary: 'Request download SAS URL',
          description: 'Issue a read SAS for the current blob; 409 unless the latest report is a successful upload.',
          parameters: idParameter,
          responses: {
            200: response('DownloadSas', examples.download, 'Success', noStoreHeaders),
            ...errors(400, 401, 403, 404, 409, 500, 503),
          },
        },
      },
      '/readyz': {
        get: {
          operationId: 'getReadiness',
          tags: ['Health'],
          summary: 'Check service readiness',
          description: 'Public readiness probe. Checks the PostgreSQL connection, Azure Blob Storage configuration, and completed startup migrations in production builds. The storage check reads configuration only and makes no Azure request. Failure causes appear in server logs.',
          security: [],
          responses: {
            200: readinessResponse('All applicable checks passed.', readyReport),
            503: readinessResponse('At least one readiness check failed.', {
              ...readyReport,
              status: READINESS_STATUSES.FAIL,
              message: 'Server is degraded.',
              checks: {
                ...readyReport.checks,
                'postgres:connection': [
                  {
                    componentType: 'datastore',
                    status: READINESS_STATUSES.FAIL,
                    time: readinessTimestamp,
                  },
                ],
              },
            }),
          },
        },
      },
    },
    'components': {
      securitySchemes: {
        UserSession: {
          type: 'apiKey',
          in: 'cookie',
          name: 'nuxt-auth-session',
          description: 'Sealed user session established by GitHub sign-in.',
        },
        StepBearer: {
          type: 'http',
          scheme: 'bearer',
          description: 'Projected Kubernetes ServiceAccount token with audience platform-services.',
        },
      },
    },
  } as const
}
