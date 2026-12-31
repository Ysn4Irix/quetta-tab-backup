"use strict";
const S = globalThis.UI_STRINGS;
const $ = id => document.getElementById(id);
const buttons = ["save", "test", "refresh", "clear-known"].map($);
const showTime = n => (typeof n === "number" ? new Date(n).toLocaleString() : S.timeUnknown);

function hydrateStrings() {
  document.title = S.appTitle;
  for (const el of document.querySelectorAll("[data-str]")) {
    const key = el.dataset.str;
    if (typeof S[key] === "string") el.textContent = S[key];
  }
  for (const id of ["schedule", "activity", "memory", "manual", "locked", "daily"]) {
    const p = document.createElement("p");
    p.className = "detail";
    p.textContent = S.loading;
    $(id).replaceChildren(p);
  }
}

function line(element, text, className = "detail") {
  const p = document.createElement("p");
  p.className = className;
  p.textContent = text;
  element.append(p);
}

function resolveBadge(data) {
  if (data.run_daily?.state === "error") return {label: S.badgeError, tone: "err"};
  if (data.run_daily?.state === "requested") return {label: S.badgeRequested, tone: "info"};
  if (Number.isFinite(data.nextDailyAt)) {
    if (Date.now() >= data.nextDailyAt) return {label: S.badgeDue, tone: "warn"};
    return {label: S.badgeProtected, tone: "ok"};
  }
  return {label: S.badgeInit, tone: "info"};
}

function renderRun(id, run) {
  const el = $(id);
  el.replaceChildren();
  if (!run) {
    line(el, S.emptyRun);
    return;
  }
  line(el, S.states[run.state] || run.state, "run-state");
  if (run.scheduledAt) line(el, S.duePrefix + showTime(run.scheduledAt));
  if (run.startedAt) line(el, S.startedPrefix + showTime(run.startedAt));
  if (run.activity) line(el, S.triggerPrefix + run.activity);
  if (run.urlCount !== undefined) line(el, S.formatUrlCount(run.urlCount, run.returnedTabs, run.rememberedCount, run.liveUrlCount));
  if (run.missing) line(el, S.formatMissingUrls(run.missing));
  if (run.file) line(el, S.filePrefix + (run.actualFile || run.file));
  if (run.error) line(el, run.error);
}

async function render() {
  const data = await chrome.storage.local.get([
    "nextDailyAt",
    "activityStatus",
    "knownTabs",
    "run_manual",
    "run_test",
    "run_daily"
  ]);
  const badge = resolveBadge(data);
  const badgeEl = $("daily-badge");
  badgeEl.textContent = badge.label;
  badgeEl.dataset.tone = badge.tone;

  const schedule = $("schedule");
  schedule.replaceChildren();
  if (Number.isFinite(data.nextDailyAt)) {
    line(schedule, S.nextEligiblePrefix + showTime(data.nextDailyAt), "schedule-primary");
    line(schedule, Date.now() >= data.nextDailyAt ? S.dueWaiting : S.waitingInterval);
  } else {
    line(schedule, S.scheduleInit, "schedule-primary");
  }

  const activity = $("activity");
  activity.replaceChildren();
  if (data.activityStatus) {
    line(
      activity,
      S.signalPrefix +
        data.activityStatus.activity +
        " · " +
        S.devicePrefix +
        data.activityStatus.idleState +
        (data.activityStatus.allowed ? "" : S.deviceDeferredSuffix)
    );
  } else {
    line(activity, S.emptyActivity);
  }

  const memory = $("memory");
  memory.replaceChildren();
  const knownCount =
    data.knownTabs && typeof data.knownTabs === "object" && !Array.isArray(data.knownTabs)
      ? Object.keys(data.knownTabs).length
      : 0;
  line(memory, S.formatRememberedCount(knownCount), "run-state");
  line(memory, S.rememberedHint);
  $("clear-known").disabled = knownCount === 0;

  const alertEl = $("schedule-error");
  if (data.run_daily?.state === "error" && data.run_daily?.error) {
    alertEl.textContent = data.run_daily.error;
    alertEl.hidden = false;
  } else {
    alertEl.textContent = "";
    alertEl.hidden = true;
  }

  renderRun("daily", data.run_daily);
  renderRun("manual", data.run_manual);
  renderRun("locked", data.run_test);
}

async function invoke(type) {
  buttons.forEach(b => (b.disabled = true));
  $("notice").textContent = S.noticeWorking;
  try {
    const result = await chrome.runtime.sendMessage({type});
    if (!result?.ok) throw new Error(result?.error || S.workerErrorFallback);
    $("notice").textContent =
      type === "test" ? S.noticeTest : type === "clearKnown" ? S.noticeCleared : S.noticeUpdated;
  } catch (e) {
    $("notice").textContent = String(e?.message || e);
  } finally {
    buttons.forEach(b => (b.disabled = false));
    try {
      await render();
    } catch (_) {}
  }
}

hydrateStrings();
$("save").addEventListener("click", () => invoke("manual"));
$("test").addEventListener("click", () => invoke("test"));
$("refresh").addEventListener("click", () => invoke("activity"));
$("clear-known").addEventListener("click", () => invoke("clearKnown"));
chrome.storage?.onChanged?.addListener(() => render().catch(console.error));
invoke(document.visibilityState === "visible" && document.hasFocus() ? "activity" : "refresh");
