<div align="center">
  <img src="extension/icons/icon-128.png" alt="Quetta Local Tab Backup icon" width="72" height="72">
  <h1>Quetta Local Tab Backup</h1>
  <p>No-root, local-only Manifest V3 extension that saves timestamped TXT snapshots of regular open tabs in Quetta Browser for Android.</p>
  <p><strong>Version 1.3.1</strong> · Manifest V3 · Zero dependencies · Offline-only</p>
</div>

---

## Privacy & Core Guarantees

| Guarantee | How It Works |
| :--- | :--- |
| **No cloud or network** | Zero external requests, accounts, analytics, or host permissions (`tabs`, `alarms`, `downloads`, `storage`, `idle` only). |
| **Regular tabs only** | `"incognito": "not_allowed"` and explicit filtering exclude private tabs and extension pages. |
| **Non-destructive** | Never closes, reloads, activates, or modifies your open tabs to read their URLs. |
| **Non-overwriting files** | Saves UTF-8 `.txt` snapshots in `Downloads/Quetta_Backups/` with timestamped names and `conflictAction: "uniquify"`. |
| **No background alarms** | Clears legacy `v1.0` alarms and creates none; backups run only after device wake or browser activity when due. |

## How Wake-Aware Scheduling Works

1. **24-hour eligibility timer:** Stores `nextDailyAt` locally in `chrome.storage.local` (survives worker and browser restarts).
2. **Activity signals:** Evaluates overdue daily or 5-minute wake-test backups on `chrome.idle.onStateChanged` (`active`), `tabs.onActivated`, `windows.onFocusChanged`, or opening/refreshing the extension panel.
3. **Lock/idle deferral:** Queries `chrome.idle.queryState` when supported and defers automatic backups while `"idle"` or `"locked"` (falling back to browser activity events when unsupported).
4. **Independent controls & recovery:** **Save now** (manual) and **Test wake backup (5m)** never alter `nextDailyAt`. Failed daily downloads roll back `nextDailyAt` via `downloads.onChanged` or panel refresh, and interrupted `"running"` jobs recover or transition cleanly to `"error"` on restart.

## Verification Status

| Version | Scope | Status |
| :--- | :--- | :--- |
| `v1.0.0` | Initial alarm scheduler & manual snapshot | Simulated tests passed (`tests/legacy.test.cjs`); user reported working on-device |
| `v1.1.0` | Wake/activity-only scheduler & `idle` gate | Simulated tests passed (`tests/wake.test.cjs`); user approved on-device test results |
| `v1.1.1` | Refresh failure rollback & `"running"` recovery | Simulated tests passed (`npm test`); on-device verification pending |
| `v1.2.0` | Archive PNG icons, `DESIGN.md` & UI polish | Simulated tests (`npm test`) and desktop mock-`chrome` UI check passed; on-device verification pending |
| `v1.2.1` | Signed CRX3 packaging, idempotent release workflow, README polish | Simulated + CRX3 tests (`npm test`) and ZIP build passed; on-device verification pending |
| `v1.3.0` | Separate E2EE GitHub sync companion (`companion/`, `v0.1.0`), `DESIGN.md` compaction | All 8 test suites (`npm test`) and ZIP builds passed; `extension/` runtime code unchanged from `v1.2.1`; on-device/live browser verification pending |
| `v1.3.1` | Companion `.zip` + signed `.crx` release pipeline (3 distinct keys) | All 8 test suites (`npm test`), ZIP builds, and CRX3 release workflow validation passed; `extension/` runtime code unchanged from `v1.2.1`; on-device/live browser verification pending |

See [docs/ANDROID_TEST_PLAN.md](docs/ANDROID_TEST_PLAN.md) for the on-device acceptance checklist.

## Install in Quetta Android

1. Download `Quetta_Local_Tab_Backup_v1.3.1.zip` (or the signed `.crx` asset) from GitHub Releases, or build the ZIP locally into `dist/`.
2. Open Quetta's extension settings and enable developer mode / local extension import.
3. Import `Quetta_Local_Tab_Backup_v1.3.1.zip` (or the `.crx` archive if supported by your Quetta build). Do not import the outer repository archive.
4. Disable any older copy if Quetta installs the update as a second extension.
5. Run **Save now** and **Test wake backup (5m)**, confirm files appear in `Downloads/Quetta_Backups/`, and compare readable URL counts with Quetta's native tab overview.

Original `v1.0` and `v1.1` ZIP baselines remain untouched in [releases/](releases/).

## Development & Packaging

Requirements: **Node.js 18+**, **Python 3.9+**, and **OpenSSL** (for CRX3 signing/tests; on Windows, Git for Windows' `openssl.exe` is auto-detected). Zero npm or pip packages are required.

```powershell
# Windows PowerShell: syntax lint, simulated + CRX3 tests, and extension ZIP build
npm run check
npm test
py -3 scripts/build.py
```

On macOS/Linux, use `python3` instead of `py -3` (`npm run build` runs `python3 scripts/build.py`).

- **Build a signed CRX3 locally** (uses an untracked `.pem` key; `*.pem` is gitignored):
  ```powershell
  py -3 scripts/build_crx.py --key path\to\key.pem
  ```
- **Regenerate PNG icons (`16`, `32`, `48`, `128`):**
  ```powershell
  py -3 scripts/generate_icons.py
  ```
- **Run individual test suites directly:** `node tests/legacy.test.cjs`, `node tests/wake.test.cjs`, and `node tests/crx.test.cjs`.
- **Desktop sanity check:** Load [extension/](extension/) as an unpacked Chromium extension. Desktop behavior does not establish Android compatibility.

## Documentation

- [AGENTS.md](AGENTS.md): Project constraints, engineering standards, and agent contract.
- [CHANGELOG.md](CHANGELOG.md): Keep a Changelog release history.
- [DESIGN.md](DESIGN.md): Visual tokens and iconography specification.
- [docs/PROJECT_HANDOFF.md](docs/PROJECT_HANDOFF.md): Architecture, scheduling rules, storage schema, and known limitations.
- [docs/ANDROID_TEST_PLAN.md](docs/ANDROID_TEST_PLAN.md): On-device acceptance checklist.
- [docs/VALIDATION.md](docs/VALIDATION.md): Detailed check and test coverage summary.
- [docs/ci-cd.md](docs/ci-cd.md): GitHub Actions CI, CodeQL/dependency review, CRX3 signing secret, and tag-release flow.

## Repository Layout

```text
extension/               Current extension source (v1.3.1: manifest, worker, panel, strings, icons)
legacy/v1.0/extension/   Original v1.0 rollback source
releases/                Original installable v1.0 and v1.1 ZIP baselines
tests/                   Dependency-free simulated API and CRX3 packaging tests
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
