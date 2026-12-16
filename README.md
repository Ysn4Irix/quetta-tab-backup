# Quetta Local Tab Backup

A local-only Manifest V3 browser extension for Quetta Browser on Android. It saves timestamped UTF-8 `.txt` snapshots of regular open tab URLs after device wake or browser activity on a 24-hour minimum interval, with no root access, external server, account, or network requests.

**Current source:** `v1.2.0` (wake/activity-aware scheduling, `worker.js` recovery and failure rollback fixes, archive icon assets, and light/dark tool UI).

**Verification status:**
- `v1.0.0`: user reported it worked on-device.
- `v1.1.0`: user approved on-device test results.
- `v1.1.1` and `v1.2.0`: passed simulated API/packaging tests (`npm test`) and a desktop mock-`chrome` browser UI check; on-device verification on Quetta Android is pending (see [docs/ANDROID_TEST_PLAN.md](docs/ANDROID_TEST_PLAN.md)).

## Features

- **Wake/activity-aware 24h backups:** Persists `nextDailyAt` locally and triggers overdue daily snapshots on `chrome.idle.onStateChanged` (`active`), `tabs.onActivated`, `windows.onFocusChanged`, or opening/refreshing the extension panel (no repeating background alarms or polling).
- **Lock/idle deferral:** Queries `chrome.idle.queryState` when available and defers automatic backups while `"idle"` or `"locked"`.
- **Non-destructive & private:** Never closes, reloads, or alters tabs; excludes incognito tabs (`"incognito": "not_allowed"`) and extension pages; asks for zero host permissions.
- **Safe local files:** Writes unique timestamped files to `Downloads/Quetta_Backups/` without overwriting older backups. Manual backups and the 5-minute wake test do not alter the 24-hour daily timer.
- **Failure recovery:** Rolls back `nextDailyAt` if a daily download fails via `downloads.onChanged` or panel refresh, and recovers or fails interrupted `"running"` jobs on worker restart.

## Install in Quetta Android

1. Download `Quetta_Local_Tab_Backup_v1.2.0.zip` (or the signed `.crx` release asset) from GitHub Releases, or build the ZIP locally into `dist/`.
2. Open Quetta's extension settings and enable developer mode / local extension import.
3. Import `Quetta_Local_Tab_Backup_v1.2.0.zip` (or the `.crx` archive if supported on your build). Do not import the outer repository archive.
4. Disable any older copy if Quetta installs the update as a second extension.
5. Run **Save now** and **Test wake backup (5m)**, and verify files appear in `Downloads/Quetta_Backups/`. Compare exported URL counts against Quetta's native tab overview.

Original `v1.0` and `v1.1` rollback baselines remain in `releases/`.

## Development & Packaging

Requirements: **Node.js 18+**, **Python 3.9+**, and **OpenSSL** (for CRX3 signing/tests; on Windows, Git for Windows' `openssl.exe` is detected automatically). Zero npm or pip packages are required.

```powershell
# Syntax checks, simulated + CRX3 tests, and extension ZIP build (Windows PowerShell)
npm run check
npm test
py -3 scripts/build.py
```

On macOS/Linux, use `python3` instead of `py -3` (`npm run build` runs `python3 scripts/build.py`).

- **Build signed CRX3 locally:** Supply an untracked `.pem` private key (`*.pem` is gitignored; never commit keys):
  ```powershell
  py -3 scripts/build_crx.py --key path\to\key.pem
  ```
- **Regenerate icon PNGs (`16/32/48/128`):**
  ```powershell
  py -3 scripts/generate_icons.py
  ```
- **Run tests directly without npm:** `node tests/legacy.test.cjs`, `node tests/wake.test.cjs`, and `node tests/crx.test.cjs`.
- **Desktop sanity check:** Load `extension/` as an unpacked Chromium extension. Desktop behavior does not establish Android compatibility.

## Documentation

- [AGENTS.md](AGENTS.md): Project constraints, engineering standards, and agent instructions.
- [CHANGELOG.md](CHANGELOG.md): Keep a Changelog release history.
- [DESIGN.md](DESIGN.md): Visual tokens and iconography specification.
- [docs/PROJECT_HANDOFF.md](docs/PROJECT_HANDOFF.md): Architecture, scheduling rules, storage keys, and known limitations.
- [docs/ANDROID_TEST_PLAN.md](docs/ANDROID_TEST_PLAN.md): On-device acceptance checklist.
- [docs/VALIDATION.md](docs/VALIDATION.md): Current test and build verification summary.
- [docs/ci-cd.md](docs/ci-cd.md): GitHub Actions CI, CodeQL/dependency review, and tag-release workflow.

## Layout

```text
extension/               Current extension source (v1.2.0: manifest, worker, panel, strings, icons)
legacy/v1.0/extension/   Original v1.0 rollback source
releases/                Original installable v1.0 and v1.1 ZIP baselines
tests/                   Dependency-free simulated API and CRX3 tests
scripts/                 ZIP packager (build.py), CRX3 signer (build_crx.py), icon generator
.github/workflows/       GitHub Actions CI and tag-driven release workflows
docs/                    Handoff, CI/CD guide, validation, Android test plan, task plans
DESIGN.md                Design tokens and icon specification
CHANGELOG.md             Keep a Changelog release notes
AGENTS.md                Agent contract and project profile
package.json             Lint, test, and build scripts
dist/                    Generated ZIP/CRX3 build output (gitignored)
```

No user tab history, backup contents, credentials, signing keys, or account data are included in this repository.
