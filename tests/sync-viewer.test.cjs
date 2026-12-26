const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");

const cryptoCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/crypto.js"), "utf8");
const schemaCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/schema.js"), "utf8");
const adapterCode = fs.readFileSync(path.resolve(__dirname, "../companion/shared/adapters/github-repo.js"), "utf8");
const bgCode = fs.readFileSync(path.resolve(__dirname, "../companion/pc-viewer/background.js"), "utf8");

(async () => {
  const store = {};
  const chrome = {
    runtime: { id: "viewer", onMessage: { listeners: [], addListener(fn) { this.listeners.push(fn); } } },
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
    }
  };

  let remoteMode = "snap1";
  const realCrypto = require("../companion/shared/crypto.js");
  const snap1 = {
    schemaVersion: 1,
    snapshotId: "snap-1",
    deviceLabel: "Quetta Phone",
    createdAt: "2026-12-26T21:00:00.000Z",
    trigger: "manual",
    returnedTabs: 1,
    missingUrlCount: 0,
    tabs: [{ url: "https://example.com/a", title: "Alpha", active: true, pinned: false, windowId: 1 }]
  };
  const snap2 = {
    ...snap1,
    snapshotId: "snap-2",
    createdAt: "2026-12-26T21:10:00.000Z",
    returnedTabs: 2,
    tabs: [
      snap1.tabs[0],
      { url: "https://example.org/b", title: "Beta", active: false, pinned: true, windowId: 1 }
    ]
  };
  const env1 = await realCrypto.encryptSnapshot(snap1, "viewer-passphrase-1", { iterations: 100000 });
  const env2 = await realCrypto.encryptSnapshot(snap2, "viewer-passphrase-1", { iterations: 100000 });

  const sandbox = {
    chrome,
    console,
    Date,
    crypto: globalThis.crypto,
    TextEncoder,
    TextDecoder,
    btoa,
    atob,
    URL,
    setTimeout,
    clearTimeout,
    AbortController,
    fetch: async (_url, init) => {
      if (remoteMode === "404") return { ok: false, status: 404, headers: { get: () => null } };
      if (remoteMode === "snap1" && init.headers["If-None-Match"] === '"etag-1"') {
        return { ok: false, status: 304, headers: { get: () => '"etag-1"' } };
      }
      const chosen = remoteMode === "snap2" ? env2 : env1;
      const etag = remoteMode === "snap2" ? '"etag-2"' : '"etag-1"';
      return {
        ok: true,
        status: 200,
        headers: { get: name => (name.toLowerCase() === "etag" ? etag : null) },
        json: async () => ({
          sha: remoteMode === "snap2" ? "sha-2" : "sha-1",
          content: realCrypto.utf8ToBase64(JSON.stringify(chosen))
        })
      };
    },
    importScripts: () => {}
  };
  sandbox.globalThis = sandbox;
  vm.runInNewContext(cryptoCode, sandbox);
  vm.runInNewContext(schemaCode, sandbox);
  vm.runInNewContext(adapterCode, sandbox);
  vm.runInNewContext(bgCode, sandbox);

  const call = msg =>
    new Promise(resolve => chrome.runtime.onMessage.listeners[0](msg, { id: "viewer" }, resolve));

  await call({
    type: "saveConfig",
    config: {
      owner: "Ysn4Irix",
      repo: "tabs-private",
      branch: "main",
      path: "snapshots/quetta-tabs.enc.json",
      token: "TEST_TOKEN_viewer_fixture",
      passphrase: "viewer-passphrase-1"
    }
  });

  // Ensure secrets never leak through getState.
  let st = await call({ type: "getState" });
  assert.equal(st.config.hasToken, true);
  assert.equal(st.config.token, undefined);
  assert.equal(st.config.passphrase, undefined);

  // Pull snap1.
  let pulled = await call({ type: "pullNow" });
  assert.equal(pulled.ok, true, pulled.error);
  assert.equal(pulled.cache.currentSnapshot.tabs.length, 1);
  assert.equal(pulled.cache.etag, '"etag-1"');

  // Conditional 304 preserves snapshot.
  pulled = await call({ type: "pullNow" });
  assert.equal(pulled.ok, true);
  assert.equal(pulled.cache.currentSnapshot.snapshotId, "snap-1");

  // Pull snap2 computes diff (+1 added).
  remoteMode = "snap2";
  pulled = await call({ type: "pullNow" });
  assert.equal(pulled.ok, true);
  assert.equal(pulled.cache.currentSnapshot.tabs.length, 2);
  assert.deepEqual([...pulled.cache.diff.added], ["https://example.org/b"]);
  assert.deepEqual([...pulled.cache.diff.removed], []);

  // Wrong passphrase fails without crashing or dropping cached snapshot.
  await call({ type: "saveConfig", config: { passphrase: "wrong-passphrase-999" } });
  pulled = await call({ type: "pullNow", force: true });
  assert.equal(pulled.ok, false);
  assert.match(pulled.error, /Wrong passphrase/);
  assert.equal(pulled.cache.currentSnapshot.snapshotId, "snap-2");

  // 404 transitions cleanly to empty state.
  await call({ type: "saveConfig", config: { passphrase: "viewer-passphrase-1" } });
  remoteMode = "404";
  pulled = await call({ type: "pullNow", force: true });
  assert.equal(pulled.ok, true);
  assert.equal(pulled.cache.status, "empty");

  // clearData removes credentials and cache.
  await call({ type: "clearData" });
  st = await call({ type: "getState" });
  assert.equal(st.configured, false);

  console.log("PASS: PC viewer secret isolation, pull/decrypt, 304 cache, diff, wrong-passphrase handling, 404 empty state, clearData.");
})().catch(e => { console.error(e); process.exit(1); });
