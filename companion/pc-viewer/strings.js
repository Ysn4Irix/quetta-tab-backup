"use strict";
globalThis.VIEWER_STRINGS = Object.freeze({
  appTitle: "Quetta Tab Viewer",
  appSubtitle: "Synced Android tabs via encrypted GitHub snapshot",
  settingsTitle: "Sync Settings",
  settingsSubtitle: "Private GitHub repository and decryption passphrase",
  popupSubtitle: "Android tabs in your Chromium browser",
  btnOpenViewer: "Open tab viewer",
  btnSyncNow: "Sync now",
  btnSettings: "Settings",
  btnBackViewer: "Back to viewer",
  btnCopySelected: "Copy URLs",
  btnOpenSelected: "Open selected",
  btnExportTxt: "Export TXT",
  btnExportBookmarks: "Export bookmarks HTML",
  btnClearFilters: "Clear filters",
  btnSelectAll: "Select all visible",
  btnClearSelection: "Clear selection",
  btnOpenSingle: "Open",
  btnCopySingle: "Copy",
  btnSaveAndPull: "Save & sync now",
  btnClearData: "Clear credentials & cache",
  btnCancel: "Cancel",
  btnConfirmOpen: "Open tabs",
  btnConfirmClear: "Clear local data",
  badgeSetup: "Setup",
  badgeIdle: "Idle",
  badgeSyncing: "Syncing",
  badgeOk: "Synced",
  badgeEmpty: "Empty",
  badgeError: "Error",
  labelSearch: "Search tabs",
  placeholderSearch: "Filter by title, URL, or domain",
  labelDomain: "Domain",
  optionAllDomains: "All domains",
  labelOnlyAdded: "Added since last snapshot",
  setupHeading: "Connect your private GitHub repository",
  setupBody: "Enter your repository, fine-grained token, and encryption passphrase in Settings to pull encrypted snapshots from Quetta Android.",
  emptyHeading: "No remote snapshot yet",
  emptyBody: "Open Quetta Tab Sync on Android and press Sync now to upload your first encrypted tab snapshot.",
  noMatchHeading: "No tabs match your filters",
  noMatchBody: "Try clearing the search text or changing the domain filter.",
  loadingText: "Loading synced tabs...",
  syncingText: "Pulling and decrypting snapshot...",
  confirmOpenTitle: "Open multiple tabs?",
  confirmClearTitle: "Clear saved credentials and cache?",
  confirmClearBody: "This removes your GitHub token, passphrase, and cached snapshots from this browser profile. Remote GitHub snapshots are not deleted.",
  labelOwner: "GitHub owner/username",
  labelRepo: "Private repository name",
  labelBranch: "Branch",
  labelPath: "Snapshot file path (.json)",
  labelPat: "Fine-grained PAT (Contents: Read & Write or Read-only)",
  labelPassphrase: "Decryption passphrase (min 8 chars)",
  secretSavedHint: "Saved (leave blank to keep)",
  settingsNote: "Credentials are stored in local browser storage only (never synced or sent anywhere except api.github.com). Read-only Contents permission is sufficient on Windows.",
  noticeCopied: "Copied to clipboard.",
  noticeCopyFailed: "Clipboard copy failed.",
  noticeSynced: "Snapshot synced.",
  noticeSaved: "Settings saved and synced.",
  noticeSavedWithError: "Settings saved, but sync failed: ",
  noticeCleared: "Credentials and cache cleared.",
  noticeExported: "Download started.",
  noticeOpened: "Opened tab(s).",
  noticeNoneSelected: "Select at least one tab first.",
  stateActive: "Active",
  statePinned: "Pinned",
  stateAdded: "New",
  workerFallback: "Could not contact background worker.",
  formatMeta(snapshot, diff, lastPullAt) {
    const parts = [
      snapshot.deviceLabel,
      "Snapshot: " + new Date(snapshot.createdAt).toLocaleString(),
      snapshot.tabs.length + " / " + snapshot.returnedTabs + " readable URLs"
    ];
    if (snapshot.missingUrlCount > 0) parts.push(snapshot.missingUrlCount + " omitted");
    if (diff && (diff.added.length || diff.removed.length)) {
      parts.push("+" + diff.added.length + " / -" + diff.removed.length + " vs previous");
    }
    if (Number.isFinite(lastPullAt)) {
      parts.push("Checked: " + new Date(lastPullAt).toLocaleTimeString());
    }
    return parts.join(" · ");
  },
  formatSelection(selectedCount, visibleCount) {
    return selectedCount > 0
      ? selectedCount + " selected of " + visibleCount + " shown"
      : visibleCount + " shown";
  },
  formatConfirmOpenBody(count) {
    return "You are about to open " + count + " tabs in this browser window.";
  },
  formatPopupSummary(cache, configured) {
    if (!configured) return "Not configured yet.";
    if (cache?.status === "error") return cache.lastError || "Sync error.";
    if (!cache?.currentSnapshot) return "No snapshot pulled yet.";
    const snap = cache.currentSnapshot;
    return snap.tabs.length + " tabs from " + snap.deviceLabel + " (" + new Date(snap.createdAt).toLocaleString() + ")";
  }
});
