# App utility instructions

Applies to frontend utilities under `app/utils/`, alongside the [application instructions](../AGENTS.md).

## Structure and tests

- Give each utility one responsibility so readers can understand and test it independently. Put each new utility function in its own `*.utils.ts` file. When an existing file is difficult to follow, split it along those responsibility boundaries.
- Add a sibling `*.utils.test.ts` per function using the existing Vitest setup. Cover the caller-visible contract, including meaningful edge cases, fallbacks, and failures.
- Group related utilities by feature. Use an explicit `index.ts` barrel for the exports callers use outside that feature directory. Import sibling files directly within it.
- Reuse existing helpers and approved libraries for established behavior such as syntax highlighting. Follow the [root instructions](../../AGENTS.md) before introducing a dependency.

## Documentation

- Add an `@module` overview and JSDoc for each exported function. Explain why the function exists, what callers can pass, what they get back, and when to expect a fallback or error. Use `@param`, `@returns`, and `@throws` where applicable. Keep type information in TypeScript.
- Use the existing [TypeDoc configuration](../../docs-site/typedoc.json) and run `npm run docs:check` when changing documented exports. Run `npm run docs:build` when changing documentation scope to verify the generated Code reference.

- Include feature utility modules in TypeDoc when their functions belong in the Code reference. Follow the existing transcript utility entries as the pattern.
- Preserve lazy imports for browser code loaded on demand, including when introducing a barrel export.
