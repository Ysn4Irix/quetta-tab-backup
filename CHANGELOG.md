# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.4.0] - 2026-12-31

### Added
- Merged `chrome.windows.getAll({ populate: true })` (when supported) with `chrome.tabs.query({})` in `extension/worker.js` to capture any extra regular tabs exposed via the windows API while excluding incognito windows and tabs.
- Added a passive local tab registry (`knownTabs` in `chrome.storage.local`, capped at 2,000 entries) updated on `tabs.onCreated`, `tabs.onUpdated`, `tabs.onActivated`, `tabs.onReplaced`, `tabs.onRemoved`, startup, window focus, and panel refresh so regular tabs that Quetta Android unloads from memory remain included in backups until closed or cleared.
- Added a **Remembered regular tabs** status row and **Clear remembered** button in `extension/panel.html`, `extension/panel.css`, `extension/panel.js`, and `extension/strings.js`, plus live vs. remembered URL counts in backup headers and run diagnostics.
- Added regression tests in `tests/wake.test.cjs` covering `windows.getAll` merge, passive `knownTabs` tracking, simulated Quetta restarts with reassigned tab IDs, duplicate live URL preservation, incognito/extension-page exclusion, and `clearKnown`.

### Changed
- Continued directly from the reverted `1.2.1` offline-only baseline (after reverting the experimental `1.3.x` companion sync commits) and bumped to `1.4.0` to stay strictly above existing `v1.3.0`/`v1.3.1` tags without expanding permissions or adding any network calls.

## [1.2.1] - 2026-12-16

### Added
- Added zero-dependency CRX3 builder (`scripts/build_crx.py`), `tests/crx.test.cjs`, and GitHub Release `.crx` artifact signing via `CRX_PRIVATE_KEY_PEM` alongside the `.zip` package.

### Fixed
- Made `Publish GitHub Release` in `.github/workflows/release.yml` idempotent when re-running or updating an existing tag release (`gh release upload --clobber` + `gh release edit`).

### Changed
- Polished `README.md` with the extension icon, feature guarantees table, verification status matrix, and CRX3/ZIP packaging documentation.

## [1.2.0] - 2026-12-16

### Added
- Generated local PNG extension icons (`extension/icons/icon-{16,32,48,128}.png`) via `scripts/generate_icons.py` and wired them into `extension/manifest.json` (`icons` and `action.default_icon`) and `extension/panel.html`.
- Added `DESIGN.md` (`Local Tab Backup — Crisp Tool`) and centralized UI copy in `extension/strings.js` (`npm run check` updated to include `extension/strings.js`).

### Changed
- Redesigned `extension/panel.html`, `extension/panel.css`, and `extension/panel.js` against `DESIGN.md` with light/dark `color-scheme` tokens, dynamic daily status badge, schedule highlight card, `44px+` tap targets, `:focus-visible` outlines, responsive popup/options grid, and collapsible `<details>` guidance.

## [1.1.1] - 2026-12-16

### Fixed
- Roll back `nextDailyAt` to `run.scheduledAt` whenever `checkDownload` detects a failed `"daily"` download (including panel `refresh` and `activity` checks, not only `downloads.onChanged`).
- Persist `file` before invoking `chrome.downloads.download` and recover interrupted `"running"` jobs via `recoverRunning` during startup and due checks (matching recent downloads when available, or marking unmatched jobs as `"error"` to avoid stuck `"running"` status or duplicate backups).

### Changed
- Added canonical Keep a Changelog `CHANGELOG.md` at the repository root and pointed `docs/CHANGELOG.md` to it.
- Tightened CI and release workflows to enforce `package.json`/`extension/manifest.json` version parity, manifest privacy/file guardrails, workflow YAML validity, and a matching `CHANGELOG.md` section on `v*` tag releases.
- Recorded user approval of `v1.1.0` on-device test results in project documentation.

## [1.1.0] - 2026-12-16

### Added
- Wake/activity-aware scheduling using `nextDailyAt` in `chrome.storage.local` and `idle` permission (`active`/`idle`/`locked` state check).
- Activity triggers (`idle.onStateChanged`, `tabs.onActivated`, `windows.onFocusChanged`, and visible panel `activity`) plus `activityStatus` diagnostics.
- Five-minute wake test stored in `run_test` without creating alarms.

### Changed
- Stopped creating repeating or one-off alarms; cleared legacy `v1.0` alarms (`local-tab-backup-daily`, `local-tab-backup-test`) and migrated `dailySchedule.nextAt`.
- Preserved manual backup behavior, UTF-8 TXT snapshot format, and local-only privacy constraints.
- Verification: simulated API tests (`tests/wake.test.cjs`) passed and user approved `v1.1.0` on-device test results.

## [1.0.0] - 2026-12-16

### Added
- Initial Manifest V3 implementation with daily repeating alarm, manual snapshot, and five-minute alarm test.
- Timestamped local TXT URL snapshots in `Quetta_Backups/`, non-overwriting filenames, and status panel UI.
- Verification: simulated API tests (`tests/legacy.test.cjs`) passed; user reported it worked on-device.
