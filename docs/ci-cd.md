# CI/CD Workflows

Automated checks and tag-based GitHub Releases live in `.github/workflows/`.

## Workflows

### 1. Continuous Integration (`.github/workflows/ci.yml`)
Runs on `push` and `pull_request` targeting `main`, with default `permissions: contents: read`.

- **Lint, Test, and Build (`verify`):**
  - **Lint:** `npm run check` (`node --check` on `extension/worker.js` and `extension/panel.js`), `node --check` on `tests/legacy.test.cjs` and `tests/wake.test.cjs`, `python3 -m py_compile scripts/build.py`, and workflow YAML parsing via `ruby` (`YAML.safe_load`).
  - **Format, manifest, baseline, and changelog checks:** Validates `package.json`/`extension/manifest.json` version parity, MV3/`incognito: not_allowed`/no-`host_permissions` guardrails, required extension entry files, rollback baselines (`legacy/v1.0/` and `releases/`), root `CHANGELOG.md` Keep a Changelog headings (`[Unreleased]` and the manifest version), UTF-8 encoding, and absence of merge-conflict markers. (No standalone formatter is configured for plain JS/HTML/CSS.)
  - **Type check:** Not applicable (plain JavaScript MV3 extension with no TypeScript or JSDoc typechecker configured).
  - **Tests:** `npm test` (simulated Chromium API suites `tests/legacy.test.cjs` and `tests/wake.test.cjs`).
  - **Production build:** `python3 scripts/build.py`, verifies ZIP integrity and `manifest.json` at the archive root, and uploads `dist/Quetta_Local_Tab_Backup_v*.zip` as a workflow artifact.
- **Dependency Review (`dependency-review`):**
  - Runs on `pull_request` events via `actions/dependency-review-action` with `fail-on-severity: high`.
- **Vulnerability and Secret Scan (`security-scan`):**
  - Confirms `package.json` declares zero external dependencies (so no lockfile is required), runs `scan_secrets` and `scan_code_patterns` from `.agents/skills/vulnerability-scanner/scripts/security_scan.py`, and runs CodeQL analysis (`javascript-typescript`, `python`) with `security-events: write`.

### 2. Tag-Driven Release (`.github/workflows/release.yml`)
Runs only when a version tag matching `v*` is pushed (e.g., `v1.1.0` or `v1.2.0`), with `contents: write` scoped strictly to the release job.

1. Verifies the pushed tag version matches both `extension/manifest.json` and `package.json`.
2. Runs `npm run check`, `node --check` on tests, `py_compile`, `npm test`, and `python3 scripts/build.py`, confirming `manifest.json` sits at the ZIP root.
3. Extracts the required `## [<version>]` section from root `CHANGELOG.md` (fails if missing or empty).
4. Publishes a GitHub Release with `gh release create` using `secrets.GITHUB_TOKEN`, attaching the built ZIP from `dist/` (and marking pre-releases automatically when the tag contains `-`).

### Preparing a Version Tag
Before pushing a `vX.Y.Z` tag (otherwise `release.yml` fails the version check):
1. Update `"version"` in `extension/manifest.json` and `package.json` to `X.Y.Z`.
2. Move `[Unreleased]` entries under `## [X.Y.Z] - YYYY-MM-DD` in `CHANGELOG.md` (keeping `## [Unreleased]`).
3. Commit and push `main`, then create and push tag `vX.Y.Z` on that release commit.

## Security and Maintenance Conventions

- **Action Pinning:** All third-party GitHub Actions are pinned to full 40-character commit SHAs.
- **Caching:** Both workflows cache `~/.npm` and `~/.cache/pip` via `actions/cache` keyed on `package.json` and `scripts/build.py`.
- **Secrets:** No custom secrets are stored in the repository; release creation uses `secrets.GITHUB_TOKEN`.
- **GitHub Repository Settings:** `dependency-review` requires GitHub Dependency Graph and `security-scan` CodeQL requires Code Scanning enabled (enabled by default on public GitHub repositories; private repositories require GitHub Advanced Security for those two features).
