"use strict";
if (typeof importScripts === "function") {
  importScripts("shared/crypto.js", "shared/schema.js", "shared/adapters/github-repo.js");
}

const CONFIG_KEY = "viewerConfig";
const CACHE_KEY = "viewerCache";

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

async function getCache() {
  const data = await chrome.storage.local.get(CACHE_KEY);
  return data[CACHE_KEY] || { status: "idle" };
}

async function setCache(next) {
  await chrome.storage.local.set({ [CACHE_KEY]: next });
  return next;
}

function publicConfig(config) {
  if (!config) return null;
  return {
    owner: config.owner,
    repo: config.repo,
    branch: config.branch,
    path: config.path,
    hasToken: Boolean(config.token),
    hasPassphrase: Boolean(config.passphrase)
  };
}

async function runPull(force) {
  const rawConfig = await getConfig();
  if (!rawConfig) {
    throw new Error("Configure your private GitHub repository, token, and passphrase in Settings.");
  }
  const config = globalThis.QuettaSyncSchema.validateGitHubConfig(rawConfig);
  const prevCache = await getCache();
  try {
    const adapter = globalThis.QuettaSyncGitHubAdapter.createGitHubRepoAdapter(config);
    const res = await adapter.download({
      etag: !force && prevCache.currentSnapshot ? prevCache.etag : ""
    });

    if (res.status === "not_modified" && prevCache.currentSnapshot) {
      return await setCache({
        ...prevCache,
        status: "ok",
        lastPullAt: Date.now(),
        lastError: "",
        etag: res.etag || prevCache.etag
      });
    }

    if (res.status === "not_found") {
      return await setCache({
        status: "empty",
        lastPullAt: Date.now(),
        lastError: "",
        etag: "",
        sha: "",
        currentSnapshot: null,
        previousSnapshot: prevCache.previousSnapshot || null,
        diff: { added: [], removed: [] }
      });
    }

    const decrypted = await globalThis.QuettaSyncCrypto.decryptSnapshot(res.envelope, config.passphrase);
    const safeSnapshot = globalThis.QuettaSyncSchema.validateSnapshot(decrypted);
    const isNewSnapshot =
      !prevCache.currentSnapshot ||
      prevCache.currentSnapshot.snapshotId !== safeSnapshot.snapshotId ||
      prevCache.currentSnapshot.createdAt !== safeSnapshot.createdAt;
    const previousSnapshot = isNewSnapshot
      ? prevCache.currentSnapshot || null
      : prevCache.previousSnapshot || null;
    const diff = previousSnapshot
      ? globalThis.QuettaSyncSchema.diffSnapshots(safeSnapshot, previousSnapshot)
      : { added: [], removed: [] };

    return await setCache({
      status: "ok",
      lastPullAt: Date.now(),
      lastError: "",
      etag: res.etag || "",
      sha: res.sha || "",
      currentSnapshot: safeSnapshot,
      previousSnapshot,
      diff
    });
  } catch (err) {
    return await setCache({
      ...prevCache,
      status: "error",
      lastPullAt: Date.now(),
      lastError: errMsg(err)
    });
  }
}

chrome.runtime.onMessage.addListener((request, sender, respond) => {
  if (sender.id !== chrome.runtime.id || !request?.type) return false;
  serial(async () => {
    if (request.type === "getState") {
      const config = await getConfig();
      const cache = await getCache();
      return {
        ok: true,
        configured: Boolean(config),
        config: publicConfig(config),
        cache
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
      // Clear cached ETag so the next pull verifies against the updated settings/passphrase.
      const prevCache = await getCache();
      await setCache({
        ...prevCache,
        etag: "",
        ...(existing.owner !== validated.owner ||
        existing.repo !== validated.repo ||
        existing.branch !== validated.branch ||
        existing.path !== validated.path
          ? { currentSnapshot: null, previousSnapshot: null, sha: "", diff: { added: [], removed: [] }, status: "idle" }
          : {})
      });
      return { ok: true };
    }
    if (request.type === "pullNow") {
      const cache = await runPull(Boolean(request.force));
      return { ok: cache.status !== "error", cache, error: cache.lastError || "" };
    }
    if (request.type === "clearData") {
      await chrome.storage.local.remove([CONFIG_KEY, CACHE_KEY]);
      return { ok: true };
    }
    return { ok: false, error: "Unknown action." };
  }).then(respond, err => respond({ ok: false, error: errMsg(err) }));
  return true;
});
