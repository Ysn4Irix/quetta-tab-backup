"use strict";
if (typeof importScripts === "function") {
  importScripts("shared/crypto.js", "shared/schema.js", "shared/adapters/github-repo.js");
}

const CONFIG_KEY = "syncConfig";
const STATE_KEY = "syncState";
const ERROR_RETRY_MS = 60 * 1000;
const ownOrigin = chrome.runtime.getURL("");

let work = Promise.resolve();
function serial(job) {
  const result = work.then(job, job);
  work = result.catch(() => {});
  return result;
}

function errMsg(err) {
  return String(err?.message || err);
}

async function getConfig() {
  const data = await chrome.storage.local.get(CONFIG_KEY);
  return data[CONFIG_KEY] || null;
}

async function getState() {
  const data = await chrome.storage.local.get(STATE_KEY);
  return data[STATE_KEY] || { status: "idle" };
}

async function setState(patch) {
  const prev = await getState();
  const next = { ...prev, ...patch };
  await chrome.storage.local.set({ [STATE_KEY]: next });
  return next;
}

async function getIdleState() {
  if (!chrome.idle?.queryState) return "unavailable";
  let timer;
  try {
    const value = await Promise.race([
      chrome.idle.queryState(60),
      new Promise(resolve => { timer = setTimeout(() => resolve("unavailable"), 1500); })
    ]);
    return ["active", "idle", "locked"].includes(value) ? value : "unavailable";
  } catch (_) {
    return "unavailable";
  } finally {
    clearTimeout(timer);
  }
}

async function runSync(trigger, isAuto) {
  const rawConfig = await getConfig();
  if (!rawConfig) {
    if (isAuto) return null;
    throw new Error("Configure GitHub repository, token, and passphrase first.");
  }
  const config = globalThis.QuettaSyncSchema.validateGitHubConfig(rawConfig);
  const state = await getState();
  const now = Date.now();

  if (isAuto) {
    if (!config.autoSyncEnabled) return null;
    if (Number.isFinite(state.lastSyncAt) && now - state.lastSyncAt < config.minIntervalMinutes * 60 * 1000) {
      return null;
    }
    if (state.status === "error" && Number.isFinite(state.lastAttemptAt) && now - state.lastAttemptAt < ERROR_RETRY_MS) {
      return null;
    }
    const idleState = await getIdleState();
    if (idleState === "idle" || idleState === "locked") {
      await setState({ lastSignal: trigger, idleState });
      return null;
    }
    await setState({ lastSignal: trigger, idleState });
  }

  await setState({ status: "syncing", lastAttemptAt: now, lastTrigger: trigger, lastError: "" });
  try {
    if (!chrome.tabs?.query) throw new Error("Tabs API unavailable.");
    const rawTabs = await chrome.tabs.query({});
    const snapshot = globalThis.QuettaSyncSchema.buildSnapshot(rawTabs, {
      ownOrigin,
      deviceLabel: config.deviceLabel,
      trigger,
      createdAtMs: now
    });
    if (!snapshot.tabs.length) {
      throw new Error("No readable http/https tab URLs found; nothing uploaded.");
    }
    const envelope = await globalThis.QuettaSyncCrypto.encryptSnapshot(snapshot, config.passphrase);
    const adapter = globalThis.QuettaSyncGitHubAdapter.createGitHubRepoAdapter(config);
    const uploaded = await adapter.upload(envelope, {
      sha: state.lastSha || "",
      message: "sync: update encrypted tab snapshot (" + snapshot.deviceLabel + ")"
    });
    return await setState({
      status: "ok",
      lastSyncAt: Date.now(),
      lastSha: uploaded.sha || "",
      lastTabCount: snapshot.tabs.length,
      lastReturnedTabs: snapshot.returnedTabs,
      lastMissing: snapshot.missingUrlCount,
      lastError: "",
      lastSignal: trigger
    });
  } catch (err) {
    return await setState({
      status: "error",
      lastError: errMsg(err)
    });
  }
}

async function runProbe() {
  const idleState = await getIdleState();
  const hasCrypto = Boolean(globalThis.crypto && globalThis.crypto.subtle);
  let tabsStatus = "unavailable";
  let regularCount = 0;
  let titleCount = 0;
  try {
    if (chrome.tabs?.query) {
      const rawTabs = await chrome.tabs.query({});
      if (Array.isArray(rawTabs)) {
        const regular = rawTabs.filter(t => t && !t.incognito && !String(t.url || t.pendingUrl || "").startsWith(ownOrigin));
        regularCount = regular.length;
        titleCount = regular.filter(t => String(t.title || "").trim().length > 0).length;
        tabsStatus = "ok";
      } else {
        tabsStatus = "invalid";
      }
    }
  } catch (_) {
    tabsStatus = "error";
  }
  return {
    checkedAt: Date.now(),
    tabsStatus,
    regularCount,
    titleCount,
    hasCrypto,
    idleState
  };
}

function handleActivity(signal) {
  serial(() => runSync(signal, true)).catch(console.error);
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !request?.type) return false;
  serial(async () => {
    if (request.type === "getState") {
      const config = await getConfig();
      const state = await getState();
      return {
        ok: true,
        configured: Boolean(config),
        config: config
          ? {
              owner: config.owner,
              repo: config.repo,
              branch: config.branch,
              path: config.path,
              deviceLabel: config.deviceLabel,
              autoSyncEnabled: config.autoSyncEnabled,
              minIntervalMinutes: config.minIntervalMinutes,
              hasToken: Boolean(config.token),
              hasPassphrase: Boolean(config.passphrase)
            }
          : null,
        state
      };
    }
    if (request.type === "saveConfig") {
      const existing = (await getConfig()) || {};
      const incoming = request.config || {};
      const merged = {
        ...existing,
        ...incoming,
        token: incoming.token ? String(incoming.token).trim() : existing.token || "",
        passphrase: incoming.passphrase ? String(incoming.passphrase) : existing.passphrase || ""
      };
      const validated = globalThis.QuettaSyncSchema.validateGitHubConfig(merged);
      await chrome.storage.local.set({ [CONFIG_KEY]: validated });
      // Reset cached SHA when target repository/path/branch changes.
      if (
        existing.owner !== validated.owner ||
        existing.repo !== validated.repo ||
        existing.branch !== validated.branch ||
        existing.path !== validated.path
      ) {
        await setState({ lastSha: "" });
      }
      return { ok: true };
    }
    if (request.type === "syncNow") {
      const state = await runSync("manual", false);
      return { ok: state?.status === "ok", state, error: state?.lastError || "" };
    }
    if (request.type === "probe") {
      return { ok: true, probe: await runProbe() };
    }
    if (request.type === "clearData") {
      await chrome.storage.local.remove([CONFIG_KEY, STATE_KEY]);
      return { ok: true };
    }
    return { ok: false, error: "Unknown action." };
  }).then(respond, err => respond({ ok: false, error: errMsg(err) }));
  return true;
});

try {
  chrome.idle?.onStateChanged?.addListener(state => {
    if (state === "active") handleActivity("device active");
  });
  chrome.idle?.setDetectionInterval?.(30);
} catch (_) {
  // Some Android Chromium forks expose the namespace without full methods.
}
chrome.tabs?.onActivated?.addListener(() => handleActivity("tab activated"));
chrome.windows?.onFocusChanged?.addListener(windowId => {
  if (windowId >= 0) handleActivity("browser focused");
});
