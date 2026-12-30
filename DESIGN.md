---
name: Local Tab Backup — Crisp Tool
description: High-contrast utility UI and archive icon tokens for the Quetta Android MV3 extension panel.
colors:
  primary: "#0F766E"
  primary-hover: "#115E59"
  on-primary: "#FFFFFF"
  accent-tint: "#CCFBF1"
  surface-light: "#FFFFFF"
  card-light: "#F9FAFB"
  card-alt-light: "#F3F4F6"
  border-light: "#D1D5DB"
  border-strong-light: "#6B7280"
  on-surface-light: "#111827"
  muted-light: "#4B5563"
  surface-dark: "#111315"
  card-dark: "#1A1D21"
  card-alt-dark: "#141619"
  border-dark: "#2E343B"
  border-strong-dark: "#4B5563"
  on-surface-dark: "#F3F4F6"
  muted-dark: "#9CA3AF"
  status-ok-bg-light: "#D1FAE5"
  status-ok-text-light: "#065F46"
  status-ok-bg-dark: "#064E3B"
  status-ok-text-dark: "#6EE7B7"
  status-warn-bg-light: "#FEF9C3"
  status-warn-text-light: "#854D0E"
  status-warn-bg-dark: "#713F12"
  status-warn-text-dark: "#FDE047"
  status-info-bg-light: "#CCFBF1"
  status-info-text-light: "#115E59"
  status-info-bg-dark: "#134E4A"
  status-info-text-dark: "#99F6E4"
  status-err-bg-light: "#FEE2E2"
  status-err-text-light: "#991B1B"
  status-err-bg-dark: "#7F1D1D"
  status-err-text-dark: "#FCA5A5"
typography:
  headline-md:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 17px
    fontWeight: 700
    lineHeight: 1.2
    letterSpacing: -0.015em
  section-label:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 12px
    fontWeight: 600
    lineHeight: 1.35
  body-md:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.4
  body-sm:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 12px
    fontWeight: 400
    lineHeight: 1.45
  button-primary:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 14px
    fontWeight: 600
    lineHeight: 1.2
  button-secondary:
    fontFamily: system-ui, -apple-system, sans-serif
    fontSize: 13px
    fontWeight: 600
    lineHeight: 1.2
rounded:
  sm: 6px
  md: 7px
  lg: 8px
  icon: 28px
  full: 999px
spacing:
  xs: 4px
  sm: 8px
  md: 12px
  lg: 16px
components:
  button-primary:
    backgroundColor: "{colors.primary}"
    textColor: "{colors.on-primary}"
    typography: "{typography.button-primary}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  button-secondary:
    backgroundColor: "transparent"
    textColor: "{colors.on-surface-light}"
    typography: "{typography.button-secondary}"
    rounded: "{rounded.md}"
    padding: 12px
    height: 44px
  card-panel:
    backgroundColor: "{colors.card-light}"
    rounded: "{rounded.lg}"
    padding: 12px
  status-badge:
    backgroundColor: "{colors.status-ok-bg-light}"
    textColor: "{colors.status-ok-text-light}"
    typography: "{typography.section-label}"
    rounded: "{rounded.full}"
    padding: 4px
---

# Local Tab Backup: Crisp Tool

## Overview
- **Status:** Owner-selected direction (`Icon B + Direction B`) from [ui-icon-preview.html](C:/Users/lenovo/.gemini/antigravity/brain/dc7f55a9-a2dc-4a73-8e94-d713029f827c/ui-icon-preview.html).
- **Liveliness Dials:** `ENERGY 2` (crisp contrast and focused teal accent), `RHYTHM 2` (schedule highlight card, action grid, compact run cards, collapsible help), `MOTION 1` (instant, low-overhead mobile extension panel; respects `prefers-reduced-motion`).
- **Audience & Context:** Quetta Browser Android users inspecting tab backup readiness and triggering manual or wake-test snapshots in a narrow popup (`320px` to `420px`) or `options_ui` tab (`540px` max container).

