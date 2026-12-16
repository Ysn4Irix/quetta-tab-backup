# Quetta Local Tab Backup

A small Manifest V3 browser extension for Quetta Browser on Android. It captures regular open tab URLs and saves timestamped TXT snapshots locally. The extension needs no root, external server, account, or network request.

**Current source:** v1.2.0 (wake/activity-aware scheduling, `worker.js` recovery/rollback fixes, archive icon, and crisp tool UI).

**Verification:** The user reported that `v1.0` worked and approved `v1.1.0` on-device test results. The `v1.1.1` `worker.js` fixes and `v1.2.0` icon/UI polish passed simulated API tests (`npm test`) and a desktop mock-harness browser check, and still require on-device verification.

## Start here

- Coding agents: read [AGENTS.md](AGENTS.md), then [docs/PROJECT_HANDOFF.md](docs/PROJECT_HANDOFF.md).
- Edit `extension/`, the exact source delivered with v1.1.
- To install, use the versioned extension ZIP inside `releases/`, not the outer project archive.
- Refer to [docs/ANDROID_TEST_PLAN.md](docs/ANDROID_TEST_PLAN.md) for device test steps.
- Refer to [docs/ci-cd.md](docs/ci-cd.md) for GitHub Actions CI/CD and tag-release workflows.

## Development

Requirements: Node.js 18+ and Python 3.9+. No packages need to be downloaded or installed.

```sh
npm run check
npm test
python3 scripts/build.py
```

On Windows, use `py -3 scripts/build.py` if `python3` is not available. The build output is in `dist/`. To also build a signed `.crx` (CRX3) locally using `openssl` and an untracked `.pem` key, run `py -3 scripts/build_crx.py --key path\to\key.pem` (never commit `.pem` files). You can also run `node tests/wake.test.cjs`, `node tests/legacy.test.cjs`, and `node tests/crx.test.cjs` without npm.

For a desktop sanity check, load `extension/` as an unpacked Chromium extension. Desktop success does not establish Android compatibility.

## Install in Quetta

1. Extract the outer project archive.
2. Open Quetta's extension settings and enable developer mode/local extension import.
3. Import `releases/Quetta_Local_Tab_Backup_v1.1.zip` (or a newly built extension ZIP).
4. Disable the old copy if Quetta installs the update as a second extension.
5. Test the manual backup and the five-minute wake test.

The requested download destination is `Quetta_Backups/` under Quetta's default downloads directory. Check the actual device path.

## Layout

```
extension/              Current extension source (v1.2.0)
legacy/v1.0/extension/   Original v1.0 source
releases/                Original installable v1.0 and v1.1 ZIPs
tests/                   Dependency-free simulated API tests
scripts/build.py         Package current source
docs/                    Project handoff, CI/CD guide, validation, device test plan
CHANGELOG.md             Keep a Changelog release notes
AGENTS.md                Instructions for a coding agent
package.json             Development commands
```

No actual user tab history, backup contents, credentials, keys or account data are included.
