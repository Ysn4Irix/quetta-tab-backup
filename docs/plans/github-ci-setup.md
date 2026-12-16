# GitHub CI/CD Setup Plan

## Goal
Configure automated verification, security scanning, and tag-driven releases on GitHub Actions per `AGENTS.md`, without altering extension runtime behavior.

## Scope
1. `.github/workflows/ci.yml` (`push` and `pull_request` to `main`):
   - `verify` job: syntax lint (`npm run check`, `node --check` on tests, `py_compile` on `scripts/build.py`), JSON/UTF-8 formatting checks, explicit typecheck status (`N/A` for plain JS), simulated test suites (`npm test`), production ZIP build (`python3 scripts/build.py`) with root `manifest.json` verification, and build artifact upload.
   - `dependency-review` job (`pull_request` only): `actions/dependency-review-action` failing on `high` severity.
   - `security-scan` job: zero-dependency manifest verification, secret & dangerous-pattern scan via `.agents/skills/vulnerability-scanner/scripts/security_scan.py`, and CodeQL (`javascript-typescript`, `python`).
2. `.github/workflows/release.yml` (`push` tags `v*`):
   - Verify tag matches `extension/manifest.json` and `package.json`, run all checks/tests/build, extract changelog notes (`CHANGELOG.md` or `docs/CHANGELOG.md`), and publish GitHub Release with the ZIP artifact via `gh release create`.
3. `docs/ci-cd.md` and `README.md`:
   - Document triggers, checks, permissions, SHA pinning, and release flow, linked from `README.md`.

## Verification
- Validate YAML syntax and workflow structure locally.
- Run `npm run check`, `npm test`, `py -3 scripts/build.py`, and the secret/pattern scan locally.
- Commit locally on `main` (do not push without explicit user authorization).
