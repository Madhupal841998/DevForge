---
name: "DevForge — Crisp Editorial Mint"
description: "An editorial, high-contrast learning system pairing deep emerald and persimmon with expressive Syne display type and soft bento surfaces for engineering interview prep."
---

## Overview

DevForge is an interactive engineering interview preparation platform built around four core disciplines: Daily Coding Challenges, MySQL Practice, High-Level Design (HLD), and Low-Level Design (LLD). The visual language rejects generic dark-mode developer dashboards in favor of a calm, high-clarity **Crisp Editorial Mint** studio aesthetic. Generous whitespace, soft pill controls, and tonal bento containers keep complex technical tracks approachable and scannable on mobile and desktop alike.

## Colors

The palette anchors on a deep emerald primary (`#00543B` / `#0D6E4F`) for mastery, focus, and primary actions, paired with a warm persimmon secondary (`#A73918` / `#FE7952`) for streaks, daily challenge urgency, and highlights. Surfaces step through cool mint-tinted neutrals (`#EDFDF4` to `#FFFFFF`) in light mode and deep pine neutrals (`#081611` to `#2A3832`) in dark mode.

```yaml
colors:
  light:
    primary: "#00543B"
    on-primary: "#FFFFFF"
    primary-container: "#0D6E4F"
    on-primary-container: "#99EDC6"
    secondary: "#A73918"
    on-secondary: "#FFFFFF"
    secondary-container: "#FE7952"
    on-secondary-container: "#6C1900"
    tertiary: "#79332F"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#964A45"
    on-tertiary-container: "#FFD1CD"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#EDFDF4"
    on-background: "#111E19"
    surface: "#EDFDF4"
    surface-dim: "#CEDED5"
    surface-bright: "#EDFDF4"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#E7F7EE"
    surface-container: "#E1F2E9"
    surface-container-high: "#DCECE3"
    surface-container-highest: "#D6E6DD"
    on-surface: "#111E19"
    surface-variant: "#DAE5DD"
    on-surface-variant: "#3F4943"
    outline: "#6F7A73"
    outline-variant: "#BEC9C1"
    inverse-surface: "#25332E"
    inverse-on-surface: "#E4F5EC"
    inverse-primary: "#83D7B1"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#83D7B1"
    on-primary: "#003826"
    primary-container: "#0D6E4F"
    on-primary-container: "#99EDC6"
    secondary: "#FFB5A0"
    on-secondary: "#601500"
    secondary-container: "#8A2403"
    on-secondary-container: "#FFA085"
    tertiary: "#FFB3AD"
    on-tertiary: "#591B19"
    tertiary-container: "#964A45"
    on-tertiary-container: "#FFD1CD"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#081611"
    on-background: "#D6E6DD"
    surface: "#081611"
    surface-dim: "#081611"
    surface-bright: "#2E3C36"
    surface-container-lowest: "#04110C"
    surface-container-low: "#111E19"
    surface-container: "#15221D"
    surface-container-high: "#1F2D27"
    surface-container-highest: "#2A3832"
    on-surface: "#D6E6DD"
    surface-variant: "#3F4943"
    on-surface-variant: "#BEC9C1"
    outline: "#88938C"
    outline-variant: "#3F4943"
    inverse-surface: "#D6E6DD"
    inverse-on-surface: "#25332E"
    inverse-primary: "#076C4D"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

**Syne** drives display and section headlines with distinctive geometric character. **Lato** handles all UI titles, body copy, and interactive labels with high legibility at small mobile sizes. **Source Code Pro** renders numeric metrics, streaks, difficulty codes, and SQL/algorithm snippets with `tabular-nums`.

```yaml
typography:
  display-lg:
    fontFamily: "Syne"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 46px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Syne"
    fontSize: 28px
    fontWeight: 700
    lineHeight: 34px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Syne"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg-mobile:
    fontFamily: "Syne"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: -0.2px
  headline-md:
    fontFamily: "Syne"
    fontSize: 22px
    fontWeight: 700
    lineHeight: 28px
    letterSpacing: -0.15px
  title-lg:
    fontFamily: "Lato"
    fontSize: 18px
    fontWeight: 700
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 15px
    fontWeight: 400
    lineHeight: 22px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Lato"
    fontSize: 13px
    fontWeight: 400
    lineHeight: 18px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 18px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 13px
    fontWeight: 600
    lineHeight: 18px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.2px
```

## Layout & Spacing

Mobile (`390px`) uses a fluid single-column and 2-column bento grid with `20px` horizontal page margins and generous `24px` section rhythm (`Airy Showcase`). Tablet (`768px`) expands to 2–3 columns, and Desktop (`1280px`) centers inside a `1200px` max-width container. Spacing follows a strict `4px` / `8px` scale.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 12px
  gutter-lg: 16px
  gutter-xl: 20px
  section: 24px
  section-lg: 32px
```

## Elevation & Depth

Hierarchy relies on **tonal surface layering** (`surface` → `surface-container-low` → `surface-container-lowest`) paired with soft, diffused ambient shadows on elevated cards and the floating bottom pill navigation. Avoid heavy structural borders; use clean tonal contrast and generous negative space to separate bento modules.

## Shapes

Cards use `16px` (`md`) rounded corners for a friendly, tactile bento feel without heavy borders. Interactive pills, difficulty badges, and primary action buttons use `9999px` (`full`) pill geometry.

```yaml
rounded:
  sm: 8px
  DEFAULT: 12px
  md: 16px
  lg: 20px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Motion is crisp and purposeful. Interactive pill taps and bookmark toggles respond in `120ms`, while expandable path panels or quiz drawers settle in `240ms` with a smooth decelerating curve. Honor `prefers-reduced-motion` and animate only `transform`, `opacity`, and color.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 240ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 160ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tone**: Technical, analytical, and encouraging—never hype-driven or generic. Speak like a senior staff engineer mentoring a peer.
- **Capitalisation**: Sentence case for headings, buttons, and labels; `tabular-nums` for streaks, readiness percentages, and XP counts.
- **Button labels**: Verb-first and outcome-specific (`Start Daily Drill`, `Resume SQL Lab`, `Take HLD Quiz`).
- **Terminology**: Use consistent module names across all views: `Coding`, `MySQL`, `HLD`, `LLD`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Tabs** → `@components/tabs.html` — `tabs-horizontal`, `tabs-with-icon`
