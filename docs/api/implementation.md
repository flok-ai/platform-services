# Artifact implementation contract

See the [API overview](./README.md) for operations, access policy, and POC assumptions.

## Request handling

Each route under `server/api/artifacts/` runs, in order:

1. `await requireAuthentication(event)` verifies the credential and sets `event.context.principal`.
2. `await requireStepContext(event)` requires an eligible pod principal, resolves the registered Workflow run and finds or creates the caller’s step. It sets `event.context.step` with role-derived bindings.
3. Validate the body and `id` route parameter with the strict [Zod schemas](../../shared/utils/zod-schemas/index.ts); 400 on failure, with `z.flattenError()` output in `data`. h3 rejects malformed JSON with 400.
4. [`requireArtifactConfiguration(event)`](../../server/utils/guards/require-artifact-configuration.ts): 503 unless the database URL and storage settings are configured.
5. [`requireArtifactAccess`](../../server/utils/guards/require-artifact-access.ts) for routes with an ID, or `requireArtifactPermission` for registration: 404 or 403 as below.
6. Call the [repository](../../server/utils/artifact/repository.utils.ts) and [SAS](../../server/utils/artifact/azure-sas.utils.ts) functions directly and return the response; download returns 409 unless the state is `uploaded`.

- Errors use Nitro's `createError()` JSON (`statusCode`, `message`, optional `data`). Errors never include artifact fields, SQL details, credentials or SAS URLs; unexpected database or Azure failures are sanitized 500s.
- Objects are closed at every level: no coercion, trimming, defaults, transforms, or unknown-field stripping. Exact constraints are in [common schemas](../../shared/utils/zod-schemas/common.schema.ts).
- Responses that carry SAS URLs set `Cache-Control: no-store`. Never redirect to SAS URLs.
- Unknown `/api` paths return JSON 404. Unsupported methods on existing paths still fall through to the Nuxt page renderer; this is a known gap, not a contract.

## Run creation and authentication

Every protected handler starts with shared authentication. Any Authorization header selects Kubernetes verification, including an empty header. Without that header, Nuxt Auth Utils verifies the sealed session. Run and transcript reads require a human principal. Workflow operations require a pod principal.

Pods present a projected ServiceAccount Bearer token with audience `platform-services`. TokenReview must authenticate it for that audience and identify a pod-bound ServiceAccount in `agents`. Platform Services fetches the pod and verifies its UID and ServiceAccount against the review. Its controlling Argo Workflow owner supplies the Workflow UID.

Only `foreman` may register a run with `POST /api/runs`. The body carries `workflowType`, `repository` (owner/repo), `issueNumber`, and `stepModels` (step names to model names), with optional `workflowsVersion` and `stepTurnCaps`. The two provenance fields accept null and may be omitted. Platform Services matches the repository name case-insensitively and stores its internal UUID. An unregistered repository returns 400 and creates no run. Successful registration returns 201 with `{ "runId": "…" }` and `Cache-Control: no-store`. Repeating registration for a registered repository returns the original ID and preserves the original metadata.

