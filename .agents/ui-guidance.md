# Building the Platform Services UI

Use the existing session-authenticated [HTTP API](../docs/api/README.md) for UI reads. Keep Azure and database access on the server. Use UI when referring to the application layer, and name routes, components, and state for the domain they represent, such as runs, steps, and transcripts.

## Application structure

| Location | Responsibility |
| --- | --- |
| `app/layouts/` | Shared shell, navigation, and layout. Load shared context here only when the shell needs it across routes. |
| `app/pages/` | Route entry points that compose screens and own route params, query state, and selection. |
| `app/components/` | Feature-grouped UI. Pass data through props or reactive store reads and emit intent so the page can update the URL. |
| `app/composables/` | Reactive behavior and coordination owned by a page or feature, such as loading the current selection. Extract when the behavior has a concrete use. |
| `app/stores/` | Pinia setup stores for shared domain state, cache-aware API actions, and loading and error state. Use `name.store.ts` and import stores explicitly. |

Use TypeScript and `<script setup lang="ts">`. Use PascalCase component filenames and template names, kebab-case attributes, and `defineModel()` for two-way bindings. Use a single root where attributes need to inherit, and offer prop fallbacks for customization slots. Follow the [Vue application instructions](../app/AGENTS.md) for framework conventions. Use the Flok palette and typography in the root `DESIGN.md` as the visual reference for this UI.

## Fetch where selection is owned

### Expense resource file map

This example adapts Tally Split AI’s expense feature to TypeScript. Apply the same division of responsibilities to the Flok resource you’re building. The list opens detail through `?preview=<id>`. The standalone `[id].vue` page illustrates a dedicated detail route.

- [ ] Once Flok has its own list and detail components, update this file map with a Flok example.

```text
server/api/expenses/
  index.get.ts                 GET /api/expenses
  [id].get.ts                  GET /api/expenses/:id
  [id].put.ts                  PUT /api/expenses/:id
app/
  pages/expenses/
    index.vue                  /expenses
    [id].vue                   /expenses/:id (standalone detail example)
  layouts/
    default.vue                Shared navigation and page shell
  components/
    expenses/Table.vue         Expense collection
    expense/Card.vue           One expense
    expense/EditForm.vue       One expense's editable fields
  composables/
    useExpensePreview.ts       List selection and detail loading
  stores/
    expenses.store.ts          Expense API actions and shared cache
```

The plural component directory groups collection UI. The singular directory groups UI for one record. Nuxt prefixes auto-imported component names with their directory by default, so these files can be used as `<ExpensesTable>`, `<ExpenseCard>`, and `<ExpenseEditForm>`.

| File | How it gets data and what it passes on |
| --- | --- |
| `server/api/expenses/index.get.ts` | Returns the authorized list. The corresponding `[id].get.ts` returns the authorized detail. `[id].put.ts` validates and saves changes on the server. |
| `expenses.store.ts` | Wraps those HTTP calls as actions such as `fetchAllExpenses()`, `fetchExpense(id)`, and `updateExpense(id, changes)`. Exposes reactive list and detail data, plus loading and errors. |
| `pages/expenses/index.vue` | Calls the list action and passes rows to the table. Handles row selection by updating the URL through `useExpensePreview()`. If the table owns an independent list, it can call the store's list action itself. Pick one owner for each list so the page and table do not both initiate the read. |
| `pages/expenses/[id].vue` | Reads the reactive `route.params.id` and calls the detail action. Passes the resolved expense to `ExpenseCard`. If a dedicated detail container owns the read, the page passes it the ID and the container calls the same store action. |
| `useExpensePreview.ts` | Reads the reactive `route.query.preview` and calls the detail action when selection changes. The panel reads the selected record from the store. A deep link and browser back/forward take the same path as a row click. |
| `expenses/Table.vue` | Receives rows and emits `select`. A self-fetching variant owns the entire list lifecycle and calls the Pinia action through the Nuxt load path. Keep per-row rendering free of fetches in either case. |
| `expense/Card.vue` | Receives one expense through props. Renders it without fetching or writing data. |
| `expense/EditForm.vue` | Receives an expense ID, seeds a local draft from the cached expense, and calls the store's update action on submit. Shows errors and emits `saved` or `cancel` so its owner handles navigation or closing. If reused across IDs, initialize the draft for the new record when it changes. |

#### Debugging checklist

- **Trace a request.** Follow it from the page or owning component through the Pinia action to the Nitro handler.
- **Duplicate requests.** Check whether two owners call the same action and whether the store has a usable cache entry.
- **Wrong record after switching IDs.** Check the reactive route or prop dependency, the store key, and whether the component copied the record at setup time.

See [the application instructions](../app/AGENTS.md) for Nuxt loading, component reuse, and store implementation rules.

## Cache runs and steps in Pinia

- Return cached data when it is fresh and complete for the requested view. Fetch on a miss or when the entry is stale or incomplete. A run summary from `GET /api/runs` can render a row, but opening the run needs detail from `GET /api/runs/{runId}` if that detail is absent. Preserve detail when a list refresh returns only summaries.
- Key detail data, loading, and errors by resource ID. Key list results by the request parameters when the endpoint supports them. Reuse an in-flight request if another caller asks for the same data. Update the entry for the requested ID so a slower response cannot replace the current selection. Keep successful data visible during refresh and distinguish empty results, pending requests, and failures.
- Define freshness and invalidation alongside each cached read. Support explicit refresh, invalidate affected entries after successful writes where applicable, and clear session-scoped data when the session changes. Choose how active runs refresh when implementing that UI.

## Load transcripts on demand

- Fetch the transcript only when the UI requests it for the selected run and step.
- Keep the response in view-local state. Release it when the selection changes or the view closes.
- Keep transcript bodies out of Pinia and SSR hydration payloads.
- Scope pending requests and errors by run and step so a late response cannot display the wrong transcript.
- Decide whether to split large payloads once the UI's needs are clear.

## Local implementation skills

The [Vue components skill](./skills/vue-components/SKILL.md) and [Pinia stores skill](./skills/pinia-stores/SKILL.md) adapt the Tally Split AI patterns for Flok.
