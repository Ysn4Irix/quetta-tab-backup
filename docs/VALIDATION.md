# Validation status

- Legacy source (`1.0.0`) matches the original `v1.0` installable ZIP byte-for-byte.
- Original `v1.1.0` release (`releases/Quetta_Local_Tab_Backup_v1.1.zip`): user approved `v1.1.0` on-device test results.
- `npm run check`: passed (`extension/worker.js`, `extension/panel.js`).
- `npm test`: both simulated API suites passed (`tests/legacy.test.cjs` and `tests/wake.test.cjs`).
- `py -3 scripts/build.py`: passed; built `dist/Quetta_Local_Tab_Backup_v1.1.0.zip` with `manifest.json` at the archive root.
- `tests/legacy.test.cjs` covers the repeating alarm, manual export, URL filtering, test alarm, daily alarm, empty-tab guard, and download error.
- `tests/wake.test.cjs` covers no new alarms, locked/idle deferral, wake-triggered test, persisted overdue state, tab-activation fallback, deduplication, retry after failure, panel refresh daily failure rollback, interrupted `"running"` job recovery, and manual export.

Neither the build check nor simulated tests prove behavior of unreleased post-`v1.1.0` `worker.js` changes on physical Quetta Android; verify those fixes on-device before preparing a new release.