Only the `run-reporter` ServiceAccount may submit the [final run report](./README.md#run-report). Its verified Workflow UID scopes the update, and it cannot establish step context.

Planner, coder and reviewer pods need a registered run and a nonempty `workflows.argoproj.io/node-id` annotation. The first authenticated call creates a step keyed by run and node ID. The verified ServiceAccount determines the role. Only the first accepted step report stores image metadata from the verified live pod. The annotation and the observed `main` container image ID are recorded independently. A conflicting role for an existing node is rejected. The first planner owns the run’s plan. Coders and reviewers read it once a planner record exists.

Missing or invalid credentials, or the wrong principal kind, return 401. A rejected namespace, role, pod match, node ID or unregistered Workflow returns 403. Kubernetes dependency failure returns 503.

## Step context and authorization

The `requireStepContext` guard establishes `event.context.step`:

```ts
{
  runId,     // workflow instance
  stepId,    // caller's logical step
  role,  // server-established work type
  inputs,    // bound input references
  outputs,   // bound own-output references
}
// Each reference: { runId, producerStepId, name }
```

- `readStepContext` requires all bindings in the caller's run and outputs owned by its step. Step context comes from the verified pod principal and the stored run and step. The guard looks up stored run/step records and derives the fixed bindings. Fixed contexts are test-only.
- [`canAccessArtifact`](../../server/utils/artifact/policy.utils.ts) applies the role policy to one exact reference and action: planners create and update their own `plan` outputs, coders and reviewers read `plan` references among their bindings. Each agent role can write its own `transcript` and has no transcript read access. Create and update stay distinct, mirroring Azure's `c`/`w` SAS permissions. Unknown tasks get nothing.
- The `requireArtifactAccess` guard looks up an ID and sets `event.context.artifact`:

```ts
const record = await findArtifactById(useDB(), id)
if (!record || !isArtifactVisible(caller, record.reference)) → 404
if (!canAccessArtifact(caller, record.reference, action))    → 403
```

- Visible means any granted action. Responses for missing and invisible artifacts are identical, so the lookup itself does not need to be scoped.
- POST derives the reference from the caller's own step and `name`. It needs both create and update because the issued SAS can overwrite.
- An upload report needs create for a reserved artifact and update for an uploaded one. Metadata and download need read; download also needs `uploaded` state (otherwise 409, including after a `failed` report).
- Discovery lists records matching the caller's readable references, ordered by `createdAt`, then `id`. Unregistered bindings produce no records.

## Metadata and repeat writes

- `upsertArtifact` inserts one record per step/name or replaces its kind/title/description/content type (last write wins; omitted optional fields become NULL). State, size and hash are kept. Each permitted POST signs a fresh upload URL; signing failure leaves the registration for retry. URLs are never stored.
- Reserved and failed metadata omit size/hash; uploaded metadata includes them. Uploaded and failed metadata include `details` when the latest report had them. All include `createdAt`/`updatedAt` and descriptive fields, never internal references or SAS URLs.
- Upload registration returns only `id`, current `state`, and `upload`; an upload report returns only `id` and the reported `state` (`uploaded` or `failed`).
- Each accepted upload report, including identical retries, replaces the state, size/hash and `details`: `uploaded` sets size/hash, `failed` clears them, and omitted details are cleared. Last report wins; no history; no blob HEAD/download/hash verification.

## Persistence and workflow ownership

- PostgreSQL 17 with Drizzle/node-postgres. [Schema](../../server/db/schema.ts) and generated [migrations](../../server/db/migrations/) live under `server/db/`. One lazy `pg.Pool` (max 5) per Nitro process, shared with the readiness check through `useDB()`, closed on shutdown. Connecting or waiting for a free connection times out after 5 seconds. Idle connection errors are logged, not fatal.
- `artifacts`: `id`, `producer_step_id`, `name`, `content_type`, `kind`, `title`, `description`, `state`, `size_bytes`, `sha256`, `details`, `created_at`, `updated_at`. Unique `(producer_step_id, name)`; `producer_step_id → steps(id) ON DELETE RESTRICT`; a CHECK ties state to the report columns: reserved has no size/hash/details, uploaded has size/hash, failed has neither size nor hash. No attempt, revision, SAS or blob-key columns.
- Runs store a unique Workflow UID, registration metadata and immutable creation timestamp. Steps store the Argo node ID and role, reference their run, and are unique by run and node ID. A partial unique index permits at most one planner pod per run. Legacy rows retain their IDs and artifacts and have null Workflow UIDs and node IDs.
- `created_at` is fixed. `updated_at` is set explicitly to `now()` by every accepted write (repeated POST or upload report); reads and denials leave it unchanged.
- [Repository tests](../../tests/integration/artifact-repository.test.ts) run against a disposable database: constraints, run membership, stable IDs, metadata replacement, report replacement, timestamps and a fresh connection pool. [Guard tests](../../tests/integration/artifact-guards.test.ts) cover the planner-to-coder handoff and 404/403 decisions on stored artifacts.

## SAS and storage

- Private runtime config: `NUXT_DATABASE_URL`, `NUXT_ARTIFACT_STORAGE_ACCOUNT_URL` (HTTPS) and `NUXT_ARTIFACT_STORAGE_CONTAINER` (default `artifacts`). Missing configuration returns 503. The Blob client authenticates with `DefaultAzureCredential` (workload identity in a cluster, a service principal through `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET` locally) and needs container data access plus the user delegation key action at storage account scope or above (see [README](../../README.md#runtime-configuration)).
- The blob key is derived from the reference, never from the request:

```text
v1/runs/{runId}/steps/{producerStepId}/artifacts/{name}{extension}
```

- The logical name determines the extension. Plans use `.md`, transcripts use `.json`, and other names have no extension.
- [`signUpload` and `signDownload`](../../server/utils/artifact/azure-sas.utils.ts) issue HTTPS, single-blob user delegation SAS URLs (`sr=b`, `spr=https`) lasting 300 seconds, without a start time. The delegation key covers the full lifetime. Never persist SAS URLs; they may appear in logs (accepted risk, see the [decision log](../architecture.md#decision-log)).

| Operation | SAS permission | Transfer |
| --- | --- | --- |
| Upload/overwrite | `sp=w` | Single PUT with `x-ms-blob-type: BlockBlob` and the stored Content-Type. |
| Download | `sp=r` | GET the current blob. |

- SAS issuance does not revoke earlier URLs or coordinate metadata with blob contents. Disable Blob versioning if storage must retain no revisions.
- `signUpload` and `signDownload` were checked once against real Azure on 2026-11-04 (#20), using a local service principal and no routes: upload, overwrite and download worked, and Azure returned 403 `AuthorizationPermissionMismatch` for writing with a read SAS, reading with a write SAS and using another container. The authenticated routes passed a local production-build upload/report/discovery/download flow against Azure on 2026-11-10 (#41); see the [README verification record](../../README.md#trying-the-artifact-routes-locally). Cluster workload identity remains unverified. Automated signing tests run offline with a fixed test key.

References: [user delegation SAS](https://learn.microsoft.com/en-us/rest/api/storageservices/create-user-delegation-sas), [Put Blob permissions](https://learn.microsoft.com/en-us/rest/api/storageservices/put-blob#user-delegation-sas), and [Blob versioning](https://learn.microsoft.com/en-us/azure/storage/blobs/versioning-overview).

## Code boundaries

- Routes call guards, then plain functions; there is no service layer or adapter interface. Guards and routes throw `createError()` for expected 401/403/404/409/503 results. Repository and SAS functions throw ordinary errors on unexpected failures, which Nitro reports as sanitized 500s.
- Internal types live with their code: `ArtifactRecord` in the repository, `ArtifactAction` in the policy.
- Payload types in [shared types](../../shared/types/artifact.ts) use `z.infer`.

## Schema workflow

| Edit | Purpose |
| --- | --- |
| `shared/utils/zod-schemas/*.schema.ts` | Runtime validation and inferred types; OpenAPI schema source. |
| `scripts/openapi/artifact-http.ts` | Methods, paths, responses, documentation examples. |
| `server/db/schema.ts` | Persistence; run `npm run db:generate` and commit the reviewed SQL. |

Run `npm run generate:artifact-openapi` after schema/HTTP edits and commit the generated YAML. Never hand-edit OpenAPI or migrations. Contract tests check generated-file freshness, OpenAPI validity and that documentation examples satisfy their schemas.

## Reported task context

Runs reference shared `issues` and `pull_requests` rows, unique by registered repository and GitHub number. Registration upserts the issue identified by `issueNumber`; an optional `issue` object supplies `title` (at most 256 characters), nullable `tldr` (at most 500), nullable `tldrModel` (at most 100 characters), and nullable `tldrSourceHash` (64 hexadecimal characters). A supplied title replaces the previous title. Only a non-null TL;DR replaces the stored TL;DR and its model/hash together. Omitted context leaves existing descriptive fields intact.

The run report accepts the same context shape as optional nullable `pullRequest`. Non-null context requires a non-null `prUrl`. The server validates that URL against the run's registered repository, derives its number, upserts its identity even when context is omitted, and links it to the run and its issue. PR lifecycle fields remain null until future backfill. The first report wins transactionally, including descriptive updates.

Step reports accept optional nullable `summary` for every agent role. Storage keeps its first 1,500 characters. Only coders may send optional nullable `branch` (at most 255 characters). A null or omitted branch preserves the known run branch, including when a later coder fails before checkout. The first accepted step report stores the summary on the step and updates the run with any supplied assessment or non-null branch.

Only planners may send `assessment`. Its strict object contains `version: 1`, `kind` (`docs|fix|feature|refactor|other`), `estimatedMinutes` (an integer from 1 to 100,000), `specification` (`open|partial|detailed`), and string `rationale` (at most 1,000 characters). The estimate is the time an experienced engineer new to the repository would need for the task. Invalid fields, including a submitted `size`, and context fields sent by an unauthorized step role return a structured 400 before report persistence.

The service stores the accepted assessment as submitted. Run detail adds `size` using these thresholds.

| Size | Estimated minutes |
| --- | ---: |
| `trivial` | 1–14 |
| `small` | 15–59 |
| `medium` | 60–239 |
| `large` | 240–959 |
| `x_large` | 960–100,000 |

Titles, TL;DRs, rationale and summaries are untrusted text. These writes return acknowledgments only. Run reads retain `issueNumber` and `prUrl`. The issue and PR migration backfills shared identities with null descriptive fields before dropping the legacy run columns.
