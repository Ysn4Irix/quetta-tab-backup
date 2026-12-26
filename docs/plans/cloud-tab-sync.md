# Cloud Tab Sync & Windows Browser Viewer Plan

## Overview
View and interact with regular Android Quetta tabs (read + open, search, filter, copy, bookmark export — **not** remote tab closing/control) from an extension installed in a Windows PC Chromium browser, synced via an encrypted cloud endpoint.

**Privacy & Boundary Decision:** Per `AGENTS.md`, the existing `extension/` package remains strictly offline (zero cloud, zero network, zero host permissions). Cloud sync is implemented as a **separate companion MV3 package** under `companion/` so users keep an auditable offline backup extension and explicitly opt in to cloud network permissions only on the companion extension.

## Project Type
**WEB / Browser Extension Pair (MV3)** — Two lightweight, zero-dependency companion MV3 surfaces (sharing core crypto, schema, and cloud adapter modules):
- **Android Sender (Quetta Android):** Captures regular open tab URLs + titles (read-only, never modifies tabs, excludes incognito/extension pages), encrypts the snapshot client-side, and uploads on manual trigger or wake/activity cooldown.
- **PC Viewer (Windows Chromium — Chrome/Edge/Brave/Vivaldi):** Pulls, decrypts, and displays Android tab snapshots in an extension popup/full-tab dashboard so you can browse, search, filter, diff, copy URLs, batch-open tabs, or export bookmarks.

> **Decision Gate (`T1` — LOCKED 2026-12-26):**
> - **Cloud backend:** **Option A — Private GitHub repo file** (`https://api.github.com/*`, fine-grained PAT with `Contents: Read & Write` on 1 dedicated private repo, `sha` conflict detection, `If-None-Match` / `304` ETag caching, `900 KB` encrypted payload cap).
> - **Encryption:** **Confirmed — Client-side E2EE enabled** (`PBKDF2-SHA256` 310,000 iterations + `AES-256-GCM` via Web Crypto API before upload).
> - **Sync trigger:** **Manual "Sync now" + optional activity-cooldown** on Android (no repeating background polling alarms).
> - **Windows browser target:** **Helium** (must stay strictly standard MV3 compatible across all Chromium browsers: Chrome, Edge, Brave, Vivaldi, Helium — zero proprietary APIs, zero `chrome.identity`, zero external CDNs).
> - **Repo isolation & versioning:** Separate `companion/` package starting at `0.1.0`; existing `extension/` (`v1.2.1`), `legacy/v1.0/`, and `releases/` remain untouched and strictly offline.

## Cloud Backend Comparison (Decision Reference)

| Backend Option | Hosting Needed | Host Permission | Auth Mechanism | Quetta Compatibility | Notes |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **A. Private GitHub Repo file** (Recommended default) | None | `https://api.github.com/*` | Fine-grained PAT (`Contents: Read & Write` on 1 dedicated private repo) | High — plain HTTPS `fetch()` | Built-in commit history & `sha` conflict detection; private repo is auth-gated |
| **B. GitHub Secret Gist** | None | `https://api.github.com/*` | Classic PAT (`gist` scope only) | High — plain HTTPS `fetch()` | Simplest setup; keep **client-side E2EE** enabled since secret gists are unlisted by URL |
| **C. WebDAV** (Nextcloud, Koofr, Fastmail, etc.) | Existing WebDAV | User-entered origin via `optional_host_permissions` | App password / HTTP Basic over HTTPS | Medium-high — depends on `optional_host_permissions` support in Quetta | Standard `GET`/`PUT` single JSON file with ETag conflict handling |
| **D. Custom HTTPS Endpoint** (e.g., Cloudflare Worker + KV/R2) | Small serverless deploy | Single worker origin via `optional_host_permissions` | Bearer token header | Medium-high — plain HTTPS `fetch()` | Full control over TTL/rate limits/size caps; requires deploying & maintaining a worker |
| **E. Google Drive `appDataFolder`** | None | `https://www.googleapis.com/*` | OAuth2 (`chrome.identity`) | **High risk / not recommended** | `chrome.identity` OAuth flows frequently fail or are missing on Android Chromium forks |

## Security & Privacy Architecture
1. **End-to-End Encryption (Client-Side):** Encrypt the JSON snapshot **before upload** using Chromium's built-in **Web Crypto API** (`PBKDF2-SHA256` with high iteration count + random 16-byte salt -> `AES-256-GCM` with random 12-byte IV). Only ciphertext, version, salt, IV, and KDF params leave the device; the cloud provider never sees URLs, query parameters, or titles.
2. **Untrusted Data Handling (PC Viewer):**
   - Render all titles, URLs, domains, and device labels via `textContent` (never `innerHTML`).
   - Strictly allowlist `http:` and `https:` schemes before creating clickable links or calling `chrome.tabs.create` (reject `javascript:`, `file:`, `data:`, `chrome:`, `chrome-extension:`).
