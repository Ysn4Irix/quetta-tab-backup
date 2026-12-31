"use strict";
const DAILY = "local-tab-backup-daily";
const TEST = "local-tab-backup-test";
const DAY_MS = 24 * 60 * 60 * 1000;
const RETRY_MS = 60 * 1000;
const KNOWN_TABS = "knownTabs";
const MAX_KNOWN_TABS = 2000;
const ownOrigin = chrome.runtime.getURL("");
let work = Promise.resolve();
const serial = (job) => {
  const result = work.then(job, job);
  work = result.catch(() => {});
  return result;
};
const message = e => String(e?.message || e);
const iso = ms => new Date(ms).toISOString();
const key = kind => "run_" + kind;

async function put(kind, data) {
  await chrome.storage.local.set({[key(kind)]: data});
}
function cleanUrl(tab) {
  return String(tab?.url || tab?.pendingUrl || "").trim().replace(/[\r\n]/g, "");
}
function isRegularTab(tab) {
  if (!tab || tab.incognito) return false;
  const url = cleanUrl(tab);
  return !url.startsWith(ownOrigin);
}
async function readKnownTabs() {
  const data = await chrome.storage.local.get(KNOWN_TABS);
  const raw = data?.[KNOWN_TABS];
  return raw && typeof raw === "object" && !Array.isArray(raw) ? {...raw} : {};
}
async function saveKnownTabs(known) {
  const entries = Object.entries(known);
  if (entries.length > MAX_KNOWN_TABS) {
    entries.sort((a, b) => (b[1]?.seenAt || 0) - (a[1]?.seenAt || 0));
    known = Object.fromEntries(entries.slice(0, MAX_KNOWN_TABS));
  }
  await chrome.storage.local.set({[KNOWN_TABS]: known});
  return known;
}
async function recordTabs(tabs) {
  if (!Array.isArray(tabs) || !tabs.length) return await readKnownTabs();
  const known = await readKnownTabs();
  const now = Date.now();
  let changed = false;
  for (const tab of tabs) {
    if (!Number.isInteger(tab?.id)) continue;
    const idKey = String(tab.id);
    const url = cleanUrl(tab);
    if (tab.incognito || (url && url.startsWith(ownOrigin))) {
      if (Object.prototype.hasOwnProperty.call(known, idKey)) {
        delete known[idKey];
        changed = true;
      }
      continue;
    }
    if (!url) continue;
    const prev = known[idKey];
    if (!prev || prev.url !== url) {
      known[idKey] = {url, seenAt: now};
      changed = true;
    } else if (now - (prev.seenAt || 0) >= 60 * 1000) {
      known[idKey] = {url, seenAt: now};
      changed = true;
    }
  }
  return changed ? await saveKnownTabs(known) : known;
}
async function recordTabById(tabId) {
  if (!Number.isInteger(tabId) || !chrome.tabs?.get) return;
  try {
    const tab = await chrome.tabs.get(tabId);
    if (tab) await recordTabs([tab]);
  } catch (_) {}
}
async function removeKnownTab(tabId) {
  if (!Number.isInteger(tabId)) return;
  const idKey = String(tabId);
  const known = await readKnownTabs();
  if (!Object.prototype.hasOwnProperty.call(known, idKey)) return;
  delete known[idKey];
  await saveKnownTabs(known);
}
async function replaceKnownTab(addedTabId, removedTabId) {
  const known = await readKnownTabs();
  let changed = false;
  if (Number.isInteger(removedTabId)) {
    const oldKey = String(removedTabId);
    const entry = known[oldKey];
    if (entry) {
      delete known[oldKey];
      changed = true;
      if (Number.isInteger(addedTabId)) {
        known[String(addedTabId)] = {...entry, seenAt: Date.now()};
      }
    }
  }
  if (changed) await saveKnownTabs(known);
  await recordTabById(addedTabId);
}
async function clearKnownTabs() {
  await chrome.storage.local.set({[KNOWN_TABS]: {}});
}
async function collectLiveTabs() {
  if (!chrome.tabs?.query) throw new Error("Tabs API unavailable.");
  const raw = await chrome.tabs.query({});
  if (!Array.isArray(raw)) throw new Error("Tabs API returned an invalid result.");
  const merged = [...raw];
  const byId = new Map();
  for (let i = 0; i < merged.length; i++) {
    if (Number.isInteger(merged[i]?.id)) byId.set(merged[i].id, i);
  }
  if (chrome.windows?.getAll) {
    try {
      const windows = await chrome.windows.getAll({populate: true});
      if (Array.isArray(windows)) {
        for (const win of windows) {
          if (!win || win.incognito || !Array.isArray(win.tabs)) continue;
          for (const tab of win.tabs) {
            if (!tab || tab.incognito) continue;
            if (Number.isInteger(tab.id)) {
              if (!byId.has(tab.id)) {
                byId.set(tab.id, merged.length);
                merged.push(tab);
              } else {
                const idx = byId.get(tab.id);
                if (!cleanUrl(merged[idx]) && cleanUrl(tab)) merged[idx] = tab;
              }
            } else if (!raw.length) {
              merged.push(tab);
            }
          }
        }
      }
    } catch (_) {
      // windows.getAll({populate: true}) is optional on mobile Chromium builds.
    }
  }
  return merged;
}
async function syncKnownTabs() {
  try {
    const live = await collectLiveTabs();
    await recordTabs(live);
  } catch (_) {}
}
// No alarms are scheduled in this version. Old alarms are cleared on startup
// to migrate users who updated in place rather than reinstalling.
async function clearLegacyAlarms() {
  if (!chrome.alarms?.clear) return;
  for (const name of [DAILY, TEST]) {
    try { await chrome.alarms.clear(name); } catch (_) {}
  }
}
async function getDailyDue() {
  const data = await chrome.storage.local.get(["nextDailyAt", "dailySchedule"]);
  if (Number.isFinite(data.nextDailyAt)) return data.nextDailyAt;
  const legacy = data.dailySchedule?.nextAt;
  const nextDailyAt = Number.isFinite(legacy) && legacy > 0 ? legacy : Date.now() + DAY_MS;
  await chrome.storage.local.set({nextDailyAt});
  return nextDailyAt;
}
async function getIdleState() {
  if (!chrome.idle?.queryState) return "unavailable";
  let timeout;
  try {
    const state = await Promise.race([
      chrome.idle.queryState(60),
      new Promise(resolve => { timeout = setTimeout(() => resolve("unavailable"), 1500); })
    ]);
    return ["active", "idle", "locked"].includes(state) ? state : "unavailable";
  } catch (_) {
    return "unavailable";
  } finally {
    clearTimeout(timeout);
  }
}
async function rollbackDailyIfNeeded(run) {
  if (!Number.isFinite(run?.scheduledAt) || !Number.isFinite(run?.startedAt)) return;
  const due = await getDailyDue();
  // If the accepted daily download later fails, allow a retry on activity.
  if (due === run.startedAt + DAY_MS) {
    await chrome.storage.local.set({nextDailyAt: run.scheduledAt});
  }
}
async function applyDownloadItem(kind, run, item) {
  const state = item.state === "complete" ? "complete" : item.state === "interrupted" ? "error" : "requested";
  const updated = {
    ...run,
    state,
    ...(Number.isInteger(item.id) ? {downloadId: item.id} : {}),
    ...(item.filename ? {actualFile: item.filename} : {}),
    ...(item.error ? {error: item.error} : {})
  };
  await put(kind, updated);
  if (kind === "daily" && state === "error") await rollbackDailyIfNeeded(updated);
  return updated;
}
async function searchRecentDownloads() {
  if (!chrome.downloads?.search) return [];
  for (const query of [{limit: 20, orderBy: ["-startTime"]}, {}]) {
    try {
      const items = await chrome.downloads.search(query);
      if (Array.isArray(items)) return items;
    } catch (_) {}
  }
  return [];
}
async function recoverRunning(kind, run) {
  if (run?.state !== "running") return run;
  const stem = run.file ? run.file.split("/").pop().replace(/\.txt$/, "") : "";
  const encodedStamp = Number.isFinite(run.startedAt) ? encodeURIComponent(iso(run.startedAt)) : "";
  const items = await searchRecentDownloads();
  const recovered = items.find(item =>
    Number.isInteger(item?.id) && (
      (stem && String(item.filename || "").includes(stem)) ||
      (encodedStamp && String(item.url || "").includes(encodedStamp))
    )
  );
  if (recovered) return await applyDownloadItem(kind, run, recovered);
  const failed = {...run, state: "error", error: "Backup interrupted before confirmation."};
  await put(kind, failed);
  return failed;
}
async function initSchedule() {
  await clearLegacyAlarms();
  const dueAt = await getDailyDue();
  await syncKnownTabs();
  const runs = await chrome.storage.local.get(["manual", "test", "daily"].map(key));
  for (const kind of ["manual", "test", "daily"]) {
    const run = runs[key(kind)];
    if (run?.state !== "running") continue;
    const recovered = await recoverRunning(kind, run);
    if (kind === "daily" && accepted(recovered) && Number.isFinite(recovered.startedAt) && recovered.startedAt >= dueAt) {
      await chrome.storage.local.set({nextDailyAt: recovered.startedAt + DAY_MS});
    }
  }
}
async function checkDownload(kind, run) {
  if (run.downloadId === undefined || !chrome.downloads?.search) return run;
  try {
    const [item] = await chrome.downloads.search({id: run.downloadId});
    if (!item) return run;
    return await applyDownloadItem(kind, run, item);
  } catch (_) {
    // The download was requested but cannot be independently confirmed.
    return run;
  }
}
async function snapshot(kind, scheduledAt, activity = "manual") {
  const startedAt = Date.now();
  const stamp = iso(startedAt).replace(/[:.]/g, "-");
  const run = {
    state: "running",
    startedAt,
    scheduledAt: scheduledAt ?? null,
    activity,
    file: "Quetta_Backups/tabs_" + stamp + "_" + kind + ".txt"
  };
  await put(kind, run);
  try {
    const raw = await collectLiveTabs();
    const liveTabs = raw.filter(isRegularTab);
    const liveUrls = liveTabs.map(cleanUrl).filter(Boolean);
    const known = await recordTabs(raw);
    const liveIds = new Set(liveTabs.filter(t => Number.isInteger(t.id)).map(t => String(t.id)));
    const liveUrlSet = new Set(liveUrls);
    const rememberedUrls = Object.entries(known)
      .filter(([idKey]) => !liveIds.has(idKey))
      .sort((a, b) => (b[1]?.seenAt || 0) - (a[1]?.seenAt || 0))
      .map(([, entry]) => String(entry?.url || "").trim().replace(/[\r\n]/g, ""))
      .filter(url => url && !url.startsWith(ownOrigin) && !liveUrlSet.has(url));
    const urls = [...liveUrls, ...rememberedUrls];
    run.returnedTabs = liveTabs.length;
    run.liveUrlCount = liveUrls.length;
    run.rememberedCount = rememberedUrls.length;
    run.urlCount = urls.length;
    run.missing = liveTabs.length - liveUrls.length;
    if (!urls.length) throw new Error("No readable tab URLs; no empty backup was saved.");
    if (!chrome.downloads?.download) throw new Error("Downloads API unavailable.");
    const lines = [
      "# Local Tab Backup — " + iso(run.startedAt),
      "# Trigger: " + kind + " (" + activity + ")",
      "# Scheduled: " + (scheduledAt ? iso(scheduledAt) : "manual"),
      "# Live URLs from browser API: " + liveUrls.length + " of " + liveTabs.length + " regular tabs returned",
      "# Remembered unloaded tabs: " + rememberedUrls.length + " (total backed up: " + urls.length + ")",
      "# Compare count with Quetta's native tab overview. Tabs unloaded before first visit cannot be detected.",
      ...liveUrls
    ];
    if (rememberedUrls.length) {
      lines.push("# Remembered tabs not returned by the browser API during this snapshot:");
      lines.push(...rememberedUrls);
    }
    const content = lines.join("\n") + "\n";
    await put(kind, run);
    run.state = "requested";
    run.downloadId = await chrome.downloads.download({
      url: "data:text/plain;charset=utf-8," + encodeURIComponent(content),
      filename: run.file, saveAs: false, conflictAction: "uniquify"
    });
    if (!Number.isInteger(run.downloadId)) throw new Error("No valid download ID returned.");
    await put(kind, run);
    await checkDownload(kind, run);
  } catch (e) {
    run.state = "error";
    run.error = message(e);
    await put(kind, run);
  }
  return (await chrome.storage.local.get(key(kind)))[key(kind)];
}
async function scheduleTest() {
  // This does not install an alarm. Date.now() is compared with the saved
  // due time on the next activity event, including after worker restarts.
  const run = {state: "scheduled", scheduledAt: Date.now() + 5 * 60 * 1000};
  await put("test", run);
  return run;
}
function recentError(run) {
  return run?.state === "error" && Number.isFinite(run.startedAt) && Date.now() - run.startedAt < RETRY_MS;
}
function accepted(run) {
  return run?.state === "complete" || (run?.state === "requested" && Number.isInteger(run.downloadId));
}
async function processDue(activity) {
  const dueAt = await getDailyDue();
  let data = await chrome.storage.local.get(["run_daily", "run_test"]);
  const dailyDue = Date.now() >= dueAt && !recentError(data.run_daily);
  const test = data.run_test;
  const testDue = Number.isFinite(test?.scheduledAt) && Date.now() >= test.scheduledAt &&
    ["scheduled", "waiting", "running", "error"].includes(test.state) && !recentError(test);
  if (!dailyDue && !testDue) return;
  const idleState = await getIdleState();
  // Always defer when the browser reports a locked or idle device.
  // When the API is unimplemented, activity events are the fallback.
  const allowed = !["idle", "locked"].includes(idleState);
  await chrome.storage.local.set({activityStatus: {activity, idleState, allowed, checkedAt: Date.now()}});
  if (!allowed) {
    if (testDue) await put("test", {...test, state: "waiting"});
    return;
  }
  if (dailyDue) {
    // Recover after a worker interruption between download acceptance and
    // the next-due write, instead of producing a second daily snapshot.
    let previous = data.run_daily;
    if (previous?.state === "running") previous = await recoverRunning("daily", previous);
    if (previous?.state === "requested") previous = await checkDownload("daily", previous);
    if (accepted(previous) && Number.isFinite(previous.startedAt) && previous.startedAt >= dueAt) {
      await chrome.storage.local.set({nextDailyAt: previous.startedAt + DAY_MS});
    } else {
      const run = await snapshot("daily", dueAt, activity);
      if (accepted(run)) await chrome.storage.local.set({nextDailyAt: run.startedAt + DAY_MS});
    }
  }
  if (testDue) await snapshot("test", test.scheduledAt, activity);
}
function activity(kind) {
  serial(() => processDue(kind)).catch(console.error);
}
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !["manual", "test", "refresh", "activity", "clearKnown"].includes(request?.type)) return false;
  serial(async () => {
    if (request.type === "manual") await snapshot("manual", null);
    if (request.type === "test") await scheduleTest();
    if (request.type === "clearKnown") await clearKnownTabs();
    if (request.type === "refresh" || request.type === "activity") {
      await syncKnownTabs();
      for (const kind of ["manual", "test", "daily"]) {
        const run = (await chrome.storage.local.get(key(kind)))[key(kind)];
        if (run?.state === "requested") await checkDownload(kind, run);
      }
      if (request.type === "activity") await processDue("extension panel");
    }
    return {ok: true};
  }).then(respond, e => respond({ok:false, error:message(e)}));
  return true;
});
// Wake/foreground triggers, not periodic background timers.
try {
  chrome.idle?.onStateChanged?.addListener(state => {
    if (state === "active") activity("device active");
  });
  chrome.idle?.setDetectionInterval?.(30);
} catch (_) {
  // Some Android Chromium forks expose the namespace but not the methods.
}
chrome.tabs?.onCreated?.addListener(tab => {
  serial(() => recordTabs([tab])).catch(console.error);
});
chrome.tabs?.onUpdated?.addListener((tabId, changeInfo, tab) => {
  if (!changeInfo?.url && changeInfo?.status !== "complete") return;
  serial(async () => {
    if (tab) {
      await recordTabs([{...tab, id: tab.id ?? tabId, url: changeInfo.url || tab.url}]);
    } else {
      await recordTabById(tabId);
    }
  }).catch(console.error);
});
chrome.tabs?.onActivated?.addListener(info => {
  serial(async () => {
    await recordTabById(info?.tabId);
    await processDue("tab activated");
  }).catch(console.error);
});
chrome.tabs?.onReplaced?.addListener((addedTabId, removedTabId) => {
  serial(() => replaceKnownTab(addedTabId, removedTabId)).catch(console.error);
});
chrome.tabs?.onRemoved?.addListener(tabId => {
  serial(() => removeKnownTab(tabId)).catch(console.error);
});
chrome.windows?.onFocusChanged?.addListener(windowId => {
  if (windowId >= 0) {
    serial(async () => {
      await syncKnownTabs();
      await processDue("browser focused");
    }).catch(console.error);
  }
});
chrome.downloads?.onChanged?.addListener(change => {
  if (!change.state && !change.error) return;
  serial(async () => {
    for (const kind of ["manual", "test", "daily"]) {
      const run = (await chrome.storage.local.get(key(kind)))[key(kind)];
      if (run?.downloadId === change.id) await checkDownload(kind, run);
    }
  }).catch(console.error);
});
chrome.runtime.onInstalled.addListener(() => serial(initSchedule).catch(console.error));
chrome.runtime.onStartup.addListener(() => serial(initSchedule).catch(console.error));
serial(initSchedule).catch(console.error);
