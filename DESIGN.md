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

<!-- impeccable:design-map -->
Name: Local Tab Backup — Crisp Tool
Colors: primary #0F766E, primary-hover #115E59, on-primary #FFFFFF, accent-tint #CCFBF1, surface-light #FFFFFF, card-light #F9FAFB, card-alt-light #F3F4F6, border-light #D1D5DB, border-strong-light #6B7280, on-surface-light #111827 (+24 more in the frontmatter)
Fonts: system-ui (headline-md, section-label, body-md, body-sm, button-primary, button-secondary)
Type sizes: headline-md 17px, section-label 12px, body-md 13px, body-sm 12px, button-primary 14px, button-secondary 13px
Spacing: xs 4px, sm 8px, md 12px, lg 16px
Radius: sm 6px, md 7px, lg 8px, icon 28px, full 999px
Don't:
- Don't add decorative pills/badges for version numbers, interval labels, or static metadata.
- Don't introduce external fonts, icon CDNs, network calls, or em dash (`—`) characters.
Do:
- Do keep every control backed by real worker behavior (`Save now`, `Test wake backup`, `Refresh status`, `<details>` toggle) and preserve loading/empty/error states.
- Do wrap long file paths and error strings with `overflow-wrap: anywhere` so narrow viewports never overflow horizontally.
Components (4): Buttons, Status Badge, Guidance (`<details>`), Externalized Copy
Map: extension/strings.js
Map: AGENTS.md
Map: extension/icons/icon-16.png
Full: .impeccable/design-full.md (read a section when you need its detail)
