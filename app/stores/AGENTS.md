# Pinia store instructions

Applies to `app/stores/**`, alongside the [application instructions](../AGENTS.md) and the [Pinia stores skill](../../.agents/skills/pinia-stores/SKILL.md). `projects.store.ts` is the reference layout.

## Layout

- Order a store as `STATE`, `GETTERS`, `INTERNAL HELPERS`, then `ACTIONS`, with a comment header for each section. Document every getter and action with JSDoc: intent, parameters, what it returns and how it fails. Do not repeat TypeScript types.
- Name reads `fetchX`, not `loadX`. Provide `reset()`, which discards all cached data and in-flight requests, and call it when the signed-in user changes.
- Provide `debug`, `configure({ debug })` and a private `_log`, so logging toggles per store.
- Name booleans by what they say, such as `isLoading` or `hasError`. Do not use a bare `failed`, which reads as a run status.

## Caches

- Caches are internal. Prefix the state with `_`, such as `_projectsByKey`, and put a comment above it that gives its shape, key meaning and freshness. Components read through getters.
- Use `createKeyedFetchCache` from `~/utils/cache/` for keyed reads. It owns freshness, shared in-flight requests and stale-response protection. Name any hand-written in-flight map `_inflightX`.
- Return the cache state from the setup store. Pinia only serializes returned state, so a cache that stays private is empty in the browser after server rendering.

## Reactivity

- Hold state in `ref`. Vue's [performance guide](https://vuejs.org/guide/best-practices/performance.html#reduce-reactivity-overhead-for-large-immutable-structures) describes `shallowRef` for large immutable structures. Our lists are small, so deep reactivity costs nothing noticeable and keeps state intuitive. Reach for `shallowRef` or `shallowReactive` only after measuring a problem.
