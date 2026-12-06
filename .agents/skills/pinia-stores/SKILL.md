---
name: pinia-stores
description: Create or modify a Flok Platform Services Pinia store under app/stores, including API actions, cache behavior, loading and errors, and mutations.
---

# Pinia stores

Follow the [application rules](../../../app/AGENTS.md). Use a TypeScript setup store in `app/stores/name.store.ts`. Import it explicitly at its call sites. One store owns one API domain, such as runs and their step reports.

- Use `$fetch` in actions. Capture `useRequestFetch()` during setup for authenticated reads that also run during SSR. Keep `useFetch` and `useAsyncData` at the Nuxt call site when Nuxt owns the returned data.
- Put list and detail reads behind store actions. Keep getters synchronous. Track loading and errors by resource ID or list query so a detail request leaves unrelated rows and panels usable.
- Check freshness and completeness before fetching. A run summary from `GET /api/runs` can render a row. The detail action loads `GET /api/runs/{runId}` when the selected run's steps are missing from the cache. Preserve cached detail when a list refresh returns summaries.
- Share concurrent reads for the same key with a pending-request map scoped to the store instance. Remove settled requests so failed reads can be retried. Keep refresh and invalidation explicit. Clear session-scoped cache on session changes.
- When a screen needs data from several domains, have the page or its composable call the relevant store actions and compose the results by ID. Keep stores independent and preserve the API's aggregate boundaries.
- Validate outgoing mutations with shared Zod schemas. Update or invalidate affected cache entries after a successful write. For an optimistic write, keep the original snapshot for rollback.
- Load [step transcripts](../../../docs/api/README.md#step-transcript-read) on demand in view-local state. Keep transcript bodies out of the store.

See the [expense file map and run cache example](../../ui-guidance.md) for call-site responsibilities.
