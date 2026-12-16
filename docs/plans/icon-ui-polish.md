# Extension Icon & UI Polish Plan

## Overview
Add the owner-approved **Icon B** (`Minimal Archive + Save Arrow` in `#0F766E` / `#CCFBF1` / `#F8FAFC`) and polish the extension UI (`panel.html`, `panel.css`, `panel.js`) to match **Direction B** (`High-Contrast Crisp Tool`) defined in `DESIGN.md`, while centralizing UI copy in `extension/strings.js` per `AGENTS.md` and preserving all `worker.js` behavior and `legacy/v1.0/` / `releases/` baselines.

## Project Type
**WEB / Browser Extension (MV3 Mobile-First UI)** — Plain HTML, CSS, JavaScript, and local PNG icon assets inside `extension/` for Quetta Browser on Android (no bundler, no network calls, no `worker.js` scheduling changes).

## Success Criteria
1. `extension/icons/icon-{16,32,48,128}.png` exist, render Icon B crisply at every size, and are declared in `extension/manifest.json` (`icons` and `action.default_icon`).
2. `extension/panel.html`, `extension/panel.css`, and `extension/panel.js` implement `DESIGN.md` tokens (`#0F766E` primary, light/dark high-contrast neutrals, `44px+` tap targets, visible `:focus-visible`, `cursor: pointer`, dynamic status pill, schedule highlight card, responsive 1-col popup / 2-col options grid, collapsible `<details>` help, empty/loading/error states, zero em dashes).
3. All user-facing UI strings live in `extension/strings.js` (`AGENTS.md` § UI Text Management).
4. `npm run check` (including `extension/strings.js`), `npm test`, `py -3 scripts/build.py` (with `icons/*.png` and `strings.js` packed and `manifest.json` at ZIP root), and antislop Delivery Gate element-by-element verification pass.

## Tech Stack
- **Manifest V3:** `extension/manifest.json` (`icons`, `action.default_icon`, existing permissions unchanged)
- **UI:** Plain HTML5 (`panel.html`), CSS custom properties with `color-scheme: light dark` (`panel.css`), vanilla ES2020+ DOM (`strings.js`, `panel.js`)
- **Asset Generation:** Zero-dependency Python script (`scripts/generate_icons.py` using stdlib `zlib`/`struct` anti-aliased rasterizer, or reproducible SVG-to-PNG generator) producing deterministic `16/32/48/128` PNGs inside `extension/icons/`.

## File Structure
```text
DESIGN.md                           # Confirmed design tokens & rules (already created)
extension/
  icons/
    icon-16.png                     # New MV3 toolbar icon (16x16)
    icon-32.png                     # New MV3 hi-dpi icon (32x32)
    icon-48.png                     # New extension manager & panel icon (48x48)
    icon-128.png                    # New store/package icon (128x128)
  manifest.json                     # Register icons & action.default_icon
  strings.js                        # Centralized UI text & status labels
  panel.html                        # Updated semantic markup + collapsible guidance
  panel.css                         # Tokenized crisp tool styles (light + dark, responsive)
  panel.js                          # Updated renderer using strings.js + new layout slots
scripts/
  generate_icons.py                 # Deterministic local Icon B PNG generator
package.json                        # Include extension/strings.js in `npm run check`
docs/
  plans/icon-ui-polish.md           # This plan
```

## Task Breakdown

| ID | Task | Agent & Skills | Priority | Dependencies | INPUT → OUTPUT → VERIFY |
|---|---|---|---|---|---|
| `T1` | Confirm `DESIGN.md` and plan with owner | `project-planner` (`design-spec`, `brainstorming`) | P0 | — | User approves `DESIGN.md` + plan → green light to implement → owner confirmation |
| `T2` | Generate `Icon B` PNGs (`16/32/48/128`) and wire `manifest.json` | `frontend-specialist` (`clean-code`, `chrome-extensions`) | P0 | `T1` | `DESIGN.md` iconography spec → `scripts/generate_icons.py` + `extension/icons/icon-*.png` + `extension/manifest.json` → inspect PNG dimensions/headers & visually review `icon-128.png` / `icon-48.png` |
| `T3` | Extract centralized UI strings into `extension/strings.js` | `frontend-specialist` (`antislop-copywriting`, `clean-code`) | P0 | `T1` | Existing copy + `DESIGN.md` copy rules → `extension/strings.js` (no em dashes, consistent keys) + `package.json` `check` script → `node --check extension/strings.js` & verify zero `—` characters |
| `T4` | Rebuild `panel.html`, `panel.css`, and `panel.js` against `DESIGN.md` | `frontend-specialist` (`antislop-ui`, `antislop-human`, `antislop-layoutmobile`, `modern-web-guidance`) | P0 | `T2`, `T3` | `DESIGN.md` tokens + `strings.js` + `icons/icon-48.png` → updated `panel.html`, `panel.css`, `panel.js` (semantic landmarks, `44px+` buttons, `:focus-visible`, light/dark tokens, empty/loading/error states, dynamic status pill, collapsible `<details>`) → `npm run check` passes; inspect DOM/styles in browser (`360px` & `520px`, light & dark) |
| `T5` | Verify packaging, CI checks, and UI Delivery Gate | `qa-automation-engineer` (`verify-changes`, `antislop`) | P0 | `T4` | Updated `extension/` + `package.json` → run `npm run check`, `npm test`, `py -3 scripts/build.py`, CI format/manifest checks, and antislop Delivery Gate click-through on `panel.html` (mocked `chrome` in browser or Playwright/DevTools) → all checks pass; record click-through evidence |
| `T6` | Update docs (`README.md`, `CHANGELOG.md`, `docs/VALIDATION.md`) and commit locally | `documentation-writer` (`clean-code`) | P1 | `T5` | Verified changes → updated `[Unreleased]` in `CHANGELOG.md` and docs → `git status` clean after local commit on `feat/icon-ui-polish` merged to `main` |

## Phase X: Verification Checklist
- [x] `npm run check` passes (`extension/worker.js`, `extension/panel.js`, `extension/strings.js`)
- [x] `npm test` passes (`tests/legacy.test.cjs`, `tests/wake.test.cjs`)
- [x] `py -3 scripts/build.py` builds ZIP with `manifest.json` at root and `icons/icon-*.png` + `strings.js` included
- [x] CI check script (`manifest.json` guardrails, UTF-8/JSON, zero `—` in UI copy, `security_scan`) passes
- [x] UI Delivery Gate (`antislop` R-35): light & dark contrast verified, `360px` mobile & `540px` desktop widths, keyboard Tab/Focus, zero console errors, and element-by-element click-through evidence recorded
- [x] Rollback baselines (`legacy/v1.0/` and `releases/`) remain untouched
- [x] Version remains `1.1.1` (no unrequested release bump)
