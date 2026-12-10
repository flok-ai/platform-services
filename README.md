# Platform Services

[![Maintainability](https://qlty.sh/gh/flok-ai/projects/platform-services/maintainability.svg)](https://qlty.sh/gh/flok-ai/projects/platform-services)
[![Code Coverage](https://qlty.sh/gh/flok-ai/projects/platform-services/coverage.svg)](https://qlty.sh/gh/flok-ai/projects/platform-services)

Nuxt 4 application for RESTful platform APIs. The initial release focuses on APIs; product UI follows later. See [architecture and decisions](./docs/architecture.md) for implemented capabilities, agreed stack choices, and open decisions.

## Development

Use Node.js 24 (see [.node-version](./.node-version)) and npm.

```bash
npm ci
npm run dev
```

The development server defaults to `http://localhost:3000`.

### Documentation site

[`docs-site/`](./docs-site/) is an [Astro Starlight](https://starlight.astro.build/) site with two generated sections: **HTTP API** from the [OpenAPI contract](./docs/api/README.md) (`docs/api/artifact.openapi.yaml`, via [starlight-openapi](https://github.com/HiDeoo/starlight-openapi)) and **Code reference** from the JSDoc in `server/utils/`, `server/db/`, `app/utils/transcript/`, and `app/utils/cache/` (via [starlight-typedoc](https://github.com/HiDeoo/starlight-typedoc)). `shared/` schemas and route handlers have no JSDoc by design: the schemas and the HTTP contract document them.

The site has its own dependencies. Install the root dependencies first: TypeDoc reads the Nuxt-generated tsconfig.

```bash
npm ci && npm ci --prefix docs-site
npm run docs:dev    # Preview at http://localhost:4000/platform-services/; regenerates on source changes
npm run docs:check  # Fail on undocumented exports or broken {@link}s in the documented scope
npm run docs:build  # docs:check, then the static site into docs-site/dist/
```

[docs-site/typedoc.json](./docs-site/typedoc.json) defines the documented scope and validation for both the site and `docs:check`. The documentation commands are not part of `verify`.

## Verification and production

```bash
npm run check:guidance  # Local documentation links and portable skill metadata
npm run generate:artifact-openapi # Generate OpenAPI after editing Zod/HTTP definitions
npm run check:artifact-contract # Alias for test:contract
npm run test:contract   # Generated OpenAPI freshness, validity and documentation examples
npm run lint            # ESLint checks; warnings fail
npm run lint:fix        # Apply available ESLint fixes
npm run test:unit       # Offline Vitest unit tests
npm run test:watch      # Vitest watch mode
npm run typecheck       # Nuxt and standalone tests/support TypeScript
npm run verify          # All checks above and Nuxt production build
npm run preview         # Preview the completed build
```

`npm run build` is available separately. [Nuxt ESLint](https://eslint.nuxt.com/packages/module) checks JavaScript, TypeScript, and Vue using the repository's style conventions. Objects with two or more properties and arrays with three or more items expand across lines, following the workflows repository's ESLint configuration while retaining this project's no-semicolon convention. `npm ci` generates its Nuxt configuration through the existing preparation hook. ESLint also requires JSDoc parameter and return tags in server utilities and database modules, excluding tests and migrations; TypeDoc checks exported documentation separately. `typecheck` runs `nuxt typecheck` plus the strict standalone [test/support project](./tsconfig.unit.json). `test:unit` and `test:contract` use [Vitest](https://vitest.dev/) with each test file isolated. Add `-- --coverage` to report V8 coverage of `server/` and `shared/` in the terminal and as `coverage/lcov.info`. No cloud credentials or database are needed; `test:db` (below) needs Docker.

[CI](./.github/workflows/ci.yml) runs on pull requests targeting `main`, pushes to `main`, and manual dispatch. It installs locked dependencies with Node.js 24 from `.node-version`, then runs lint, guidance checks, contract tests, unit tests, typechecking and one production build as separate named steps matching `npm run verify`, so failures are visible in the Actions UI. On pushes to `main`, a `publish` job then builds and pushes the container image (see [Deployment](#publish)).

CI also runs [`npm audit --json --audit-level=high`](https://docs.npmjs.com/cli/v11/commands/npm-audit/) across production and development dependencies. Audit failures are non-blocking. The workflow summary describes high and critical findings with affected packages and ranges, dependency relationships, advisory descriptions and links, and reported fixes. Lower severity findings remain in the audit step's JSON log; an unavailable audit is reported as unavailable rather than clean. Review high and critical findings for exposure and compatible upgrades; CI does not apply fixes automatically.

### Audit baseline (2026-10-25)

The locked tree reports seven high severity affected packages and no critical findings, all tracing to [GHSA-86w9-cpqp-85rv](https://github.com/advisories/GHSA-86w9-cpqp-85rv). `node-forge` through 1.4.0 can accept forged RSA PKCS#1 v1.5 signatures with low-exponent keys because it does not fully validate nested algorithm data. The dependency path is `nuxt → @nuxt/nitro-server → nitropack → listhen → node-forge`; Nuxt's Vite packages also inherit the finding. Application exploitability has not been established. The advisory lists no patched version; npm suggests moving Nuxt to 4.1.3, a downgrade outside this project's declared range. Compatibility and exposure require separate review; no dependency remediation is included here. Rerun the audit for current findings.

### Audit snapshot (2026-10-26)

After installing the merged contract's dependency baseline, npm reports nine high and four moderate affected packages, with no critical findings. In addition to the bootstrap Nuxt/node-forge chain, Azure Identity inherits an [MSAL Node authorization-code-flow finding](https://github.com/advisories/GHSA-xcx6-jx8p-x3h5). The agreed versions are retained; SDK clients are not constructed in this foundation, and application exposure has not been assessed. Review remediation before implementing live credential flows.

## Working with agents

Start with [AGENTS.md](./AGENTS.md). It routes to nested instructions for the area being changed; explicitly read those files even if your client does not load them automatically.

The [add-api-endpoint skill](./.agents/skills/add-api-endpoint/SKILL.md) provides the API workflow. Its content is ordinary Markdown with standard skill metadata, so agents can read it directly if native discovery is unavailable. Shared guidance lives in root/nested `AGENTS.md`; client-specific adapters are managed separately.

Project knowledge belongs in repository documentation. Personal memories and other repository checkouts are optional and are not required to understand or build this application.

## Artifact service

The [artifact API](./docs/api/README.md) and [artifact plan](./docs/plans/artifact-service.md) describe the service. Routes under `server/api/artifacts/` call explicit guards that apply the planner, coder and reviewer policy, then plain Drizzle/PostgreSQL query and Azure user delegation SAS functions. Artifacts belong to pod step records. Repeated uploads from the same step reuse the artifact ID and blob. Bytes go directly between callers and Azure.

Each artifact route starts with `requireAuthentication`, which verifies a presented Kubernetes ServiceAccount token for audience `platform-services` against the live pod in `agents`. `requireStepContext` then requires an eligible pod principal and finds the run from its verified Workflow owner UID. Foreman registers the Workflow through `POST /api/runs`. Planner, coder and reviewer pods get their own step records on their first authenticated call. [Authentication contract](./docs/api/implementation.md#run-creation-and-authentication)

A run permits one planner record. A planner retry that starts a pod with a new Argo node ID is rejected.

`shared/utils/zod-schemas/` is the schema source of truth. `npm run generate:artifact-openapi` generates `docs/api/artifact.openapi.yaml` from those schemas and the HTTP definitions in `scripts/openapi/artifact-http.ts`; edit those sources and regenerate the YAML. See the [schema workflow](./docs/api/implementation.md#schema-workflow).

### Step reports and cost

Planner, coder and reviewer pods can upload their own write-only `transcript` artifact and submit one [step report](./docs/api/README.md#step-report) with timing, exit code and Goose usage. The service reads the model from the live pod's `flok-ai.com/model` annotation.

Costs are estimates of model token charges in USD. The service multiplies the Goose session's standard input, output, cache-read and cache-write counts by the [Vercel AI Gateway price table](./server/config/model-prices.yaml) at report time. Tool calls and their results count as conversation tokens. Cluster, storage, database and gateway fees are outside the estimate. The stored step cost is rounded to six decimal places and added to the run total. Stored costs never change. An outdated price stays reflected in the step and run totals, so update the table when rates change. Git history records each change.

Goose v1.48.0 includes cache reads and cache writes in the total input count. Subtract both subsets to get standard input, then apply the corresponding rate to each count. Cache writes for both Codex models are billed at the standard input rate. [Goose usage fields](https://github.com/block/goose/blob/v1.48.0/crates/goose-provider-types/src/conversation/token_usage.rs#L82-L94), [Vercel AI Gateway rates](https://ai-gateway.vercel.sh/v1/models), [Vercel cache-write billing](https://vercel.com/i/prompt-caching-across-providers).

### Database

```bash
npm run db:up        # Disposable PostgreSQL 17 in Docker (compose.yaml, tmpfs data)
npm run test:db      # Repository integration tests; each file creates and drops its own database
npm run db:generate  # Generate a migration after editing server/db/schema.ts
npm run db:migrate   # Apply migrations to NUXT_DATABASE_URL
npm run db:down      # Stop and discard the database
```

`test:db` connects to `TEST_DATABASE_URL` (default `postgres://postgres:postgres@localhost:5432/postgres`, matching `compose.yaml`). Run the integration suite separately from local `verify`. GitHub Actions supplies a disposable PostgreSQL 17 service and reports combined unit and integration coverage to Qlty.

A production build (`npm run preview`, the container image) applies pending migrations to its `NUXT_DATABASE_URL` at startup, as the configured database user, so in the cluster `platform-services-mi` owns the tables. `/readyz` fails until migrations complete, and a failed migration exits the process. Migrations run from `server/db/migrations` relative to the working directory. `npm run dev` never migrates, so pointing it at a shared database with a personal role cannot take ownership of the tables; use `npm run db:migrate` locally against the disposable database. Shared-database migrations run only from the cluster; see [database access and migrations](./docs/database.md).

### Runtime configuration

| Variable | Purpose |
| --- | --- |
| `NUXT_DATABASE_URL` | PostgreSQL connection string |
| `NUXT_DATABASE_ENTRA_AUTH` | Set to `true` to use an Entra token for PostgreSQL; defaults to `false` (URL password) |
| `NUXT_ARTIFACT_STORAGE_ACCOUNT_URL` | Blob service endpoint, e.g. `https://<account>.blob.core.windows.net` |
| `NUXT_ARTIFACT_STORAGE_CONTAINER` | Container name; defaults to `artifacts` |
| `NUXT_ARTIFACT_MAX_BYTES_PLAN` | Largest upload report accepted for a `plan` artifact, in bytes. Defaults to 1,000,000. |
| `NUXT_ARTIFACT_MAX_BYTES_TRANSCRIPT` | Largest upload report accepted for a `transcript` artifact, in bytes. Defaults to 10,000,000. |
| `NUXT_LOG_LEVEL` | pino log level (`fatal`, `error`, `warn`, `info`, `debug`, `trace`, `silent`); defaults to `info`. Unknown values fall back to `info` with a warning |
| `NUXT_PUBLIC_ENVIRONMENT` | Deployment environment name, public (not a secret); empty by default; does not affect authentication |

The Blob client uses `DefaultAzureCredential`: workload identity in the cluster and, for local development, a service principal set through `AZURE_TENANT_ID`, `AZURE_CLIENT_ID` and `AZURE_CLIENT_SECRET` in `.env`. Its identity needs read/write data access to the container (for example, Storage Blob Data Contributor scoped to the container) plus Storage Blob Delegator at the storage account scope or above, because [Get User Delegation Key acts at the account level](https://learn.microsoft.com/en-us/rest/api/storageservices/create-user-delegation-sas). Missing configuration returns 503. See [Azure resource authentication](./docs/architecture.md#azure-resource-authentication) for how the SDK selects credentials locally and in AKS.

### Azure PostgreSQL with Microsoft Entra

Set `NUXT_DATABASE_ENTRA_AUTH=true` to authenticate with `DefaultAzureCredential` instead of a URL password. For the cluster identity, use:

```dotenv
NUXT_DATABASE_ENTRA_AUTH=true
NUXT_DATABASE_URL=postgresql://platform-services-mi@<server>.postgres.database.azure.com:5432/workflow
```

Entra mode reads the host, port (default 5432), database and username from this URL, ignores URL passwords and query parameters, and always requires TLS with certificate verification. Use a passwordless URL. One credential is reused; each new pool connection calls `getToken('https://ossrdbms-aad.database.windows.net/.default')` and supplies the returned token as its password. Azure Identity manages token caching; no token is stored in the URL or logged by application code. Without the opt-in, the existing URL-based Docker connection is unchanged. See [node-postgres dynamic passwords](https://node-postgres.com/features/connecting#programmatic).

The scope is defined by Azure PostgreSQL, independently of the application's hosting service: [PostgreSQL's managed-identity documentation](https://learn.microsoft.com/en-us/azure/postgresql/security/security-connect-with-managed-identity#connect-by-using-managed-identity-in-c) shows the exact `https://ossrdbms-aad.database.windows.net/.default` value. [AKS workload identity guidance](https://learn.microsoft.com/en-us/azure/aks/workload-identity-overview#azure-identity-client-libraries) documents using `DefaultAzureCredential` (which attempts `WorkloadIdentityCredential`) and requesting scopes in `<resource>/.default` format. In AKS, the projected service-account token is exchanged through Entra for a PostgreSQL access token; the scope identifies the target database service. `AZURE_DATABASE_RESOURCE` names the fixed public-cloud database resource `https://ossrdbms-aad.database.windows.net` in code; `/.default` is appended when requesting a token.

For a manual check on your development machine (with Azure CLI installed):

1. Run `az login --tenant <tenant-id>` as your Entra PostgreSQL administrator.
2. Remove `AZURE_CLIENT_SECRET` and other service-principal credentials from the process environment and local `.env` for this check, so the configured service principal does not take precedence over Azure CLI. This also affects the Blob client's credential selection.
3. Set the opt-in and a URL using your own PostgreSQL Entra admin role as the username, not `platform-services-mi`. URL-encode the username, for example `julie%40example.com`. Use the actual server hostname and `workflow` database.
4. Keep the existing storage URL/container configured (readiness checks their configuration only), start `npm run dev`, and run `curl -i http://localhost:3000/readyz`.

Expect HTTP 200 with `checks["postgres:connection"][0].status` equal to `pass`. This proves the current connection can execute `select 1`; it does not verify cluster workload identity or schema/migration permissions. The Azure check is human-run; for cluster migrations and deployment, see [Deployment](#deployment).

### Testing authenticated routes

Local tests use mock TokenReview and pod lookups. Start disposable PostgreSQL with `npm run db:up` and run `npm run test:db` to exercise registration, per-pod steps, and artifact guard behavior. `npm run test:unit` covers guard denials and the HTTP contract without cluster or database access.

Live requests come from Workflow pods in `agents` that mount their own projected tokens. Foreman passes the workflow type from the controller-assigned Workflow template label, repository, issue number and step models. Subsequent pods send their own Bearer token. The coordinated live check is tracked in [flok#41](https://github.com/flok-ai/flok/issues/41).

### Logging and readiness

The server writes JSON lines to stdout with [pino](https://getpino.io/); Kubernetes collects them. Each line has a `domain`:

| Domain | Lines |
| --- | --- |
| `http` | One access line per response (`method`, `path`, `search`, `status`, `duration`), except `/readyz`. Unhandled request errors at `error` level with `err`; expected `createError()` responses appear in the access log, with separate security events for authentication failures and artifact 403s |
| `security` | One warning per authentication rejection or artifact 403, with reason, IP, user agent, method, pathname and allowlisted IDs/actions; no credentials or SAS URLs |
| `db` | Failed idle database connections; the pool replaces them instead of the process exiting |
| `readyz` | One `error` line per failed readiness check, with `check`, the driver `code` if any, and `err` |

Request and response bodies, authorization headers and full step context are never logged. Security events include the user agent and validated run/step IDs, not credential values. SAS URLs may appear in logs, for example in error messages; that is an [accepted risk](./docs/architecture.md#decision-log). `NUXT_LOG_LEVEL=warn` suppresses access lines.

[`GET /readyz`](https://flok-ai.github.io/platform-services/http-api/operations/getreadiness/) is the public Kubernetes readiness probe. It responds with `application/health+json` and `Cache-Control: no-store`:

```json
{
  "status": "pass",
  "message": "Server is up and running.",
  "timestamp": "2026-10-30T13:58:04.299Z",
  "uptime": 1234,
  "uptime_human_readable": "20 minutes and 34 seconds",
  "checks": {
    "postgres:connection": [{ "componentType": "datastore", "status": "pass", "time": "2026-10-30T13:58:04.299Z" }],
    "azure-storage:configuration": [{ "componentType": "component", "status": "pass", "time": "2026-10-30T13:58:04.299Z" }]
  }
}
```

- `postgres:connection` runs `select 1` on the shared pool. It fails when the database is unreachable or `NUXT_DATABASE_URL` is unset.
- `azure-storage:configuration` checks that `NUXT_ARTIFACT_STORAGE_ACCOUNT_URL` is HTTPS and `NUXT_ARTIFACT_STORAGE_CONTAINER` is set. It does not call Azure, so it cannot detect missing credentials or roles.
- `postgres:migrations` (production builds only) passes once startup migrations have completed in this process; see [Database](#database).
- `200` when every check passes; otherwise `503` with `status: fail` and the failing check marked `fail`. Causes go to the log only.

The readiness probe is configured in [manifests/deployment.yaml](./manifests/deployment.yaml). There is no liveness endpoint.

## Run UI sign-in

The signed-in application opens at `/` (Home) or `/projects/all/runs`. Both pages use the same sidebar shell. Unauthenticated visitors are redirected to `/login`.

The UI uses a GitHub OAuth app owned by `flok-ai`. Register `http://localhost:4000` as its homepage and `http://localhost:4000/api/auth/github` as its callback URL. The app requests no GitHub scopes.

Before applying the Deployment manifest, provision the `platform-services-secrets` SecretProviderClass and populate its three secret values through [infrastructure#47](https://github.com/flok-ai/infrastructure/issues/47). The Deployment mounts the files read-only at `/mnt/secrets`.

| Mounted file | Private runtime setting |
| --- | --- |
| `github-oauth-client-id` | `NUXT_OAUTH_GITHUB_CLIENT_ID` |
| `github-oauth-client-secret` | `NUXT_OAUTH_GITHUB_CLIENT_SECRET` |
| `session-password` | `NUXT_APP_SECRET` ([at least 32 characters](https://nuxt.com/modules/auth-utils#quick-setup)) |

After startup migrations have run, use an authorized PostgreSQL connection to the `workflow` database to seed the account. Get the member's numeric GitHub ID with `gh api users/<login> --jq .id` and substitute that ID and login below. Re-running the insert preserves an existing account.

```sql
INSERT INTO users (github_id, username)
VALUES (123456, 'github-login')
ON CONFLICT (github_id) DO NOTHING;
```

Forward the service and open `http://localhost:4000/login` in a browser.

```bash
kubectl port-forward -n platform svc/platform-services 4000:80
```

- Sign in with the seeded account and confirm that `/projects/all/runs` opens and the row's `last_login_at` is set.
- In a separate browser profile, sign in with an unseeded account and confirm that `/login/unauthorized` opens. Opening `/projects/all/runs` in that profile should redirect to login.

The allowlist is checked at OAuth sign-in. Removing an account prevents future sign-ins. Its already-issued session remains valid until the cookie expires or is cleared. The run read endpoints require a signed-in user session. Workflow APIs require the caller's ServiceAccount token.

## Deployment

The service runs in the AKS `platform` namespace as Deployment and ClusterIP Service `platform-services`, reachable in the cluster at `http://platform-services.platform.svc.cluster.local`. Ingress, autoscaling and multiple replicas are out of scope.

| Piece | Owner |
| --- | --- |
| [Dockerfile](./Dockerfile), [manifests/](./manifests/) | This repository |
| ServiceAccount `platform-services` (workload identity for `platform-services-mi`), database role, Blob grants and Kubernetes authentication RBAC | Terraform, infrastructure repository |
| Federated credential for this repository's `production` environment | Infrastructure repository |

### Image

The image holds the Nitro output and generated migrations and runs as the base image’s `node` user. The Deployment adds the mounted Kubernetes CA to Node’s trust store. The service needs `tokenreviews: create` and `pods: get` in `agents`. [.dockerignore](./.dockerignore) is an allowlist, so `.env` files and other local credentials never reach the build context. To build and run it locally against the disposable database:

```bash
docker build -t platform-services:check .
npm run db:up
docker run --rm --network host \
  -e NUXT_DATABASE_URL=postgres://postgres:postgres@localhost:5432/postgres \
  -e NUXT_ARTIFACT_STORAGE_ACCOUNT_URL=https://<account>.blob.core.windows.net \
  platform-services:check
```

`--network host` works on Linux; on Docker Desktop, use `host.docker.internal` in the database URL with `-p 3000:3000` instead.

### Publish

On every push to `main`, the CI `publish` job runs after `verify` succeeds. It builds the image for `linux/amd64`, signs in to Azure with OIDC and pushes `<acr>.azurecr.io/platform-services` as `latest` and `sha-<commit>`. It uses the `production` environment's `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID` secrets and its `AZURE_ACR_NAME` variable, like the agent-images repository. Pull requests and manual runs only verify.

Push a version tag such as `v0.3.0` for the commit being released. The [release image workflow](./.github/workflows/publish.yml) pulls the commit’s `sha-<commit>` image and publishes it as `0.3.0`. It reuses the built image and leaves `latest` alone. Approve the tag workflow in the `production` environment after the main-branch publishing job has pushed the SHA image. The environment deployment policy must allow version tags.

### Apply

The repository is public, so the manifests use placeholders for resource names. Copy [manifests/.env.example](./manifests/.env.example) to `manifests/.env` (gitignored) and fill in the real values as plain `KEY=value` lines without quotes. The [Makefile](./Makefile) renders the manifests with `envsubst` (GNU gettext), replacing only those variables, and needs `kubectl` set to the cluster context:

| Command | Purpose |
| --- | --- |
| `make render` / `make diff` | Print the rendered manifests / compare them with the cluster |
| `make deploy` | Apply the Deployment and Service and wait for the rollout |
| `make restart` | Roll out a newly published `latest` image (`imagePullPolicy: Always`) |
| `make status` / `make logs` / `make readyz` | Show the pods / recent logs / readiness report from inside the pod |

Plain `make` only lists the targets. On startup, the pod migrates the database as `platform-services-mi` and becomes ready once `/readyz` passes. A failed migration exits the container, so a crash loop means checking `make logs` for the `db` line `Database migrations failed`.

### Verify in the cluster

1. Readiness: `make status` shows `1/1` ready, and `make readyz` prints the report.
2. Start a test pod in `agents`: `kubectl run -n agents curl-check --rm -it --restart=Never --image=curlimages/curl -- sh`.
3. In that shell, set `BASE=http://platform-services.platform.svc.cluster.local` and the admin token from Key Vault (`platform-services-admin-token`). Repeat the [local walkthrough](#trying-the-artifact-routes-locally) with `$BASE` in place of `localhost:3000`: `POST /api/runs` returns 201, the planner uploads a plan and the coder downloads it.

Cluster execution has not been verified yet.

## License

[flok](https://github.com/flok-ai) platform services is licensed under the [GNU Affero General Public License v3.0 only](./LICENSE) (AGPL-3.0-only). Copies, modified versions and network deployments must keep the attribution described in [NOTICE](./NOTICE).

Versions up to and including v0.1.0 were released under the MIT License.
