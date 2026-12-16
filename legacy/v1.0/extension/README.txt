Local Tab Backup — experimental Quetta Android extension

Install the ZIP directly using Quetta's local extension import feature.
Do not extract unless Quetta asks for a folder.
Open Local Tab Backup from the extensions menu (or its options page).

1. Before testing, manually export all normal tabs using Quetta's
   Select tabs > Select all > Share tabs option, if available.
2. Use Save now, then look for the generated text in Downloads/Quetta_Backups.
   Compare with the manually shared list, including unloaded tabs, not only the count.
   The extension's own UI and private/incognito tabs are excluded.
3. Press Test backup in 5 minutes. Confirm it is scheduled.
   Return to the phone home screen, lock the phone, and wait 7-10 minutes.
   Check whether the backup file was created before unlocking; look at its
   timestamp and the report's Started time.
4. If both tests succeed, leave the extension enabled. A repeating 24-hour
   alarm runs independently of the one-shot test. Check actual daily files for
   several days, including overnight/deep idle. They may be delayed or missed.
   If either test fails, this extension is not a complete solution on your version.

No external network requests, accounts, content scripts, or cloud storage.
Permissions: tabs (URLs); alarms (schedule); downloads (write snapshots);
storage (local diagnostic status). Each snapshot is a UTF-8 text file.
The backup does not include cookies, login state, page contents, tab groups,
or history. Old backup files are never automatically deleted.
The extension depends entirely on APIs exposed by Quetta, which may be
incomplete on Android. It cannot wake a sleeping device or read private
browser data. No claim of compatibility is made without phone testing.
