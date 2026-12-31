# On-device acceptance test plan

## A. Install and tab completeness
- [ ] Record Quetta version, Android version and extension version.
- [ ] Import the v1.1 ZIP. Disable old extension if there are two copies.
- [ ] Open several regular tabs, including old/unloaded ones.
- [ ] Use Quetta native select-all/share-tabs export as a baseline when available.
- [ ] Press Save now; check that a TXT file exists in the requested Quetta_Backups directory.
- [ ] Compare native tab URLs and exported URLs (including inactive ones), not just counts. Do not share real URLs in diagnostics.
- [ ] Visit 2–3 regular tabs, restart Quetta (so background tabs become unloaded), press Save now, and confirm previously visited unloaded tabs remain backed up under remembered tabs.
- [ ] Close one remembered tab, press Save now, and verify the closed URL is removed. Test **Clear remembered** and confirm count resets to 0.
- [ ] Verify no tabs were closed, reloaded or changed, and no incognito tabs were included.
- [ ] Save again; confirm earlier file remains.

## B. Wake test
- [ ] Press Test wake backup in 5 minutes; record the due timestamp.
- [ ] Return home, lock the phone for at least 7–10 minutes.
- [ ] Record unlock time; compare file creation time afterward to check no backup was created while locked.
- [ ] Open Quetta/switch tabs if necessary. Confirm the test snapshot appears.
- [ ] Note reported activity signal, idle state and status.
- [ ] Repeat with Quetta foreground at lock and after longer overnight idle if possible.
- [ ] Confirm test and manual backups did not change the daily timer.

## C. Daily behavior and restart
- [ ] Let 24 hours pass while phone is asleep; check snapshot after next qualifying activity.
- [ ] Check that if due while awake, next activity makes a backup.
- [ ] Switch repeatedly after snapshot; no duplicate daily files.
- [ ] Restart Quetta and verify the due time survives; overdue snapshot should run at next activity.
- [ ] Force-stopping Quetta may mean no event until manual launch; document this rather than claiming unattended reliability.
- [ ] Observe several actual days, including deep idle, before relying on it.

## D. Failures
- [ ] Missing APIs and download errors should be visible, not reported as complete.
- [ ] If idle API unavailable, assess fallback tab/window behavior and confirm no alarms are created.
- [ ] Failed due downloads should be retriable on later activity without excessive duplicate attempts.

## Results to report

Quetta version:  
Android version:  
Extension version:  
Install success:  
Native regular tab count vs exported count:  
Manual backup status and actual folder:  
Test due time / unlock time / file creation time:  
Recorded activity signal and idle state:  
Daily schedule persistence after restart:  
Errors (redact sensitive URLs/account details):  
