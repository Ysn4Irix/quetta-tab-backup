# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [1.3.1] - 2026-12-26

### Added
- Updated `.github/workflows/release.yml` to build, verify, and attach both companion extension `.zip` archives and signed `.crx` packages (`Quetta_Sync_Android` and `Quetta_PC_Tab_Viewer`) alongside the main offline extension `.zip` and `.crx` using three distinct required signing secrets (`CRX_PRIVATE_KEY_PEM`, `CRX_SYNC_ANDROID_KEY_PEM`, `CRX_PC_VIEWER_KEY_PEM`).
- Added CRX3 extension ID uniqueness verification, companion manifest privacy/permission guardrails, and `tests/sync-*.test.cjs` / `scripts/build_companion.py` syntax checks to the release workflow.

### Changed
- Updated `docs/ci-cd.md` and `docs/SYNC_SETUP.md` to document the 6-artifact release flow and separate signing key setup.
- Bumped `extension/manifest.json` and `package.json` to `1.3.1` while keeping `v1.3.0` immutable; offline backup runtime code in `extension/` and companion code in `companion/` (`v0.1.0`) are unchanged.

## [1.3.0] - 2026-12-26

### Added
- Added separate E2EE GitHub-backed cloud tab sync companion pair under `companion/` (`v0.1.0`): shared `PBKDF2-SHA256` (310,000 iterations) + `AES-256-GCM` crypto, schema, and GitHub Contents API adapter (`companion/shared/`), Android sender (`companion/android-sender/`), and Helium/Chromium PC viewer (`companion/pc-viewer/`).
- Added companion packager (`scripts/build_companion.py`), five companion test suites (`tests/sync-{crypto,schema,adapter,sender,viewer}.test.cjs`), `docs/SYNC_SETUP.md`, and `docs/plans/cloud-tab-sync.md`.

### Changed
- Extended `package.json` (`check`, `test`, `build:companion`) and `.github/workflows/ci.yml` to verify companion modules and packaging.
- Compacted `DESIGN.md` to its token/component map (full original moved to `.impeccable/design-full.md`) and disabled the Impeccable design hook in `.impeccable/config.json`.
- Bumped `extension/manifest.json` and `package.json` to `1.3.0` for release parity; offline backup runtime code in `extension/`, `legacy/v1.0/`, and `releases/` is unchanged from `1.2.1`.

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
