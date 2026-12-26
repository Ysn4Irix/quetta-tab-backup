"use strict";
const S = globalThis.SENDER_STRINGS;
const $ = id => document.getElementById(id);

function hydrate() {
  document.title = S.appTitle;
  for (const el of document.querySelectorAll("[data-str]")) {
    const key = el.dataset.str;
    if (typeof S[key] === "string") el.textContent = S[key];
  }
}

function setNotice(text) {
  $("notice").textContent = text;
}

function formatTime(ms) {
  return Number.isFinite(ms) ? new Date(ms).toLocaleString() : "";
}

function setBusy(busy) {
  for (const id of ["btn-sync", "btn-probe", "btn-save", "btn-clear-open"]) {
    $(id).disabled = busy;
  }
}

async function send(payload) {
  const res = await chrome.runtime.sendMessage(payload);
  if (!res) throw new Error(S.statesErrorFallback);
  return res;
}

function renderState(res) {
  const badge = $("status-badge");
  const st = res.state || { status: "idle" };
  if (!res.configured) {
    badge.textContent = S.badgeSetup;
    badge.dataset.tone = "info";
    $("settings-box").open = true;
  } else if (st.status === "syncing") {
    badge.textContent = S.badgeSyncing;
    badge.dataset.tone = "info";
  } else if (st.status === "ok") {
    badge.textContent = S.badgeOk;
    badge.dataset.tone = "ok";
  } else if (st.status === "error") {
    badge.textContent = S.badgeError;
    badge.dataset.tone = "err";
  } else {
    badge.textContent = S.badgeIdle;
    badge.dataset.tone = "info";
  }

  $("sync-primary").textContent = st.lastSyncAt ? S.lastSyncPrefix + formatTime(st.lastSyncAt) : S.neverSynced;
  const metaParts = [];
  if (Number.isFinite(st.lastTabCount)) {
    metaParts.push(S.tabsPrefix + st.lastTabCount + " / " + st.lastReturnedTabs);
  }
  if (st.lastSignal) metaParts.push(S.signalPrefix + st.lastSignal);
  if (st.idleState) metaParts.push("idle: " + st.idleState);
  $("sync-meta").textContent = metaParts.join(" · ");

  const errEl = $("sync-error");
  if (st.lastError) {
    errEl.textContent = st.lastError;
    errEl.hidden = false;
  } else {
    errEl.textContent = "";
    errEl.hidden = true;
  }

  if (res.config) {
    $("cfg-owner").value = res.config.owner || "";
    $("cfg-repo").value = res.config.repo || "";
    $("cfg-branch").value = res.config.branch || "main";
    $("cfg-path").value = res.config.path || "snapshots/quetta-tabs.enc.json";
    $("cfg-device").value = res.config.deviceLabel || "Quetta Android";
    $("cfg-auto").checked = Boolean(res.config.autoSyncEnabled);
    $("cfg-interval").value = String(res.config.minIntervalMinutes || 60);
    $("cfg-token").placeholder = res.config.hasToken ? S.secretSavedHint : "";
    $("cfg-passphrase").placeholder = res.config.hasPassphrase ? S.secretSavedHint : "";
  }
}

async function refresh() {
  try {
    const res = await send({ type: "getState" });
    if (!res.ok) throw new Error(res.error || S.statesErrorFallback);
    renderState(res);
  } catch (err) {
    setNotice(String(err?.message || err));
  }
}

$("btn-sync").addEventListener("click", async () => {
  setBusy(true);
  setNotice(S.noticeWorking);
  try {
    const res = await send({ type: "syncNow" });
    await refresh();
    setNotice(res.ok ? S.noticeSynced : (res.error || S.badgeError));
  } catch (err) {
    setNotice(String(err?.message || err));
  } finally {
    setBusy(false);
  }
});

$("btn-probe").addEventListener("click", async () => {
  setBusy(true);
  setNotice(S.noticeWorking);
  try {
    const res = await send({ type: "probe" });
    if (!res.ok) throw new Error(res.error || S.statesErrorFallback);
    const p = res.probe;
    $("probe-output").textContent =
      "tabs.query: " + p.tabsStatus +
      " · regular tabs: " + p.regularCount +
      " · with title: " + p.titleCount +
      " · crypto.subtle: " + (p.hasCrypto ? "ok" : "unavailable") +
      " · idle: " + p.idleState;
    setNotice("");
  } catch (err) {
    setNotice(String(err?.message || err));
  } finally {
    setBusy(false);
  }
});

$("config-form").addEventListener("submit", async e => {
  e.preventDefault();
  setBusy(true);
  setNotice(S.noticeWorking);
  try {
    const res = await send({
      type: "saveConfig",
      config: {
        owner: $("cfg-owner").value,
        repo: $("cfg-repo").value,
        branch: $("cfg-branch").value,
        path: $("cfg-path").value,
        deviceLabel: $("cfg-device").value,
        token: $("cfg-token").value,
        passphrase: $("cfg-passphrase").value,
        autoSyncEnabled: $("cfg-auto").checked,
        minIntervalMinutes: Number($("cfg-interval").value)
      }
    });
    if (!res.ok) throw new Error(res.error || S.statesErrorFallback);
    $("cfg-token").value = "";
    $("cfg-passphrase").value = "";
    await refresh();
    setNotice(S.noticeSaved);
  } catch (err) {
    setNotice(String(err?.message || err));
  } finally {
    setBusy(false);
  }
});

const clearDialog = $("clear-dialog");
$("btn-clear-open").addEventListener("click", () => clearDialog.showModal());
clearDialog.addEventListener("close", async () => {
  const choice = clearDialog.returnValue;
  clearDialog.returnValue = "";
  if (choice !== "confirm") return;
  setBusy(true);
  try {
    const res = await send({ type: "clearData" });
    if (!res.ok) throw new Error(res.error || S.statesErrorFallback);
    $("cfg-token").value = "";
    $("cfg-passphrase").value = "";
    $("cfg-token").placeholder = "";
    $("cfg-passphrase").placeholder = "";
    await refresh();
    setNotice(S.noticeCleared);
  } catch (err) {
    setNotice(String(err?.message || err));
  } finally {
    setBusy(false);
  }
});

hydrate();
refresh();
