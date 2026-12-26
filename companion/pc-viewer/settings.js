"use strict";
const S = globalThis.VIEWER_STRINGS;
const $ = id => document.getElementById(id);

function hydrate() {
  document.title = S.settingsTitle;
  for (const el of document.querySelectorAll("[data-str]")) {
    const key = el.dataset.str;
    if (typeof S[key] === "string") el.textContent = S[key];
  }
}

function showError(msg) {
  const el = $("settings-error");
  if (!msg) {
    el.textContent = "";
    el.hidden = true;
    return;
  }
  el.textContent = msg;
  el.hidden = false;
}

function setBusy(busy) {
  $("btn-save").disabled = busy;
  $("btn-clear-open").disabled = busy;
}

async function loadConfig() {
  const res = await chrome.runtime.sendMessage({ type: "getState" });
  if (!res?.ok) throw new Error(res?.error || S.workerFallback);
  if (res.config) {
    $("cfg-owner").value = res.config.owner || "";
    $("cfg-repo").value = res.config.repo || "";
    $("cfg-branch").value = res.config.branch || "main";
    $("cfg-path").value = res.config.path || "snapshots/quetta-tabs.enc.json";
    $("cfg-token").placeholder = res.config.hasToken ? S.secretSavedHint : "";
    $("cfg-passphrase").placeholder = res.config.hasPassphrase ? S.secretSavedHint : "";
  }
}

$("settings-form").addEventListener("submit", async e => {
  e.preventDefault();
  showError("");
  setBusy(true);
  $("settings-notice").textContent = S.syncingText;
  try {
    const saveRes = await chrome.runtime.sendMessage({
      type: "saveConfig",
      config: {
        owner: $("cfg-owner").value,
        repo: $("cfg-repo").value,
        branch: $("cfg-branch").value,
        path: $("cfg-path").value,
        token: $("cfg-token").value,
        passphrase: $("cfg-passphrase").value
      }
    });
    if (!saveRes?.ok) throw new Error(saveRes?.error || S.workerFallback);
    $("cfg-token").value = "";
    $("cfg-passphrase").value = "";
    const pullRes = await chrome.runtime.sendMessage({ type: "pullNow", force: true });
    await loadConfig();
    if (!pullRes?.ok) {
      showError(pullRes?.error || S.badgeError);
      $("settings-notice").textContent = S.noticeSavedWithError + (pullRes?.error || S.badgeError);
    } else {
      $("settings-notice").textContent = S.noticeSaved;
    }
  } catch (err) {
    const msg = String(err?.message || err);
    showError(msg);
    $("settings-notice").textContent = "";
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
  showError("");
  try {
    const res = await chrome.runtime.sendMessage({ type: "clearData" });
    if (!res?.ok) throw new Error(res?.error || S.workerFallback);
    $("cfg-owner").value = "";
    $("cfg-repo").value = "";
    $("cfg-branch").value = "main";
    $("cfg-path").value = "snapshots/quetta-tabs.enc.json";
    $("cfg-token").value = "";
    $("cfg-passphrase").value = "";
    $("cfg-token").placeholder = "";
    $("cfg-passphrase").placeholder = "";
    $("settings-notice").textContent = S.noticeCleared;
  } catch (err) {
    showError(String(err?.message || err));
  } finally {
    setBusy(false);
  }
});

hydrate();
loadConfig().catch(err => showError(String(err?.message || err)));
