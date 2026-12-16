"use strict";
const DAILY = "local-tab-backup-daily";
const TEST = "local-tab-backup-test";
const DAY_MINUTES = 24 * 60;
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
async function ensureDaily() {
  try {
    if (!chrome.alarms?.get || !chrome.alarms?.create) throw new Error("Alarms API unavailable.");
    let alarm = await chrome.alarms.get(DAILY);
    if (!alarm) {
      await chrome.alarms.create(DAILY, {periodInMinutes: DAY_MINUTES});
      alarm = await chrome.alarms.get(DAILY);
    }
    if (!alarm) throw new Error("Daily alarm could not be confirmed.");
    await chrome.storage.local.set({dailySchedule: {state: "scheduled", nextAt: alarm.scheduledTime}});
  } catch (e) {
    await chrome.storage.local.set({dailySchedule: {state: "error", error: message(e)}});
  }
}
async function checkDownload(kind, run) {
  if (run.downloadId === undefined || !chrome.downloads?.search) return;
  try {
    const [item] = await chrome.downloads.search({id: run.downloadId});
    if (!item) return;
    const state = item.state === "complete" ? "complete" : item.state === "interrupted" ? "error" : "requested";
    await put(kind, {...run, state, ...(item.filename ? {actualFile: item.filename} : {}), ...(item.error ? {error: item.error} : {})});
  } catch (_) {
    // The download was requested but cannot be independently confirmed.
  }
}
async function snapshot(kind, scheduledAt) {
  const run = {state: "running", startedAt: Date.now(), scheduledAt: scheduledAt ?? null};
  await put(kind, run);
  try {
    if (!chrome.tabs?.query) throw new Error("Tabs API unavailable.");
    const raw = await chrome.tabs.query({});
    if (!Array.isArray(raw)) throw new Error("Tabs API returned an invalid result.");
    const tabs = raw.filter(t => !t.incognito && !String(t.url || t.pendingUrl || "").startsWith(ownOrigin));
    const urls = tabs.map(t => String(t.url || t.pendingUrl || "").trim().replace(/[\r\n]/g, "")).filter(Boolean);
    run.returnedTabs = tabs.length;
    run.urlCount = urls.length;
    run.missing = tabs.length - urls.length;
    if (!urls.length) throw new Error("No readable tab URLs; no empty backup was saved.");
    if (!chrome.downloads?.download) throw new Error("Downloads API unavailable.");
    const stamp = iso(run.startedAt).replace(/[:.]/g, "-");
    run.file = "Quetta_Backups/tabs_" + stamp + "_" + kind + ".txt";
    const content = [
      "# Local Tab Backup — " + iso(run.startedAt),
      "# Trigger: " + kind,
      "# Scheduled: " + (scheduledAt ? iso(scheduledAt) : "manual"),
      "# Readable URLs: " + urls.length + " of " + tabs.length + " regular tabs returned by the browser API",
      "# Compare count with Quetta's native tab overview. Unreported tabs cannot be detected.",
      ...urls
    ].join("\n") + "\n";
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
  const scheduledAt = Date.now() + 5 * 60 * 1000;
  try {
    if (!chrome.alarms?.create || !chrome.alarms?.get) throw new Error("Alarms API unavailable.");
    await chrome.alarms.create(TEST, {when: scheduledAt});
    const alarm = await chrome.alarms.get(TEST);
    if (!alarm) throw new Error("Test alarm could not be confirmed.");
    const run = {state: "scheduled", scheduledAt: alarm.scheduledTime};
    await put("test", run);
    return run;
  } catch (e) {
    const run = {state: "error", scheduledAt, error: message(e)};
    await put("test", run);
    return run;
  }
}
chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !["manual", "test", "refresh"].includes(request?.type)) return false;
  serial(async () => {
    if (request.type === "manual") await snapshot("manual", null);
    if (request.type === "test") await scheduleTest();
    if (request.type === "refresh") {
      await ensureDaily();
      for (const kind of ["manual", "test", "daily"]) {
        const run = (await chrome.storage.local.get(key(kind)))[key(kind)];
        if (run?.state === "requested") await checkDownload(kind, run);
      }
    }
    return {ok: true};
  }).then(respond, e => respond({ok:false, error:message(e)}));
  return true;
});
chrome.alarms?.onAlarm?.addListener(alarm => {
  if (alarm.name === DAILY || alarm.name === TEST) {
    serial(async () => {
      await snapshot(alarm.name === DAILY ? "daily" : "test", alarm.scheduledTime);
      await ensureDaily();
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
chrome.runtime.onInstalled.addListener(() => serial(ensureDaily).catch(console.error));
chrome.runtime.onStartup.addListener(() => serial(ensureDaily).catch(console.error));
serial(ensureDaily).catch(console.error);
