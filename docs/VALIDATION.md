# Validation performed for the handoff

- Current source (1.1.0) matches the original v1.1 installable ZIP byte-for-byte.
- Legacy source (1.0.0) matches the original v1.0 installable ZIP byte-for-byte.
- `npm run check`: passed.
- `npm test`: both simulated API suites passed.
- `python3 scripts/build.py`: passed; rebuilt v1.1 archive contents match the original release.
- v1.0 simulated tests cover the repeating alarm, manual export, URL filtering, test alarm, daily alarm, empty-tab guard and download error.
- v1.1 simulated tests cover no new alarms, locked/idle deferral, wake-triggered test, persisted overdue state, tab-activation fallback, deduplication, retry after failure and manual export.

Neither the build check nor simulated tests prove physical Android wake detection, full dormant-tab coverage or download behavior inside Quetta. The user reported v1.0 was working; v1.1 native-device validation is still outstanding.