3. **Credential Hygiene:** Store PAT/token and passphrase strictly in `chrome.storage.local` (never `chrome.storage.sync`, never committed, never logged, never placed in URL query strings, never included in exported files or error messages). Clearly note in UI that local extension storage is readable by the browser profile.
4. **Minimal Permissions:**
   - **Android Sender:** `tabs`, `storage`, `idle` (no `tabs` mutation, `"incognito": "not_allowed"`, single API host permission matching the chosen backend only; no `<all_urls>` or content scripts).
   - **PC Viewer (`companion/pc-viewer/`):** Uses standard MV3 APIs only (works in Helium, Chrome, Edge, Brave, Vivaldi): `storage`, `https://api.github.com/*` (`tabs.create` works without the `tabs` permission for opening user-clicked `http:`/`https:` links, and TXT/HTML bookmark exports use `Blob` + `<a download>` so `downloads` permission is unnecessary!). Popup (`popup.html`) shows latest sync status + button to open the full-tab dashboard (`viewer.html`), also reachable via `options_ui`.
5. **Unverified Quetta APIs to Check On-Device Early:**
   - `tab.title` availability alongside `tab.url` / `tab.pendingUrl` in `tabs.query({})`.
   - `fetch()` + CORS/preflight behavior from an MV3 service worker to the chosen cloud endpoint.
   - `crypto.subtle` (`PBKDF2`, `AES-GCM`) availability in Quetta's MV3 service worker.
   - `optional_host_permissions` prompt behavior on Quetta Android (if choosing WebDAV or custom endpoint).

### GitHub Contents API Contract (Option A Details)
- Endpoint: `GET`/`PUT` `https://api.github.com/repos/{owner}/{repo}/contents/{path}` (with `?ref={branch}` on `GET`, `branch` in JSON body on `PUT`).
- Required headers: `Authorization: Bearer <pat>`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2022-11-28`, plus `If-None-Match: <etag>` on `GET` (`304 Not Modified` preserves API rate limit) and `Content-Type: application/json` on `PUT`.
- Validation: restrict `owner`/`repo` to `^[A-Za-z0-9_.-]+$`, `branch` to safe ref characters without `..`, and `path` to a clean relative path (no leading `/`, no `..`, default `snapshots/quetta-tabs.enc.json`).
- Base64 & size guard: strip `\n` from GitHub's returned Base64 `content` before decoding; enforce encrypted envelope size `<= 900 KB` before `PUT` (safely under GitHub Contents API's 1 MB inline limit).
- Conflict & initial file handling: `404` on `GET` means no snapshot yet (`PUT` omits `sha` to create); `409` on `PUT` re-fetches the latest `sha` and retries once.
- Security rule: support multi-device clarity by including `deviceLabel` inside the **encrypted** snapshot, and consider per-device file path (e.g., `snapshots/<device-slug>.enc.json`) so multiple phones never overwrite each other.

## Snapshot Payload Schema (Decrypted JSON v1)
```json
{
  "schemaVersion": 1,
  "snapshotId": "uuid-or-timestamp-id",
  "deviceLabel": "Quetta Android",
  "createdAt": "2026-12-26T20:50:00.000Z",
  "trigger": "manual",
  "returnedTabs": 14,
  "missingUrlCount": 0,
  "tabs": [
    {
      "url": "https://example.com/article",
      "title": "Example Article",
      "active": false,
      "pinned": false,
      "windowId": 1
    }
  ]
}
```
- Preserve duplicate URLs and exclude `incognito` and extension-origin URLs (matching existing project guarantees).
- Bound payload size (reject/warn cleanly if encrypted blob exceeds backend limit, e.g., 1 MB).
- Store an envelope `{ "format": "quetta-tab-sync-e2ee-v1", "kdf": "PBKDF2-SHA256", "iterations": 310000, "salt": "<b64>", "iv": "<b64>", "ciphertext": "<b64>", "updatedAt": "<iso>" }` remotely.

## Success Criteria
1. Existing `extension/` (`v1.2.1`), `legacy/v1.0/`, and `releases/` remain completely unchanged and offline-only.
2. Android Sender encrypts and uploads a snapshot of regular Quetta tabs to the chosen cloud endpoint (manual + optional activity-triggered cooldown, no repeating background polling alarms, no tab mutation).
3. PC Viewer installs unpacked in the Windows Chromium browser, pulls + decrypts the latest snapshot, shows clear loading/empty/auth-error/decryption-error states, and lets the user search, filter by domain, copy URLs, open individual or selected tabs (scheme-allowlisted), compare against previous local pull, and export TXT/Netscape HTML bookmarks.
4. Automated Node.js tests verify E2EE round-trip + wrong-passphrase rejection, schema validation, URL allowlisting/XSS sanitization, cloud adapter mocking (upload, download, ETag/SHA conflict, 401/403/429/5xx, timeout), and zero secrets in repo.
5. Android Sender passes an on-device smoke test on Quetta Android (`tab.title`, `crypto.subtle`, `fetch()`, and upload confirmed from Windows).

## Tech Stack
- **Extensions:** Plain JavaScript (MV3 service worker + DOM), HTML5, CSS custom properties (zero npm dependencies, consistent with existing repo).
- **Crypto:** Built-in Web Crypto API (`crypto.subtle` — `PBKDF2-SHA256` + `AES-256-GCM`).
- **Cloud Transport:** Single pluggable adapter contract (`upload(envelope, etag)`, `download(etag)`), starting with the chosen provider from `T1`.
- **Testing & Build:** Node.js 18+ (`node --check`, `node:test` / `node:assert/strict` mocked tests) and Python 3.9+ packager emitting separate ZIPs into `dist/`.
- **UI & Design:** Reuse [DESIGN.md](../../DESIGN.md) Crisp Tool tokens, centralized copy in `strings.js`, and apply `.agents/skills/impeccable/SKILL.md` for PC Viewer UI critique/polish.

## Proposed File Structure
```text
extension/                       # UNTOUCHED offline backup extension (v1.2.1)
companion/
  shared/
    crypto.js                    # Web Crypto E2EE encrypt/decrypt + envelope validation
    schema.js                    # Snapshot builder, URL scheme filter, size guard
    adapters/
      github-repo.js             # Default adapter (or selected backend from T1)
  android-sender/
    manifest.json                # MV3 (tabs, storage, idle + single API host permission)
    worker.js                    # Serialized sync queue, wake/activity cooldown, retry
    panel.html / panel.css / panel.js / strings.js  # Setup, Sync now, diagnostics
  pc-viewer/
    manifest.json                # MV3 (storage + single API host permission)
    background.js                # On-demand pull/decrypt cache + optional manual refresh
    viewer.html / viewer.css / viewer.js / strings.js  # Full-tab dashboard + popup shortcut
    settings.html / settings.js  # Token, endpoint, passphrase config + clear-data button
