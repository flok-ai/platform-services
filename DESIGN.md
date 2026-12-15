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

Follow the system theme. Use cool off-white and navy in light mode, and navy with slate surfaces in dark mode. Reserve the teal accent for actions and the orange accent for the wordmark. Use role tints as small accents alongside readable role labels. Run issue and PR links use a subtle bordered slate fill (`slate-100` with `slate-600` text; `slate-800` with `slate-300` text in dark mode) and Octicon icons, keeping navigation quieter than status information.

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
```

## Typography

Use Space Grotesk for headings, body text, navigation, controls, and the wordmark. Use weights 400–700. Set technical values such as run IDs and JSON in Space Mono. Keep explanations, labels, and ordinary transcript prose in Space Grotesk.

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
```

## Layout

- Use a shared shell for the Flok wordmark and navigation. Use page headings to identify the current view.
- Group related fields with spacing and thin borders. At narrow widths, contain wide tables and long code lines within their own scrolling regions.

## Elevation & Depth

Keep surfaces flat. Reserve shadows for overlays.

## Voice & Content Strategy

Use sentence case for headings and actions. Prefer concrete labels such as **Sign in with GitHub** and **Expand all**.

## Do's and Don'ts

- Pair outcome colors with explicit status text. Role tints identify roles.
- Keep primary actions, focus indicators, and status labels visible in both themes.
- Check text contrast and keyboard focus in light and dark mode.
