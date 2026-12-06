---
name: vue-components
description: Create or modify Flok Platform Services Vue components under app/components, including feature placement, props and events, fetching ownership, and store-backed forms.
---

# Vue components

Follow the [application rules](../../../app/AGENTS.md) and use the [expense file map](../../ui-guidance.md#expense-resource-file-map) to locate the page, component, and store responsibilities.

- Group components by feature. Use PascalCase filenames and template names, kebab-case attributes, and `<script setup lang="ts">`. Use `defineModel()` for two-way bindings, a single root for attribute inheritance, and a prop fallback for optional customization slots.
- Use shadcn-vue primitives from `app/components/ui/` and Tailwind utilities. Use a button variant before adding a custom button or scoped style.
- A page or its composable owns route params, query state, and loads keyed by selection. A self-fetching container can own an independent list or widget and call the Pinia action through the Nuxt load path. Keep a single owner for each read.
- Rows, cards, and detail panels that switch IDs render props or computed store getters. Emit events such as `select` or `close` and let the page update the URL. Keep the panel shell mounted while data loads to avoid flicker when switching records.
- A reused component's setup body runs once. For a cached read, use a computed getter that reads the current prop ID. When the component owns a lazy read, use `watch(() => props.id, load, { immediate: true })` so it handles an initial ID and later changes.
- An edit form seeds a local draft from the cached record and calls a store action on submit. Reinitialize the draft for a new ID, display validation errors from the store, and emit `saved` or `cancel` to the owner.
