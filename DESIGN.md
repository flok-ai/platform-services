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
    reason: Component tokens will follow the first Flok UI layouts.
---

# Flok Platform Services design

Maintain this file according to the [DESIGN.md format specification](https://github.com/google-labs-code/design.md/blob/main/docs/spec.md). Screen behavior and implementation guidance live in [app/AGENTS.md](./app/AGENTS.md).

## Overview

Flok Platform Services gives signed-in users a clear view of automated runs and their steps. Keep the interface calm, compact, and readable, with enough visual hierarchy to scan outcomes and inspect technical details.

## Colors

Follow the system theme. Use cool off-white and navy in light mode, and navy with slate surfaces in dark mode. Reserve the teal accent for actions and the orange accent for the wordmark. Use role tints as small accents alongside readable role labels. Run issue and PR context uses transparent bordered cards with header dividers, Octicon icons, linked titles and muted summary text. Mark outcomes with a status dot beside the status word. Mark changed lines in a diff with a 4px colored bar at the line start, not a tinted row. Show code in a slate well, and a file change in a card with its path as the header. Highlight syntax with the GitHub light and dark themes.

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
    succeeded: "#22c55e"
    failed: "#ef4444"
    not-reported: "#d1d5db"
  diff:
    removed: "#fca5a5"
    added: "#86efac"
```

## Typography

Use Space Grotesk for headings, body text, navigation, controls, and the wordmark. Use weights 400–700. Set technical values such as run IDs and JSON in Space Mono. Keep explanations, labels, and ordinary transcript prose in Space Grotesk. Set transcript prose at 0.875rem with a relaxed line height, and tool call lines, durations and other secondary detail at 0.75rem. Keep status words and other outcome labels at weight 400, because the status dot and its color already draw the eye.

```yaml
typography:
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

Keep surfaces flat. Reserve shadows for overlays. A thin inset bar that marks a changed line is decoration, not elevation.

## Voice & Content Strategy

Use sentence case for headings and actions. Prefer concrete labels such as **Sign in with GitHub** and **Expand all**. Pair them as **Expand all** and **Collapse all**, and disable the one that would do nothing. Word a status with the schema value: **Succeeded**, **Failed** or **Not reported**. Use **Not reported** for a missing outcome, never a friendlier word such as "Completed". Open a transcript with **Starting workflow**, followed by the workflows version when the run recorded one.

## Do's and Don'ts

- Pair outcome colors with explicit status text. Role tints identify roles.
- Keep primary actions, focus indicators, and status labels visible in both themes.
- Check text contrast and keyboard focus in light and dark mode.
- Do not bold a status word. Let the dot carry the emphasis.
- Keep text at WCAG AA contrast, including muted text. Fade only decorative marks such as icons.
- Use Octicons for GitHub and technical concepts such as the terminal, files, pencil and workflows, and `@lucide/vue` for generic controls. Do not add a third icon family.
