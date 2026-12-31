# Project handoff

## User requirements and history

The user uses Quetta on Android. Existing desktop-oriented extensions were unreliable on mobile. They seek automatic local backups of regular open tab URLs, no root, no PC dependency, with an interval of 24 hours. Initially they required locked-screen background execution; after reporting v1.0 worked, they requested: "let the backup only when device wakeup to avoid limitation".

The intended backup is URL recovery following a session/tab loss, not cookies, login state, browsing history, or offline copies of pages.

- **1.0.0:** initial daily alarm scheduler, manual snapshot, five-minute alarm test. User reported it worked; exact tab count, device logs and locked-screen test results were not provided.
- **1.1.0:** persists a due timestamp, stops creating all alarms, and checks on device or browser activity. Adds idle permission. Both original installable releases are included. The user approved `v1.1.0` on-device test results.
- **1.1.1:** centralized daily download failure rollback inside `checkDownload` (so late failures discovered via panel `refresh`/`activity` also restore `nextDailyAt`) and added startup/due recovery (`recoverRunning`) for interrupted `"running"` jobs. Verified with simulated API tests.
- **1.2.0:** added local PNG extension icons (`extension/icons/icon-{16,32,48,128}.png`), centralized copy in `extension/strings.js`, and rebuilt `panel.html`/`panel.css`/`panel.js` against `DESIGN.md`.
- **1.2.1:** added zero-dependency CRX3 builder (`scripts/build_crx.py`), `tests/crx.test.cjs`, idempotent tag release updates in `.github/workflows/release.yml`, and polished `README.md`.
- **1.4.0:** added `windows.getAll({populate: true})` merge, passive local `knownTabs` registry (`onCreated`/`onUpdated`/`onActivated`/`onReplaced`/`onRemoved`), **Clear remembered** panel button, and live vs. remembered backup counts after on-device confirmation that Quetta omits unloaded tabs from `tabs.query({})` (version bumped above reverted `1.3.x` tags). On-device verification pending.

## Architecture

Manifest V3, plain JavaScript, HTML, CSS. No npm dependencies, host permissions, content scripts, or remote services.

- extension/manifest.json: tabs, alarms, downloads, storage, idle; incognito not_allowed; icons/icon-{16,32,48,128}.png. alarms is retained to clear existing v1.0 alarms, not to create new ones.
- extension/worker.js: serialized background job queue, tabs query, timestamped text download, download status, migration, due checks, idle gate, activity events, extension messaging.
- extension/panel.html, panel.css, panel.js, strings.js: mobile-friendly popup/options page following DESIGN.md tokens with centralized UI copy, manual backup, five-minute wake test, status refresh, and diagnostics.
- extension/README.txt: user instructions shipped within the installable release.
- tests/wake.test.cjs: fake clock and mock API tests for v1.1; tests/legacy.test.cjs tests v1.0.

## v1.1 scheduling

1. Initialize `nextDailyAt` in storage. New installation: now + 24 hours. In-place migration may reuse v1.0's `dailySchedule.nextAt`. Clear the old named daily and test alarms.
2. There is no repeating alarm, wake-up alarm, nor periodic polling. Check time on idle state change to active, selected tab activation, browser window focus or the visible extension panel.
3. If due, query idle state when supported. Reported idle or locked state defers the automatic backup. If unsupported, browser activity is a best-effort proxy, not guaranteed proof of unlock.
4. After a daily download is accepted, nextDailyAt becomes run.startedAt + 24 hours. The user should verify the actual file when the download remains requested, rather than marked complete. Failed attempts can retry on later activity with cooldown.
5. Manual backup is independent. Five-minute test sets a separate due timestamp; it creates no alarm and doesn't alter daily schedule.

An overdue interval results in one backup after activity, not a backlog. A phone that remains awake at the due time waits until an eligible activity signal. Exact clock-time scheduling is not promised.

