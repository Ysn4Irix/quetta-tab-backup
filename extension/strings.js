"use strict";
globalThis.UI_STRINGS = Object.freeze({
  appTitle: "Local Tab Backup",
  appSubtitle: "24h local URL snapshots on activity",
  btnSave: "Save now",
  btnTest: "Test wake backup (5m)",
  btnRefresh: "Refresh status",
  btnClearKnown: "Clear remembered",
  sectionScheduled: "Last scheduled backup",
  sectionManual: "Last manual backup",
  sectionTest: "Wake test (5 minutes)",
  helpSummary: "How wake backup and Quetta_Backups work",
  helpBody:
    "Files save to Downloads/Quetta_Backups. Quetta only reports loaded tabs via tabs.query, so this extension passively remembers regular tabs you open or visit locally and removes them when closed. Already-unloaded tabs must be visited once to be remembered. Private tabs are excluded, no tabs are reloaded, and no repeating alarms are used. For the 5-minute test, lock your phone for 7 minutes, unlock, and open or switch tabs in Quetta.",
  loading: "Loading...",
  emptyRun: "No backup yet.",
  emptyActivity: "No activity signal yet.",
  scheduleInit: "Daily schedule initializing.",
  badgeInit: "Initializing",
  badgeProtected: "Protected",
  badgeDue: "Due",
  badgeRequested: "Requested",
  badgeError: "Action needed",
  nextEligiblePrefix: "Next eligible: ",
  dueWaiting: "Due, waiting for next activity",
  waitingInterval: "Waiting for 24-hour interval",
  signalPrefix: "Signal: ",
  devicePrefix: "Device: ",
  deviceDeferredSuffix: " (deferred)",
  duePrefix: "Due: ",
  startedPrefix: "Started: ",
  triggerPrefix: "Trigger: ",
  filePrefix: "File: ",
  noticeWorking: "Working...",
  noticeTest: "Check the 5-minute wake test status below before locking your phone.",
  noticeCleared: "Remembered tabs cleared.",
  noticeUpdated: "Status updated.",
  workerErrorFallback: "Could not contact background worker.",
  timeUnknown: "Not set",
  states: Object.freeze({
    scheduled: "Scheduled",
    waiting: "Waiting for activity",
    running: "Starting",
    requested: "Download requested (check file)",
    complete: "Download completed",
    error: "Error"
  }),
  formatRememberedCount(count) {
    return "Remembered regular tabs: " + count;
  },
  rememberedHint: "Stored locally to keep unloaded tabs in backups until closed.",
  formatUrlCount(urlCount, returnedTabs, rememberedCount, liveUrlCount) {
    if (rememberedCount > 0) {
      const live = Number.isInteger(liveUrlCount) ? liveUrlCount : Math.max(0, urlCount - rememberedCount);
      return urlCount + " URLs saved (" + live + " live, " + rememberedCount + " remembered)";
    }
    return urlCount + " / " + returnedTabs + " readable URLs";
  },
  formatMissingUrls(missing) {
    return "Warning: " + missing + " returned tabs had no URL.";
  }
});
