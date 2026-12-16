# Validation status

- Legacy source (`1.0.0`) matches the original `v1.0` installable ZIP byte-for-byte.
- Original `v1.1.0` release (`releases/Quetta_Local_Tab_Backup_v1.1.zip`): user approved `v1.1.0` on-device test results.
- `npm run check`: passed (`extension/worker.js`, `extension/strings.js`, `extension/panel.js`).
- `npm test`: both simulated API suites passed (`tests/legacy.test.cjs` and `tests/wake.test.cjs`).
- `py -3 scripts/build.py`: passed; built `dist/Quetta_Local_Tab_Backup_v1.1.1.zip` with `manifest.json` at the archive root (including `icons/*.png` and `strings.js`).
- UI verification (local mock-chrome harness in Chromium): passed element click-through (`#save`, `#test`, `#refresh`, `<details>`), `360px` mobile & `540px` options responsive widths with zero horizontal overflow, keyboard Tab traversal, header icon load, and zero console/page errors; WCAG AA contrast verified via `contrast-check.py`.
- `tests/legacy.test.cjs` covers the repeating alarm, manual export, URL filtering, test alarm, daily alarm, empty-tab guard, and download error.
- `tests/wake.test.cjs` covers no new alarms, locked/idle deferral, wake-triggered test, persisted overdue state, tab-activation fallback, deduplication, retry after failure, panel refresh daily failure rollback, interrupted `"running"` job recovery, and manual export.

Neither the build check, simulated API tests, nor desktop browser harness prove behavior of the `v1.1.1` `worker.js` changes and updated icon/panel UI on physical Quetta Android; verify on-device before a new release.