### Local storage keys
| Key | Meaning |
| --- | --- |
| nextDailyAt | Epoch milliseconds of daily eligibility |
| dailySchedule | Previous v1.0 schedule, migrated if present |
| run_manual | Last manual snapshot metadata |
| run_daily | Last daily snapshot metadata |
| run_test | Test due time and status |
| activityStatus | Last due-time activity and idle status |
| knownTabs | Local passive registry (`tabId -> {url, seenAt}`) of regular visited/open tabs so unloaded tabs omitted by Quetta stay in backups until closed or cleared |

States: scheduled, waiting, running, requested, complete, error. Run records hold times, reported count (`returnedTabs`, `liveUrlCount`, `rememberedCount`, `urlCount`), file path, optional download ID/error and trigger. Remembered regular tab URLs live only in local `knownTabs` storage and can be cleared anytime from the panel.

### Snapshot and privacy

UTF-8 TXT: comment lines with timestamp/trigger/due time/live and remembered counts, followed by live URLs and (when present) remembered unloaded URLs not returned by the browser API. Preserve duplicate live URLs while avoiding duplicates from reassigned tab IDs. Skip blank/unavailable URLs and count missing URLs among returned tabs. The extension's own URL and reported incognito tabs/windows are excluded from both snapshots and `knownTabs`. Files use unique timestamped names in the requested Quetta_Backups/ subfolder of the browser's default download location. Older files are never deleted automatically. Local files and `knownTabs` may include private URLs or query parameters; they are not encrypted by this extension and never leave the device. Do not ask the user to share actual URLs unless strictly necessary.

## Known limitations and risks

1. Confirmed on-device: Quetta's `tabs.query({})` only returns tabs currently loaded in memory (`2 of 2`, rising to `3` after switching to a 3rd tab). To mitigate this without loading/modifying tabs, the extension merges `windows.getAll({populate: true})` when supported and maintains a passive local `knownTabs` registry (`onCreated`, `onUpdated`, `onActivated`, `onReplaced`, `onRemoved`). Tabs already unloaded before first visit cannot be detected until visited once, and tabs closed while Quetta's service worker is killed may stay remembered until cleared via the panel's Clear remembered button.
2. Android wake detection is unverified. The idle API can be unavailable or behave differently in Android forks. Browser focus or tab activation is a fallback, which can be programmatic and is not definitive proof of a physical unlock. If Android kills Quetta, unlocking the phone alone may not deliver an event; launch Quetta or switch tabs.
3. Download API availability and silent save behavior vary. Requested status is not the same as completed. Quetta may use a different path. Very large data-URL downloads may hit size limits.
4. Late download failures detected via `downloads.onChanged` or `checkDownload` (`refresh` / `activity`) restore `nextDailyAt` to `run.scheduledAt` when `due === run.startedAt + DAY_MS`. Interrupted `"running"` jobs persist `file` before `downloads.download` and run `recoverRunning` on startup/due checks to match recent downloads (or transition unmatched jobs to `"error"`). Note: on browsers where `downloads.search` does not support broad queries without an ID, an interrupted `"running"` job falls back to `"error"` rather than hanging in `"running"`.
5. No restore UI, adjustable interval, encryption or retention configuration. These were not required. Add only with user agreement.

## Recommended development priorities
Keep changes targeted and evidence-driven; don't add broad permissions or desktop-only features without a clear need. Verify the `v1.1.1`/`v1.2.0` changes on-device.

## Reference documentation used during development

- Quetta extension limits/ZIP imports: https://www.quetta.net/solutions/fix-browser-extension-not-working-quetta-android
- Tabs API: https://developer.chrome.com/docs/extensions/reference/api/tabs
- Idle API: https://developer.chrome.com/docs/extensions/reference/api/idle
- Alarms API: https://developer.chrome.com/docs/extensions/reference/api/alarms
- Downloads API: https://developer.chrome.com/docs/extensions/reference/api/downloads
- Android Doze and App Standby: https://developer.android.com/training/monitoring-device-state/doze-standby

These references describe platform behavior and do not prove Quetta's Android API compatibility.