## Colors
- **Primary (`#0F766E` / hover `#115E59`, text `#FFFFFF`):** Reserved exclusively for the primary `Save now` action and active focus accent (`>= 5.4:1` contrast with white text).
- **Light & Dark Neutral Surfaces:** Uses system `color-scheme: light dark` with CSS custom properties mapping light (`#FFFFFF` / `#F9FAFB` / `#111827`) and dark (`#111315` / `#1A1D21` / `#F3F4F6`) layers so both modes keep `>= 4.5:1` WCAG AA contrast.
- **Semantic Status Palette:** Dynamic status pill and inline error alert use paired background/foreground tokens (`Protected`, `Due`, `Requested`, `Action needed`). No decorative color badges.

## Typography
- System sans-serif stack (`system-ui, -apple-system, sans-serif`) for zero network requests and native Android legibility.
- Minimum readable text size is `12px` (`body-sm`, `section-label`), with `17px` bold title (`headline-md`) and `13px` semibold run states (`body-md`).

## Layout
- Single-column mobile-first stack (`min-width: 290px`, `max-width: 540px`, `16px` outer padding, `8px–12px` vertical rhythm).
- Top bar pairs the `36px` extension icon and title/subtitle with a single dynamic daily status badge.
- Primary `Save now` button spans full width above a responsive action row (`Test wake backup (5m)` and `Refresh status`, stacked on `< 420px` popup width and two-column on `>= 420px` options tab).
- Run history cards (`Last scheduled backup`, `Last manual backup`, full-span `Wake test (5 minutes)`) switch from 1 column on narrow popups to 2 columns on wider tabs.

## Elevation & Depth
- Flat crisp borders (`1px solid` neutral border tokens) define card boundaries instead of soft drop shadows or glassmorphism, preserving clean hierarchy in both light and dark modes.

## Shapes
- Sharp, consistent tool radii: `8px` for cards and `<details>` help container, `7px` for action buttons, `6px` for inline error banners, and `999px` only for the dynamic daily status pill.

## Components
- **Buttons:** `min-height: 44px` tap targets, `cursor: pointer`, distinct hover/active/disabled states (`cursor: not-allowed`), and `2px` visible `:focus-visible` outline.
- **Status Badge:** Rendered solely for live daily schedule status (`Protected`, `Due`, `Requested`, `Action needed`).
- **Guidance (`<details>`):** Collapsible `How wake backup and Quetta_Backups work` section keeps first-screen height compact while preserving essential user instructions.
- **Externalized Copy:** All user-facing strings live in `extension/strings.js` (`AGENTS.md` UI Text Management) with zero em dashes (`—`).

## Iconography
- **Extension Icon (`Icon B`):** Rounded-square (`rx=28` on `128x128` grid) `#0F766E` background, `#F8FAFC` archive lid (`24,28,80x20,rx=8`), `#CCFBF1` archive body (`28,54,72x46,rx=10`), and `#0F766E` downward backup arrow (`stroke-width=7.5`, rounded caps/joins).
- **Shipped Assets:** Rasterized local PNG files at `extension/icons/icon-16.png`, `icon-32.png`, `icon-48.png`, and `icon-128.png` wired to `manifest.json` (`icons` and `action.default_icon`) and `panel.html` header (`36x36` display from `icon-48.png`).

## Do's and Don'ts
- **Do** keep every control backed by real worker behavior (`Save now`, `Test wake backup`, `Refresh status`, `<details>` toggle) and preserve loading/empty/error states.
- **Do** wrap long file paths and error strings with `overflow-wrap: anywhere` so narrow viewports never overflow horizontally.
- **Don't** add decorative pills/badges for version numbers, interval labels, or static metadata.
- **Don't** introduce external fonts, icon CDNs, network calls, or em dash (`—`) characters.
