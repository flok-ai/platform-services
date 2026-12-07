# REST API design

Applies to routes under `server/api/` alongside the [server instructions](../AGENTS.md). Use the [add-api-endpoint skill](../../.agents/skills/add-api-endpoint/SKILL.md) when adding a route or method.

Follow the [existing API contract](../../docs/api/README.md) for route names and resource boundaries. If the task leaves a route, name, or resource pattern unspecified and the existing API gives no clear precedent, ask before implementing.

Design the URL around how callers identify the resource:

- Use a direct child path when the parent identifies the only instance.
- Use a collection when callers need a name or ID to select a member.
- Storage and persistence choices are internal details.

## Example from the run API

**Avoid**

```text
# A transcript is not an artifact
GET /api/runs/{runId}/steps/{planStepId}/artifacts/transcript
GET /api/runs/{runId}/steps/{otherStepId}/artifacts/transcript
```

**Prefer**

```text
GET /api/runs/{runId}/steps/{planStepId}/artifacts/plan
GET /api/runs/{runId}/steps/{otherStepId}/transcript
```
