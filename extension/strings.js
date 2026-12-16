"use strict";
globalThis.UI_STRINGS = Object.freeze({
  appTitle: "Local Tab Backup",
  appSubtitle: "24h local URL snapshots on activity",
  btnSave: "Save now",
  btnTest: "Test wake backup (5m)",
  btnRefresh: "Refresh status",
  sectionScheduled: "Last scheduled backup",
  sectionManual: "Last manual backup",
  sectionTest: "Wake test (5 minutes)",
  helpSummary: "How wake backup and Quetta_Backups work",
  helpBody:
    "Files save to Downloads/Quetta_Backups. Compare readable URLs against Quetta's native tab overview. Private tabs are excluded, and no repeating alarms are used. For the 5-minute test, lock your phone for 7 minutes, unlock, and open or switch tabs in Quetta.",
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
  formatUrlCount(urlCount, returnedTabs) {
    return urlCount + " / " + returnedTabs + " readable URLs";
  },
  formatMissingUrls(missing) {
    return "Warning: " + missing + " returned tabs had no URL.";
  }
});
