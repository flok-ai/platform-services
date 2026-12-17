---
version: alpha
name: Flok Platform Services
description: Visual design system for the signed-in Flok application.
omitted:
  - section: spacing
    reason: Application spacing scale is open for review.
  - section: rounded
    reason: Corner radius scale is open for review.
  - section: motion
    reason: No application motion timings are defined.
  - section: components
    reason: Component styles are described in prose and illustrated by the linked Vue components.
---

# Flok Platform Services design

Maintain this file according to the [DESIGN.md format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md). Screen behavior and implementation guidance live in [app/AGENTS.md](./app/AGENTS.md).

## Overview

Flok Platform Services gives signed-in users a clear view of automated runs and their steps. Keep the interface calm, compact, and readable, with enough visual hierarchy to scan outcomes and inspect technical details.

## Colors

Follow the system theme. Use cool off-white with navy text in light mode and navy with slate surfaces in dark mode. Reserve teal for actions and orange for the wordmark. Use role tints alongside readable role labels. Green marks success, red marks failure and errors, and gray marks missing outcomes. Diff accents use pale red for removals and pale green for additions.

```yaml
colors:
  primary: "#006d62"
  navy: "#191d29"
  brand-orange: "#ec713f"
  light:
    surface: "oklch(98.4% 0.003 247.858)"
    on-surface: "{colors.navy}"
    surface-container: "#ffffff"
    muted: "oklch(44.6% 0.043 257.281)"
    accent: "{colors.primary}"
    on-accent: "{colors.light.surface-container}"
  dark:
    surface: "{colors.navy}"
    on-surface: "{colors.light.surface}"
    surface-container: "oklch(27.9% 0.041 260.031)"
    muted: "oklch(86.9% 0.022 252.894)"
    accent: "{colors.role.coder}"
    on-accent: "{colors.navy}"
  role:
    planner: "#bd9af5"
    coder: "#57d9c6"
    reviewer: "#ef9dcd"
  status:
    succeeded: "oklch(72.3% 0.219 149.579)"
    failed: "oklch(63.7% 0.237 25.331)"
    error: "{colors.status.failed}"
    not-reported: "oklch(87.2% 0.01 258.338)"
  diff:
    removed: "oklch(80.8% 0.114 19.571)"
    added: "oklch(87.1% 0.15 154.449)"
```

## Typography

Use Space Grotesk for headings, body text, navigation, controls, and the wordmark. Use weights 400–700. Set technical values such as run IDs and JSON in Space Mono. Keep transcript prose in Space Grotesk with a relaxed line height. Use the smaller detail style for tool-call lines and transcript durations.

```yaml
typography:
  page-heading:
    fontFamily: Space Grotesk
    fontSize: 1.875rem
    fontWeight: 600
  body:
    fontFamily: Space Grotesk
    fontWeight: 400
  wordmark:
    fontFamily: Space Grotesk
    fontWeight: 700
  technical:
    fontFamily: Space Mono
  transcript:
    fontFamily: Space Grotesk
    fontSize: 0.875rem
    lineHeight: 1.625
  detail:
    fontFamily: Space Grotesk
    fontSize: 0.75rem
```

## Layout

- Use a shared shell for the Flok wordmark and navigation. Use page headings to identify the current view.
- Group related fields with spacing and thin borders. At narrow widths, contain wide tables and long code lines within their own scrolling regions.

## Elevation & Depth

Keep surfaces flat. Use thin borders or a change in surface tone to group related content. Reserve shadows for overlays.

## Voice & Content Strategy

- Use sentence case for headings and actions. Use concrete action labels such as **Sign in with GitHub**, **Expand all**, and **Collapse all**.
- Use **Succeeded**, **Failed**, and **Error** for reported run outcomes. Use **Not reported** for a missing outcome.
- Open a transcript with **Starting workflow**, followed by the workflows version when available.
- Show absolute timestamps in UTC, for example `Dec 9, 2026, 07:19 UTC`. Use compact durations such as `5m 6s`. Show costs in USD to two decimal places. For positive costs below one cent, show `<$0.01` or `<0.01 USD` to match the currency format used in the view.

## Components

- **Issue and pull request cards.** Use a transparent surface with a thin border and a header divider. Pair the appropriate Octicon with the title, link to GitHub when a URL is available, and render the reported context in muted text. See `@app/components/runs/Detail.vue`.
- **Status dots.** Pair the colored dot with regular-weight status text. Where space calls for a dot alone, make the status available to screen readers. See `@app/components/runs/StatusDot.vue`.
- **Transcript code and file changes.** Set code in a slate surface and use GitHub light and dark syntax themes. Give file changes a bordered card with the path in its header. Mark changed lines with a 4px inset bar at the start of the line and keep the code surface visible across the row. See `@app/components/runs/ToolCall.vue` and `@app/components/ui/code-block/highlighter.ts`.

## Do's and Don'ts

- Keep primary actions, focus indicators, and status labels visible in both themes.
- Check keyboard focus and WCAG AA text contrast in both themes, including muted transcript metadata. Reserve reduced opacity for decorative marks such as icons.
- Use Octicons for GitHub and technical concepts such as the terminal, files, pencil, and workflows. Use `@lucide/vue` for generic controls.
