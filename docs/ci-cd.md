# CI/CD Workflows

Automated checks and tag-based GitHub Releases live in `.github/workflows/`.

## Workflows

### 1. Continuous Integration (`.github/workflows/ci.yml`)
Runs on `push` and `pull_request` targeting `main`, with default `permissions: contents: read`.

- **Lint, Test, and Build (`verify`):**
  - **Lint:** `npm run check` (`node --check` on `extension/worker.js`, `extension/strings.js`, and `extension/panel.js`), `node --check` on `tests/legacy.test.cjs`, `tests/wake.test.cjs`, and `tests/crx.test.cjs`, `python3 -m py_compile` on `scripts/*.py`, and workflow YAML parsing via `ruby` (`YAML.safe_load`).
  - **Format, manifest, baseline, and changelog checks:** Validates `package.json`/`extension/manifest.json` version parity, MV3/`incognito: not_allowed`/no-`host_permissions` guardrails, required extension entry files, rollback baselines (`legacy/v1.0/` and `releases/`), zero `*.pem` keys in the repository, root `CHANGELOG.md` Keep a Changelog headings (`[Unreleased]` and the manifest version), UTF-8 encoding, and absence of merge-conflict markers. (No standalone formatter is configured for plain JS/HTML/CSS.)
  - **Type check:** Not applicable (plain JavaScript MV3 extension with no TypeScript or JSDoc typechecker configured).
  - **Tests:** `npm test` (simulated Chromium API suites `tests/legacy.test.cjs` and `tests/wake.test.cjs`, plus `tests/crx.test.cjs` testing CRX3 packaging with a temporary ephemeral key).
  - **Production build:** `python3 scripts/build.py`, verifies ZIP integrity and `manifest.json` at the archive root, and uploads `dist/Quetta_Local_Tab_Backup_v*.zip` as a workflow artifact.
- **Dependency Review (`dependency-review`):**
  - Runs on `pull_request` events via `actions/dependency-review-action` with `fail-on-severity: high`.
- **Vulnerability and Secret Scan (`security-scan`):**
  - Confirms `package.json` declares zero external dependencies (so no lockfile is required), runs `scan_secrets` and `scan_code_patterns` from `.agents/skills/vulnerability-scanner/scripts/security_scan.py`, and runs CodeQL analysis (`javascript-typescript`, `python`) with `security-events: write`.

### 2. Tag-Driven Release (`.github/workflows/release.yml`)
Runs only when a version tag matching `v*` is pushed (e.g., `v1.1.0` or `v1.2.0`), with `contents: write` scoped strictly to the release job.

1. Verifies `CRX_PRIVATE_KEY_PEM` is set in GitHub Secrets and the pushed tag version matches both `extension/manifest.json` and `package.json`.
2. Runs `npm run check`, `node --check` on tests, `py_compile`, `npm test`, `python3 scripts/build.py`, and `python3 scripts/build_crx.py` (signed with `CRX_PRIVATE_KEY_PEM`), confirming both `Quetta_Local_Tab_Backup_v<version>.zip` (`manifest.json` at root) and `Quetta_Local_Tab_Backup_v<version>.crx` (`Cr24` CRX3 header).
3. Extracts the required `## [<version>]` section from root `CHANGELOG.md` (fails if missing or empty).
4. Publishes (or updates if the tag release already exists) the GitHub Release via `gh release create` or `gh release upload --clobber` + `gh release edit` using `secrets.GITHUB_TOKEN`, attaching both the `.zip` and `.crx` artifacts from `dist/` (and marking pre-releases automatically when the tag contains `-`).

### Preparing a Version Tag
1. Generate a persistent signing key once (never commit it; `*.pem` is gitignored):
   `openssl genrsa -out quetta-tab-backup.pem 2048`
   and save its PEM contents in GitHub repository **Settings -> Secrets and variables -> Actions** as `CRX_PRIVATE_KEY_PEM`.
2. Update `"version"` in `extension/manifest.json` and `package.json` to `X.Y.Z`.
3. Move `[Unreleased]` entries under `## [X.Y.Z] - YYYY-MM-DD` in `CHANGELOG.md` (keeping `## [Unreleased]`).
4. Commit and push `main`, then create and push tag `vX.Y.Z` on that release commit.

## Security and Maintenance Conventions

- **Action Pinning:** All third-party GitHub Actions are pinned to full 40-character commit SHAs.
- **Caching:** Both workflows cache `~/.npm` and `~/.cache/pip` via `actions/cache` keyed on `package.json` and `scripts/build.py`.
- **Secrets:** No private keys or secrets are stored in the repository; release signing uses `secrets.CRX_PRIVATE_KEY_PEM` and release creation uses `secrets.GITHUB_TOKEN`.
- **GitHub Repository Settings:** `dependency-review` requires GitHub Dependency Graph and `security-scan` CodeQL requires Code Scanning enabled (enabled by default on public GitHub repositories; private repositories require GitHub Advanced Security for those two features).
