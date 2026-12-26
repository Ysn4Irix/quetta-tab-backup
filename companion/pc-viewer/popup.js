"use strict";
const S = globalThis.VIEWER_STRINGS;
const $ = id => document.getElementById(id);

function hydrate() {
  document.title = S.appTitle;
  for (const el of document.querySelectorAll("[data-str]")) {
    const key = el.dataset.str;
    if (typeof S[key] === "string") el.textContent = S[key];
  }
}

function render(res) {
  const badge = $("popup-badge");
  const cache = res.cache || {};
  if (!res.configured) {
    badge.textContent = S.badgeSetup;
    badge.dataset.tone = "info";
  } else if (cache.status === "error") {
    badge.textContent = S.badgeError;
    badge.dataset.tone = "err";
  } else if (cache.status === "ok") {
    badge.textContent = S.badgeOk;
    badge.dataset.tone = "ok";
  } else if (cache.status === "empty") {
    badge.textContent = S.badgeEmpty;
    badge.dataset.tone = "warn";
  } else {
    badge.textContent = S.badgeIdle;
    badge.dataset.tone = "info";
  }
  $("popup-summary").textContent = S.formatPopupSummary(cache, res.configured);
  $("popup-sync").disabled = !res.configured;
}

async function refresh() {
  try {
    const res = await chrome.runtime.sendMessage({ type: "getState" });
    if (!res?.ok) throw new Error(res?.error || S.workerFallback);
    render(res);
  } catch (err) {
    $("popup-notice").textContent = String(err?.message || err);
  }
}

$("popup-open").addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("viewer.html") });
});

$("popup-sync").addEventListener("click", async () => {
  $("popup-sync").disabled = true;
  $("popup-notice").textContent = S.syncingText;
  try {
    const res = await chrome.runtime.sendMessage({ type: "pullNow" });
    await refresh();
    $("popup-notice").textContent = res?.ok ? S.noticeSynced : (res?.error || S.badgeError);
  } catch (err) {
    $("popup-notice").textContent = String(err?.message || err);
  } finally {
    $("popup-sync").disabled = false;
  }
});

hydrate();
refresh();
