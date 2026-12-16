# Changelog

## 1.1.0 — Wake/activity-aware
- Persist the daily eligibility time across restarts.
- Stop creating alarms; clear known legacy alarms.
- Trigger due backups on active-device or browser activity events.
- Defer on reported locked or idle state.
- Add wake test and activity diagnostics.
- Preserve the original manual backups, file format and privacy behavior.
- Verification: mocked APIs passed; phone validation pending.

## 1.0.0 — Initial
- Daily repeating alarm, manual backup and five-minute alarm test.
- Timestamped local URL snapshots, non-overwriting filenames and status UI.
- Verification: mock API tests passed; user reported it worked.

## Handoff (no extension version change)
- Original release ZIPs and source preserved.
- Portable tests, dependency-free build script, README, coding-agent instructions and Android acceptance checklist.
