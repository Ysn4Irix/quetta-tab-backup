Local Tab Backup v1.2.1 — wake/activity-only scheduling

Changes from 1.0:
- 24-hour due time is stored locally and survives worker/browser restarts.
- No repeating or one-off alarms are scheduled. Legacy alarms are cleared.
- A due backup runs after an active-device event, browser window focus,
  tab switch, or opening/interacting with the extension panel.
- If the Idle API reports locked/idle, automatic browser signals are deferred.
- If the Idle API is unavailable, focus and tab switches serve as fallback
  activity signals. These are not proof of a physical unlock.
- After a download is accepted, the next daily backup is eligible 24 hours later.
  Manual/test backups are independent. No catch-up duplicates are created.
- No new website host permissions or network requests; new idle permission
  is used only to detect the device's activity/lock state.
- Existing downloaded backups are unaffected.
- Unloaded-tab resilience: merges windows.getAll({populate: true}) when
  available and passively remembers regular tabs you open/visit locally
  in chrome.storage.local (removing them on close, with a Clear remembered
  button in the panel) so Quetta unloading inactive tabs does not drop them.
  Tabs already unloaded before first visit must be tapped once to be remembered.

Install the ZIP using Quetta's local extension import. If this installs as
a second extension, disable the older version to prevent duplicate backups.
Keep Quetta enabled; if Android has killed it, a device unlock alone may not
start it. Opening it and switching tabs can trigger an overdue backup.

Test:
1. Press "Test wake backup in 5 minutes" and confirm the due time.
2. Return home, lock the phone for 7-10 minutes.
3. Unlock, open Quetta and switch tabs if needed. The test should run
   after activity; check the actual file timestamp and extension diagnostics.
4. Compare exported URLs to Quetta's native tab overview. The extension
   can only export the URLs Quetta exposes to its APIs.

Files are saved as UTF-8 TXT in Downloads/Quetta_Backups if supported.
Regular tabs only, no cookies, page contents, private tabs or browsing history.
No external servers. No automatic cleanup of downloaded files.
Actual wake detection on Quetta is not verified by the developer.
