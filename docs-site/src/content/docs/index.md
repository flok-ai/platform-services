---
title: Platform Services
description: Generated reference documentation for the Platform Services API and server code.
---

Reference documentation generated from the [platform-services repository](https://github.com/flok-ai/platform-services). Every push to `main` rebuilds this site, so it reflects the current code.

- **HTTP API**: the artifact, run and step-report APIs, generated from the OpenAPI contract in `docs/api/artifact.openapi.yaml`.
- **Code reference**: the server utilities and database modules, generated from their JSDoc.

Architecture, decisions and plans live in the repository's [docs folder](https://github.com/flok-ai/platform-services/tree/main/docs).

## Step reports and transcript limits

Planner, coder and reviewer pods can upload their own write-only `transcript` and report step timing, exit code and Goose token usage once through `POST /api/steps/report`. The **Steps** section of the HTTP API lists the request, response and conflict status.

| Runtime variable | Largest accepted upload report |
| --- | ---: |
| `NUXT_ARTIFACT_MAX_BYTES_PLAN` | 1,000,000 bytes for a `plan` by default |
| `NUXT_ARTIFACT_MAX_BYTES_TRANSCRIPT` | 10,000,000 bytes for a `transcript` by default |

## Model cost estimates

The [price table](https://github.com/flok-ai/platform-services/blob/main/server/config/model-prices.yaml) has one entry per Vercel AI Gateway model ID. Each entry contains the check date, source URL and four USD rates per million tokens for input, output, cache reads and cache writes. Startup validates the whole file.

A step's estimate uses its Goose token counts and the prices available when it reports. Tool calls and results are part of the conversation and contribute to those token counts. Cluster, storage, database and gateway fees are outside the estimate. The stored cost never changes, so a stale price stays reflected in the step and run totals. Update the price table and its checked date together. Git history shows when each rate changed.
