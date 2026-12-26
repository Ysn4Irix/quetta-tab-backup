const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const cryptoCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/crypto.js"), "utf8");
const schemaCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/schema.js"), "utf8");
const adapterCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/adapters/github-repo.js"), "utf8");
const workerCode = fs.readFileSync(
  path.resolve(__dirname, "../companion/android-sender/worker.js"),
  "utf8"
);

const event = () => ({
  listeners: [],
  addListener(fn) { this.listeners.push(fn); },
  emit(...args) { for (const fn of this.listeners) fn(...args); }
});

(async () => {
  const store = {};
  let now = Date.parse("2026-12-26T21:00:00.000Z");
  let idleState = "active";
  let uploads = [];
  let alarmCalls = 0;

  class Clock extends Date {
    constructor(...args) { super(...(args.length ? args : [now])); }
    static now() { return now; }
  }

  const tabs = [
    { url: "https://example.com/1", title: "One", active: true, pinned: false, windowId: 1 },
    { url: "https://example.org/2", title: "Two", active: false, pinned: true, windowId: 1 },
    { incognito: true, url: "https://secret.test/", title: "Private" },
    { url: "chrome-extension://sender/panel.html", title: "Self" }
  ];

  const chrome = {
    runtime: { id: "sender", getURL: () => "chrome-extension://sender/", onMessage: event() },
    storage: {
      local: {
        get: async keys => {
          const list = Array.isArray(keys) ? keys : [keys];
          return Object.fromEntries(list.map(k => [k, structuredClone(store[k])]));
        },
        set: async patch => { Object.assign(store, structuredClone(patch)); },
        remove: async keys => {
          for (const k of Array.isArray(keys) ? keys : [keys]) delete store[k];
        }
      }
    },
    tabs: { query: async () => tabs, onActivated: event() },
    windows: { onFocusChanged: event() },
    idle: {
      queryState: async () => idleState,
      setDetectionInterval: () => {},
      onStateChanged: event()
    },
    alarms: {
      create: async () => { alarmCalls += 1; throw new Error("Must not create alarms"); }
    }
  };

  const sandbox = {
    chrome,
    console,
    Date: Clock,
    crypto: globalThis.crypto,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    URL,
    setTimeout,
    clearTimeout,
    AbortController,
    fetch: async (url, init) => {
      if (init.method === "PUT") {
        const body = JSON.parse(init.body);
        const envelope = JSON.parse(sandbox.QuettaSyncCrypto.base64ToUtf8(body.content));
        uploads.push({ url, body, envelope });
        return {
          ok: true,
          status: 200,
          headers: { get: () => '"etag-u1"' },
          json: async () => ({ content: { sha: "sha-u" + uploads.length } })
        };
      }
      return { ok: false, status: 404, headers: { get: () => null } };
    },
    importScripts: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(cryptoCode, sandbox);
  vm.runInNewContext(schemaCode, sandbox);
  vm.runInNewContext(adapterCode, sandbox);
  vm.runInNewContext(workerCode, sandbox);

  const call = payload =>
    new Promise(resolve => chrome.runtime.onMessage.listeners[0](payload, { id: "sender" }, resolve));

  // Unconfigured state.
  let st = await call({ type: "getState" });
  assert.equal(st.configured, false);

  // Probe diagnostic.
  const probe = await call({ type: "probe" });
  assert.equal(probe.ok, true);
  assert.equal(probe.probe.tabsStatus, "ok");
  assert.equal(probe.probe.regularCount, 2);
  assert.equal(probe.probe.titleCount, 2);
  assert.equal(probe.probe.hasCrypto, true);
  assert.equal(probe.probe.idleState, "active");

  // Save config & verify secrets never returned in getState.
  const saved = await call({
    type: "saveConfig",
    config: {
      owner: "Ysn4Irix",
      repo: "tabs-private",
      branch: "main",
      path: "snapshots/quetta-tabs.enc.json",
      deviceLabel: "Test Phone",
      token: "TEST_TOKEN_sender_fixture",
      passphrase: "super-secret-passphrase",
      autoSyncEnabled: true,
      minIntervalMinutes: 60
    }
  });
  assert.equal(saved.ok, true);
  st = await call({ type: "getState" });
  assert.equal(st.configured, true);
  assert.equal(st.config.hasToken, true);
  assert.equal(st.config.hasPassphrase, true);
  assert.equal(st.config.token, undefined);
  assert.equal(st.config.passphrase, undefined);

  // Manual sync uploads encrypted snapshot without incognito/self URLs.
  const synced = await call({ type: "syncNow" });
  assert.equal(synced.ok, true, synced.error);
  assert.equal(uploads.length, 1);
  assert.ok(!JSON.stringify(uploads[0].envelope).includes("example.com"));
  const dec = await sandbox.QuettaSyncCrypto.decryptSnapshot(uploads[0].envelope, "super-secret-passphrase");
  assert.equal(dec.tabs.length, 2);
  assert.equal(dec.tabs[0].title, "One");

  // Activity within cooldown does NOT upload again.
  now += 10 * 60 * 1000;
  chrome.tabs.onActivated.emit({ tabId: 1 });
  await call({ type: "getState" });
  assert.equal(uploads.length, 1);

  // Activity past cooldown while locked is deferred.
  now += 60 * 60 * 1000;
  idleState = "locked";
  chrome.tabs.onActivated.emit({ tabId: 1 });
  await call({ type: "getState" });
  assert.equal(uploads.length, 1);

  // Activity past cooldown while active uploads once.
  idleState = "active";
  chrome.idle.onStateChanged.emit("active");
  await call({ type: "getState" });
  assert.equal(uploads.length, 2);
  assert.equal(uploads[1].body.sha, "sha-u1");

  // Clear credentials wipes storage.
  await call({ type: "clearData" });
  st = await call({ type: "getState" });
  assert.equal(st.configured, false);
  assert.equal(alarmCalls, 0);

  console.log("PASS: Android sender probe, secret isolation, E2EE manual upload, cooldown, locked deferral, wake auto-sync, clearData, no alarms.");
})().catch(e => { console.error(e); process.exit(1); });
