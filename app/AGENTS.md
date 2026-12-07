# Vue application instructions

Applies to `app/**`, in addition to the root instructions. See the [UI implementation guide](../.agents/ui-guidance.md) for the expense file map and the run and transcript data flows.

Read the [Vue components skill](../.agents/skills/vue-components/SKILL.md) when working in `app/components/` and the [Pinia stores skill](../.agents/skills/pinia-stores/SKILL.md) when working in `app/stores/`.

## Components

- Use Composition API, PascalCase template component names, and kebab-case attributes. Preserve Nuxt's special filenames and routing conventions.
- Group components by feature. Use `defineModel()` for two-way binding.
- Use a single template root for attribute inheritance. Offer a prop fallback for customization slots where applicable.
- Use shadcn-vue primitives from `app/components/ui/` and Tailwind utilities. Use a button variant before adding a custom button or scoped style.
- Add registry components through the root `components.json` configuration. Keep Flok theme tokens in `app/assets/css/tailwind.css` and page-specific behavior in the owning page or feature.
- Pages own route params and query state. A page composable can handle the router on its behalf. Children emit intent such as `select`, `saved`, or `close`.

## Fetch ownership and Nuxt lifecycle

- Pick one owner per read. A page or its composable loads data keyed by the route or selection. A self-fetching container can own an independent list or widget and call the Pinia action itself. Repeated rows, cards, and panels that switch records render props or reactive store getters.
- Read the current ID in a computed getter, for example `computed(() => store.getExpenseById(props.expenseId))`. For a lazy read triggered by an ID, watch the getter with `{ immediate: true }` so the first render and subsequent ID changes both work. Avoid fetching from a reused component's setup body with an ID that can change.
- Choose one hydration-aware entry point for the initial read. Use `useFetch` or `useAsyncData` when Nuxt owns the returned data. Include the resource identity and relevant filters in the key. Use `callOnce` to populate Pinia when the page reads the result from the store. A later selection change calls the cache-aware action for the new selection.
- Call store actions directly from user event handlers. Run browser-only work on the client and use `<ClientOnly>` for content that requires browser APIs to render.

## Pinia, forms, and API boundaries

- Pinia stores own one domain's state, API calls, validation, loading, and errors. Import stores explicitly and coordinate domains in pages/composables, not between stores.
- Use setup stores in `app/stores/name.store.ts`. Use `$fetch` inside actions and capture `useRequestFetch()` during store setup for authenticated reads that need SSR cookies. Keep Nuxt async-data refs out of Pinia state.
- Keep cache state and pending requests scoped to the store instance. Key reads, loading, and errors by resource ID or list query. Return usable cached data before requesting it again. Define when entries get refreshed or invalidated and keep rollback snapshots for optimistic writes.
- Preserve reactivity with store references, computed getters, or `storeToRefs`. Seed edit forms from the current record into a local draft. When a form is reused for another ID, initialize the draft for the new record.
- Validate outgoing changes in the store using the shared Zod schema. Components display validation errors and the server validates incoming requests. Reuse shared status values and types where available.

## UI screens

Use the [Flok design system](../DESIGN.md) for visual decisions and the [API reference](../docs/api/README.md#run-reads) for available fields and response states.

Keep the surrounding page in place while data loads. Distinguish loading, empty, and error states. Preserve existing content during a refresh when it remains relevant to the selection.

### Application shell

- Signed-in pages use the named `platform` layout and declare their breadcrumb in page metadata. Home is `/` and Runs is `/runs`.
- Keep shell components in `app/components/shell/`. Read the existing GitHub profile from `useUserSession()` in the layout.

### Sign-in

- Lead with **Platform Login** and a single GitHub sign-in action.
- Distinguish a failed sign-in from an account that lacks access so users can tell whether retrying can help.

### Runs

- Show the newest runs first. Give the reported status, start time, and repository clear places in each row. Show duration and cost where available.
- Give each row a keyboard-accessible link to its run.
- Use **Not reported** for a missing outcome. Keep unavailable metrics distinct from zero. Use USD for costs and show units for durations.

### Run and step details

- Put the run outcome and summary before the steps. Present steps in the order returned by the API, with the role and reported outcome visible together.
- Offer **View transcript** in the step context. Load it on demand and keep the selected step visible while it loads.
- Distinguish an unavailable transcript from a request that failed. Keep long technical lines contained and identifier text selectable.

## Transcript utilities

The transcript refactor split object narrowing, value formatting, tool result formatting, block conversion, and message assembly into focused functions. This keeps each behavior easy to review and test on its own. JSDoc should explain why a function exists and which Goose export behavior it handles. Use Shiki for Raw JSON highlighting so the viewer delegates syntax rules to a maintained library.

- Put one named utility function in each `*.utils.ts` file under [`utils/transcript/`](./utils/transcript/), with a sibling `*.utils.test.ts` in the existing Vitest suite. Test the behavior the viewer relies on, including supported export shapes and fallbacks.
- Export conversation utilities through [`index.ts`](./utils/transcript/index.ts) for callers outside the directory. Use direct sibling imports inside the directory. Keep Shiki on the Raw JSON sheet's lazy import path.
- Add module and function JSDoc with input expectations, return behavior, and relevant failure or fallback behavior. Keep the functions in the [TypeDoc scope](../docs-site/typedoc.json) and run `npm run docs:check` and `npm run docs:build` to verify the generated Code reference.

## Open for review

- Choose how the run list and detail share space once the first layouts can be compared.
- Decide how to present long transcripts after reviewing representative exports in the UI.

References: [Nuxt data fetching](https://nuxt.com/docs/4.x/getting-started/data-fetching), [callOnce](https://nuxt.com/docs/4.x/api/utils/call-once), and [Pinia with Nuxt](https://pinia.vuejs.org/ssr/nuxt.html).
