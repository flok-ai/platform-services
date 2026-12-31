# Artifact API

One current file and metadata record per producing step/name. Repeated writes from the same pod step reuse the artifact ID and blob; bytes transfer directly between callers and Azure Blob Storage.

Workflow pods authenticate using their own projected Kubernetes ServiceAccount token with audience `platform-services`. Foreman registers the Workflow before agent pods call the artifact routes. [Authentication contract](./implementation.md#run-creation-and-authentication)

## Run UI sign-in

`GET /api/auth/github` starts GitHub OAuth and handles the callback. A seeded GitHub ID receives a sealed flok session and a redirect to `/runs`. An unseeded ID goes to `/login/unauthorized`, OAuth failures return to `/login?error=github`, and a request with an authorization header receives 401. See [run UI setup and verification](../../README.md#run-ui-sign-in).

## Operations

| Request | Result |
| --- | --- |
| `POST /api/runs` | Foreman registers its Workflow using the workflow type, repository, issue number and step models. Returns 201 with the run ID and `Cache-Control: no-store`, or 400 for an unregistered repository. Repeating registration for a registered repository returns the same ID. |
| `POST /api/steps/report` | Store the authenticated agent pod’s first step report. Returns 200 with the step ID, model, USD cost estimate and failure cause. |
| `POST /api/artifacts` | Register or re-register the caller's artifact and issue an upload SAS. 201 for a new artifact; otherwise 200. |
| `PUT <upload SAS URL>` | Upload or overwrite directly in Azure. |
| `PUT /api/artifacts/{id}` | Report the upload outcome: `uploaded` with size and SHA-256, or `failed`; optional `details`. Returns 200. |
| `GET /api/artifacts` | List readable metadata. Returns 200, possibly an empty list. |
| `GET /api/artifacts/{id}` | Read metadata in any state. Returns 200. |
| `GET /api/artifacts/{id}/sas` | Issue a download SAS. Returns 200; 409 unless the latest report is a successful upload. |
| `GET <download SAS URL>` | Download directly from Azure. |

## Access policy

The `requireStepContext` guard, called explicitly by every artifact route, establishes step context; role policy and exact workflow bindings determine access. An artifact ID or claimed role grants nothing.

| Caller | Permitted operations |
| --- | --- |
| Planner | Create/overwrite its own bound `plan` or `transcript` and report uploads. No metadata or download access. |
| Coder or reviewer | Discover, inspect, and download bound plans. Create or overwrite its own `transcript` and report its uploads. |
| Other step roles | No access. |

- A different step does not inherit ownership, even with the same step role.
- No workflow role may read a transcript through the artifact API. Its producer receives 403 on a read request. Other steps receive 404.
- Missing artifact, or not visible (no granted action): 404. Visible but wrong action: 403. For example, a planner reading its own plan, or a coder reporting an upload.
- Write responses contain acknowledgments, not stored metadata. Metadata/list responses never contain SAS URLs.

## Upload lifecycle

1. Write the local file and POST its name/content type, with optional kind/title/description.
2. Upload using the returned SAS URL and headers.
3. Report the outcome to the artifact endpoint: after Azure succeeds, PUT `state: uploaded`, `sizeBytes` and `sha256`; if the upload fails, PUT `state: failed`. Either may include `details`, free text such as a short summary of the failure.
4. Consumers discover the artifact, request a download SAS, and fetch the file.

Repeated POSTs replace the descriptive metadata (last write wins; omitted optional fields are cleared) and issue a fresh SAS for the same artifact. State, size and hash are unchanged until the next upload report.

| State | Meaning | Size and hash | Download |
| --- | --- | --- | --- |
| `reserved` | Registered; no upload reported yet | No | 409 |
| `uploaded` | Latest report: upload succeeded | Yes | 200 |
| `failed` | Latest report: upload failed | No | 409 |

Each upload report replaces the state, size, hash and details (omitted details are cleared); the last report wins, with no history. A failure after an earlier successful upload therefore makes downloads 409 until the next successful report, even though Azure keeps the previous blob. The default report limits are 1,000,000 bytes for `plan` and 10,000,000 bytes for `transcript`. The limits apply to the reported size. The bytes go directly to Azure.

## Run registration

`POST /api/runs` accepts two optional fields from the authenticated foreman. `workflowsVersion` is a string matching `^[0-9A-Za-z][0-9A-Za-z._+-]{0,99}$`, such as `v0.3.1-2-g1a2b3c4`. `stepTurnCaps` maps non-empty step names to positive integers, for example `{"coder":150,"coder-fix":100}`. Both fields accept `null` and store null when omitted. Invalid values return 400.

## Run reads

Signed-in users can call `GET /api/runs` to list recorded runs newest first and `GET /api/runs/{runId}` to read a run with its steps. The list returns an empty array when there are no runs. Detail returns an empty `steps` array when a run has no steps. Steps with reported start times appear first, earliest first. Every run summary, in the list and in detail, also carries `steps`; in the list each item is only `role` and a nullable `status` (`Succeeded`, `Failed`, or null until the step reports an exit code), in the same order, so a client can show where a run is or failed. Detail replaces it with the full step records. Clients group these into display stages themselves.

Both responses include `repository` (the current GitHub `owner/repo`), `repositoryId` (Flok's repository UUID), `repositorySlug`, `projectId`, `projectSlug` and `projectName`. The slugs are the URL segments for the run's repository and its current project, so a client can link to a run without looking them up. Project membership follows the repository, so moving a repository changes the project shown for all its runs.

`GET /api/runs/{runId}` includes nullable `workflowsVersion` and `stepTurnCaps`. Each step includes nullable `agentImage` and `agentImageId` with the full observed image ID. Historical records and unavailable values return null.

Run status and duration are null until the final report. Step status is derived from the exit code and stays null until the step reports. Durations are seconds, and costs are JSON numbers in USD. A step's `startedAt` is the UTC instant it reported starting, or null until it reports. Unavailable step metrics stay null. These reads require a sealed session. Any Authorization header selects Kubernetes verification, so its errors take precedence over the session. A verified pod receives 401 on these reads. Invalid run IDs receive 400, and valid IDs for missing runs receive 404.

## Project reads

Signed-in users can call `GET /api/projects` to list every project with its current repositories. Projects are ordered by name and repositories by full name, ignoring case. A project without repositories has an empty `repositories` array, and the list is empty when no projects exist. Each project has `id`, `name`, `slug` and nullable `description`. The slug is the project's URL path segment: lowercase words joined by hyphens, unique, and never renamed, so URLs stay stable. API paths keep using `id`; each repository has `id` (Flok's repository UUID, the `repositoryId` on runs), `fullName`, `slug`, nullable `description`, `runCount` and nullable `lastRun`. `runCount` is the number of recorded runs of the repository. `lastRun` is its newest run by creation time (`id`, `status`, `durationSeconds`, `costUsd` and `createdAt`), or null when it has none; a null `status` means no outcome has been reported yet. The repository slug is the lowercase `owner-name` form of the full name (`flok-ai/infrastructure` is `flok-ai-infrastructure`, with dots and underscores also turned into hyphens), unique and never renamed. The response has `Cache-Control: no-store`. These reads require a sealed session; a verified pod receives 401. There is no machine access.

`POST /api/projects` creates a project from `name` (up to 100 characters, no surrounding whitespace or line breaks, at least one ASCII letter or digit) and an optional `description`. The server generates the `slug`: the slugified name, a hyphen and four random characters (digits 1-9 and letters except i, l and o, so no look-alikes), such as `aks-architect-3fa9`. The suffix means a slug can never equal a platform route, and callers never send one. The response is `201` with the project in the list shape and an empty `repositories` array. A duplicate name returns `409`, invalid input `400`. Any signed-in user can create projects, because there is no authorization beyond authentication yet.

`GET /api/projects/{projectId}/runs` returns the run summaries of repositories currently in that project, newest first, in the same shape as `GET /api/runs`. A project without runs returns an empty array. Invalid IDs receive 400, an unknown project receives 404, and the same session rules apply.

`GET /api/repositories/{repositoryId}/runs` returns the run summaries of one repository, newest first, in the same shape. A repository without runs returns an empty array. Invalid IDs receive 400, an unknown repository receives 404, and the same session rules apply.

## Step transcript read

Signed-in users can call `GET /api/runs/{runId}/steps/{stepId}/transcript` to read the complete Goose JSON export. The server verifies that the uploaded transcript belongs to the requested run and step, then reads it from Blob Storage using its own identity. The response is JSON with `Cache-Control: no-store`.

Invalid IDs return 400, unauthenticated requests return 401, and a mismatched step, missing upload, or missing blob returns 404. An unreadable export or upstream storage failure returns 502. Missing artifact service configuration returns 503.

The step has one transcript. Future generated output reads use `/api/runs/{runId}/steps/{stepId}/artifacts/{name}`. A plan read would use `artifacts/plan` under the producing planner step.

## Run report

`POST /api/runs/report` accepts the final Argo outcome from the exit handler’s pod-bound `run-reporter` ServiceAccount token in `agents`. The service uses the verified pod’s Workflow UID to find the registered run.

Send `status` (`Succeeded`, `Failed`, or `Error`), non-negative `durationSeconds`, and `prUrl` (null or a GitHub pull request URL for the registered repository). Duration is stored to one decimal place, with a maximum input of 999,999,999.9 seconds. Send `failures` as an array of up to 50 Argo failure entries. An empty array is valid. Each entry includes `displayName`, `templateName`, `phase`, `message`, `podName`, and `finishedAt`. Text fields allow up to 2,000 characters and `finishedAt` accepts a UTC timestamp or null.

The first report returns `200` with `{ "runId": "<uuid>" }`. Later valid reports return `409`. Invalid input or a repository mismatch returns `400`, invalid credentials return `401`, and a wrong role or unregistered Workflow returns `403`. A successful run stores a null cause. Other outcomes use the earliest reported non-null step cause by finish time, or `unclassified` when no such step exists.

## Step report

For transcript uploads, register `{"name":"transcript","contentType":"application/json"}`, PUT the file to the SAS URL with the returned headers, then report its size and SHA-256. The step report is a separate request.

`POST /api/steps/report` takes UTC `startedAt` and `finishedAt` instants in order, an integer `exitCode` from 0 to 255, and `usage`. Use `null` usage if the export failed. Otherwise send `inputTokens`, `outputTokens`, `cacheReadInputTokens` and `cacheWriteInputTokens` as non-negative integers or null where Goose omitted the count. The live pod supplies its step identity and model. The first accepted report also stores the full image reference from the `main` entry in `spec.containers` as `agentImage`. It stores the `main` entry’s `status.containerStatuses[].imageID` as `agentImageId`. Each missing value is stored as null. The report body rejects both image fields. See the [OpenAPI examples](./artifact.openapi.yaml).

The service returns 401 for invalid credentials, 403 for a caller without an agent step in a registered run, and 400 for an invalid body. After the first accepted report, another valid report for the same step returns 409 and leaves the step and run total unchanged.

Send an optional `stopSignal` when the Goose transcript identifies a stop reason. Omit it or send `null` when no signal is available. The only accepted signals are `credits_exhausted`, `auth_failed`, `turn_limit_reached`, and `context_exceeded`.

The service uses the first matching row.

| Cause | Set when | Failure of |
| --- | --- | --- |
| `null` | Exit code 0 | |
| `upstream_unavailable` | Exit code 75 (EX_TEMPFAIL, such as a temporary GitHub outage during setup or handoff) | System |
| `precondition_failed` | Exit code 78 | System |
| `timed_out` | Exit code 143 (SIGTERM from a step or workflow deadline) | Unclear (counts as agent for now) |
| `credits_exhausted` | Matching `stopSignal` | System |
| `auth_failed` | Matching `stopSignal` | System |
| `turn_limit_reached` | Matching `stopSignal` | Agent |
| `context_exceeded` | Matching `stopSignal` | Agent |
| `unclassified` | Any remaining non-zero exit code | Unknown |

The response's `costUsd` is null when model or usage is missing, or the model has no price entry. See [step reports and cost](../../README.md#step-reports-and-cost).

The [runtime configuration](../../README.md#runtime-configuration) lists both upload report limits.

## POC assumptions

- One plan per consumer; no cardinality checks. Discovery remains a collection.
- One active writer per step; consumers read after production. No artifact history, version selection, or overlapping-writer coordination.
- Planners retain their local file or regenerate it; they cannot recover previous output through this API.
- Metadata describes the last reported upload. Overwriting bytes and reporting them are separate operations; SAS URLs remain usable until expiry.

## References

- [Implementation contract](./implementation.md): validation, persistence, storage, and schema workflow.
- [OpenAPI](./artifact.openapi.yaml): generated request/response shapes.

### Optional task context in reports

Registration accepts optional `issue`, final run reports accept optional nullable `pullRequest`, and step reports accept optional nullable `summary`, planner-only `assessment`, and coder-only nullable `branch`. Payloads that omit these fields remain valid. See [reported task context](./implementation.md#reported-task-context) for field limits, role checks and persistence semantics.

### Reading task context

Run lists include nullable `issue` (number, title, TLDR) and `pullRequest` (number, title). Run detail also includes nullable branch, assessment, PR URL/TLDR/lifecycle timestamps and a nullable summary on each step. A present assessment includes `estimatedMinutes` and a derived `size`. Existing `issueNumber` and `prUrl` remain derived from the linked records. Issue and PR objects are null when no record is linked; their text fields can be null independently. Generation model/source hashes and refresh metadata are not exposed. Assessment and step summaries are detail-only.

These reads retain the existing authenticated human-user access policy: all recorded repositories are readable by admitted users; there is no per-user repository filter. No additional GitHub data is fetched during a read.

The run viewer uses issue titles in the list, context cards and flow, with branch names in the flow. The detail heading remains “Workflow Run” with its full ID underneath. Planner assessment appears below the flow. Each step’s summary appears after Tokens in its right panel’s Overview tab. The viewer renders issue and PR TL;DRs, planner rationale and step summaries as Markdown. Execution lists the run’s Workflows version, Agent image and Turn cap, in that order. Step summaries and assessment are omitted when absent. The context cards show “Issue summary not available.” or “Pull request summary not available.” when the corresponding TL;DR is missing.

Two equally sized issue and PR cards follow the summary metrics, side by side from the `md` breakpoint and stacked below it. Headers contain GitHub icons, numbers and linked titles; bodies contain the TLDRs. They have header dividers and no footer. Flow labels fit within their node width, capped at `20em`, with ellipses and shadcn tooltips exposing the full text on hover or keyboard focus.

The runs list heading matches the detail heading size. Issue pills include the GitHub issue icon, number and title within a `20em` maximum width, with the full title available in a tooltip on hover or keyboard focus.
