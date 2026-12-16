"use strict";
const $ = id => document.getElementById(id);
const buttons = ["save", "test", "refresh"].map($);
const showTime = n => typeof n === "number" ? new Date(n).toLocaleString() : "—";
function line(element, text) {
  const p = document.createElement("p");
  p.className = "detail";
  p.textContent = text;
  element.append(p);
}
function renderRun(id, run) {
  const el = $(id);
  el.replaceChildren();
  if (!run) { line(el, "No backup yet."); return; }
  const states = {scheduled:"Scheduled",waiting:"Waiting for activity",running:"Starting",requested:"Download requested (check file)",complete:"Download completed",error:"Error"};
  line(el, states[run.state] || run.state);
  if (run.scheduledAt) line(el, "Due: " + showTime(run.scheduledAt));
  if (run.startedAt) line(el, "Started: " + showTime(run.startedAt));
  if (run.activity) line(el, "Trigger: " + run.activity);
  if (run.urlCount !== undefined) line(el, "Readable URLs: " + run.urlCount + " / " + run.returnedTabs + " returned tabs");
  if (run.missing) line(el, "Warning: " + run.missing + " returned tabs had no URL.");
  if (run.file) line(el, "File: " + (run.actualFile || run.file));
  if (run.error) line(el, run.error);
}
async function render() {
  const data = await chrome.storage.local.get(["nextDailyAt","activityStatus","run_manual","run_test","run_daily"]);
  const schedule = $("schedule");
  schedule.replaceChildren();
  if (Number.isFinite(data.nextDailyAt)) {
    line(schedule, "Next eligible: " + showTime(data.nextDailyAt));
    line(schedule, Date.now() >= data.nextDailyAt ? "Due — waiting for activity" : "Waiting for 24-hour interval");
  } else line(schedule, "Daily schedule initializing.");
  const activity = $("activity");
  activity.replaceChildren();
  if (data.activityStatus) {
    line(activity, "Last signal: " + data.activityStatus.activity);
    line(activity, "Device state: " + data.activityStatus.idleState + (data.activityStatus.allowed ? "" : " — deferred"));
  }
  renderRun("manual", data.run_manual);
  renderRun("locked", data.run_test);
  renderRun("daily", data.run_daily);
}
async function invoke(type) {
  buttons.forEach(b => b.disabled = true);
  $("notice").textContent = "Working…";
  try {
    const result = await chrome.runtime.sendMessage({type});
    if (!result?.ok) throw new Error(result?.error || "Could not contact background worker.");
    await render();
    $("notice").textContent = type === "test" ? "Check the test status below before locking your phone." : "Status updated.";
  } catch(e) {
    $("notice").textContent = String(e?.message || e);
  } finally {
    buttons.forEach(b => b.disabled = false);
  }
}
$("save").addEventListener("click", () => invoke("manual"));
$("test").addEventListener("click", () => invoke("test"));
$("refresh").addEventListener("click", () => invoke("activity"));
chrome.storage?.onChanged?.addListener(() => render().catch(console.error));
invoke(document.visibilityState === "visible" && document.hasFocus() ? "activity" : "refresh");
