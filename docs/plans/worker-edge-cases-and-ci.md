# Fix Worker Edge Cases and Tighten CI/Changelog Plan

## Goal
1. Fix the two documented `extension/worker.js` reliability edge cases while preserving all `v1.1.0` privacy, scheduling, and Quetta compatibility requirements (version remains `1.1.0` until a release is requested).
2. Tighten CI checks and establish canonical Keep a Changelog `CHANGELOG.md` structure.
3. Record that `v1.1.0` on-device test results were approved by the user in documentation.

## Changes
1. `extension/worker.js`:
   - Centralize daily download failure rollback inside `checkDownload` (`kind === "daily"`, `state === "error"`, `Number.isFinite(run.scheduledAt)`, `due === run.startedAt + DAY_MS`) so late failures caught via `"refresh"`, `"activity"`, `processDue`, or `downloads.onChanged` consistently restore `nextDailyAt` to `run.scheduledAt`.
   - Persist `file` and `stamp` in `run` before calling `chrome.downloads.download(...)` so an interrupted `"running"` job has durable identity.
   - Add `recoverRunning(kind, run)` used during `initSchedule()` and `processDue()` to match an interrupted `"running"` job against recent `chrome.downloads.search` results (guarded cleanly for minimal API implementations) or transition it to `"error"` (`"Backup interrupted before confirmation."`) so it never stays stuck in `"running"` or silently duplicates an already-initiated download.
2. `tests/wake.test.cjs`:
   - Add simulated tests for: (a) late daily download failure detected via panel `"refresh"`/`"activity"` rolling back `nextDailyAt` and retrying after cooldown; (b) worker interruption in `"running"` state recovering a matching download without creating a duplicate, and transitioning unmatched `"running"` runs to `"error"`.
3. `CHANGELOG.md`, `docs/CHANGELOG.md`, `README.md`, `docs/PROJECT_HANDOFF.md`, `docs/VALIDATION.md`, `docs/ci-cd.md`:
   - Add root `CHANGELOG.md` in Keep a Changelog format (`[Unreleased]`, `[1.1.0]`, `[1.0.0]`), point `docs/CHANGELOG.md` to it, and record user approval of `v1.1.0` on-device results.
4. `.github/workflows/ci.yml` and `.github/workflows/release.yml`:
   - Enforce version parity (`package.json` == `extension/manifest.json`), manifest guardrails (`incognito: not_allowed`, local files exist, no host/network permissions), `CHANGELOG.md` structure, and strict root `CHANGELOG.md` release-notes extraction on tag releases.

## Verification
- `npm run check`
- `npm test`
- `py -3 scripts/build.py` (with root `manifest.json` check)
- `yaml.safe_load` on workflow YAML files and local simulation of CI checks