scripts/
  build_companion.py             # Package android-sender & pc-viewer ZIPs + root manifest check
tests/
  sync-crypto.test.cjs           # E2EE round-trip, tamper/wrong-key, malformed envelope
  sync-schema.test.cjs           # Filtering, duplicate retention, scheme allowlist, size cap
  sync-adapter.test.cjs          # Mocked fetch: 200/304/401/403/409/429/5xx, timeout
  sync-sender.test.cjs           # Mocked Chrome APIs: cooldown, no alarms, error handling
docs/
  plans/cloud-tab-sync.md        # This plan
  SYNC_SETUP.md                  # User setup guide (token creation, passphrase, Quetta test)
```

## Task Breakdown

| ID | Task | Agent & Skills | Priority | Dependencies | INPUT → OUTPUT → VERIFY |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `T1` | Lock cloud provider, sync trigger, and Windows browser target | `project-planner` (`brainstorming`) | P0 | — | ✅ **Done (2026-12-26):** Option A (Private GitHub repo file), E2EE confirmed, manual + activity cooldown, Helium / standard Chromium MV3, separate `companion/` v0.1.0 |
| `T2` | Run Quetta Android capability spike notes (manual on-device checklist) | `mobile-developer` / User | P0 | `T1` | Checklist covering `crypto.subtle`, `tab.title`, and `fetch()` to chosen endpoint in Quetta MV3 → confirmed baseline (or fallback adjustments, e.g., WebDAV/custom origin) → on-device report |
| `T3` | Build shared E2EE, schema, and URL sanitizer modules | `security-auditor` + `backend-specialist` (`clean-code`) | P0 | `T1` | Payload spec → `companion/shared/crypto.js`, `schema.js` + `tests/sync-crypto.test.cjs`, `tests/sync-schema.test.cjs` → `node` tests pass (round-trip, tamper fail, `javascript:` blocked, incognito excluded) |
| `T4` | Build pluggable cloud adapter (selected backend) | `backend-specialist` (`api-patterns`, `clean-code`) | P0 | `T1`, `T3` | Adapter contract → `companion/shared/adapters/<provider>.js` + `tests/sync-adapter.test.cjs` → mocked `fetch` tests pass (upload, conditional pull/304, conflict/409, auth/401/403, timeout, 429 backoff) |
| `T5` | Implement Android Sender companion extension | `backend-specialist` (`chrome-extensions`, `clean-code`) | P0 | `T3`, `T4` | Shared modules → `companion/android-sender/` (manifest, worker with activity cooldown + manual Sync now, config/status panel + `strings.js`) + `tests/sync-sender.test.cjs` → `node --check` + sender tests pass; no repeating alarms; `extension/` untouched |
| `T6` | Implement Windows PC Viewer companion extension | `frontend-specialist` (`impeccable`, `chrome-extensions`, `clean-code`) | P0 | `T3`, `T4` | Shared modules + `DESIGN.md` tokens → `companion/pc-viewer/` (dashboard with search, domain filter, snapshot diff, copy URLs, safe batch-open with confirmation above e.g. 10 tabs, TXT/Netscape HTML bookmark export, settings, `strings.js`) → zero `innerHTML`, `node --check` passes, browser click-through (empty/loading/auth-error/wrong-passphrase/populated, light & dark, keyboard focus) |
| `T7` | Add companion packager, CI checks, and setup docs | `devops-engineer` (`clean-code`) | P1 | `T5`, `T6` | Companion dirs → `scripts/build_companion.py`, update `package.json` & `.github/workflows/ci.yml`, write `docs/SYNC_SETUP.md` (token scoping, passphrase warning, Quetta + Windows install steps, troubleshooting) → `npm run check`, `npm test`, `py -3 scripts/build.py`, `py -3 scripts/build_companion.py` pass |
| `T8` | Verify end-to-end on Windows PC + Quetta Android | `qa-automation-engineer` / User | P0 | `T7` | Built `dist/` companion ZIPs → Windows unpacked/ZIP install + Quetta import, sync real regular test tabs, verify ciphertext-only on cloud, search/open/export on Windows, confirm incognito excluded & `extension/` unaffected → recorded pass/fail results |

## Git & Rollback Strategy
- Per active workspace memory (`.agents/memory/MEMORY.md`), work directly on `main` using small, focused Conventional Commits (e.g., `feat(sync): ...`, `test(sync): ...`, `docs(sync): ...`) once approved.
- Keep `extension/`, `legacy/v1.0/`, and `releases/` untouched so rollback of the sync companion is simply removing `companion/` (or disabling the companion extension in Quetta and Windows).
- Remote operations (`git push`, tags, GitHub releases) require explicit per-action approval.

## Risks & Mitigations
- **Quetta lacks `crypto.subtle` or blocks background `fetch()`:** Test early in `T2`; fall back to manual foreground **"Sync now"** in panel page if service worker `fetch()` is suspended.
- **Unloaded tabs / missing `tab.title`:** Display `returnedTabs` and `missingUrlCount` prominently on PC Viewer; fall back to hostname/URL when `title` is empty.
- **Stale / leaked credentials:** Scope tokens strictly to one gist/repo/folder, add a **"Clear credentials & cache"** control, never log tokens/URLs, and rely on E2EE so cloud compromise does not reveal URLs.
- **Tab-flooding or XSS on Windows:** Render with `textContent`, allowlist `http:`/`https:` URLs only, and ask for confirmation before opening more than 10 tabs at once.
- **Size limits / overwrite races:** Use conditional updates (`sha` / `ETag`) with clean retry on conflict, enforce payload cap before upload, and optionally retain the last N snapshots locally in PC Viewer.

## Phase X: Verification Checklist
- [x] `T1` cloud backend & passphrase decisions approved by owner (Option A, E2EE confirmed, Helium + Chromium MV3)
- [x] `extension/` (`v1.2.1`), `legacy/v1.0/`, and `releases/` unchanged (`git diff` clean for those paths)
- [x] `npm run check` passes (including all `companion/**/*.js` and `tests/sync-*.test.cjs`)
- [x] `npm test` passes (existing suites + `sync-crypto`, `sync-schema`, `sync-adapter`, `sync-sender`, `sync-viewer`)
- [x] `py -3 scripts/build.py` and `py -3 scripts/build_companion.py` produce valid ZIPs with `manifest.json` at each archive root
- [x] No hardcoded secrets, tokens, or `innerHTML` sinks; `security_scan` reports 0 secret findings
- [ ] PC Viewer browser click-through verified (blocked locally: Chrome `DevToolsActivePort` not enabled)
- [ ] End-to-end Quetta Android → Cloud → Windows Helium/Chromium sync verified on-device (`T2` / `T8`)
