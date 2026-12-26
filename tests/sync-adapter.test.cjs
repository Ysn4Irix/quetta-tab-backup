const assert = require("node:assert/strict");
const cryptoMod = require("../companion/shared/crypto.js");
const schema = require("../companion/shared/schema.js");
const { createGitHubRepoAdapter } = require("../companion/shared/adapters/github-repo.js");

function makeHeaders(map = {}) {
  const lower = Object.fromEntries(Object.entries(map).map(([k, v]) => [k.toLowerCase(), String(v)]));
  return { get: name => lower[String(name).toLowerCase()] ?? null };
}

(async () => {
  const baseCfg = {
    owner: "Ysn4Irix",
    repo: "quetta-tabs-private",
    branch: "main",
    path: "snapshots/quetta-tabs.enc.json",
    token: "github_pat_fake_123456"
  };
  const validEnv = await cryptoMod.encryptSnapshot(
    { schemaVersion: 1, snapshotId: "s1", deviceLabel: "Phone", createdAt: "2026-12-26T21:00:00Z", trigger: "manual", returnedTabs: 1, missingUrlCount: 0, tabs: [{ url: "https://example.com/", title: "Ex", active: true, pinned: false, windowId: 1 }] },
    "passphrase-long-enough",
    { iterations: 100000 }
  );

  // Download 200, 304, 404.
  const calls = [];
  const adapter = createGitHubRepoAdapter(baseCfg, {
    fetchImpl: async (url, init) => {
      calls.push({ url, init });
      if (init.headers["If-None-Match"] === '"etag-1"') {
        return { ok: false, status: 304, headers: makeHeaders({ etag: '"etag-1"' }) };
      }
      if (calls.length === 1) {
        return {
          ok: true,
          status: 200,
          headers: makeHeaders({ etag: '"etag-1"' }),
          json: async () => ({
            sha: "sha-1",
            content: cryptoMod.utf8ToBase64(JSON.stringify(validEnv)).replace(/(.{20})/g, "$1\n")
          })
        };
      }
      return { ok: false, status: 404, headers: makeHeaders() };
    }
  });

  const got = await adapter.download();
  assert.equal(got.status, "ok");
  assert.equal(got.sha, "sha-1");
  assert.equal(got.etag, '"etag-1"');
  assert.equal(got.envelope.ciphertext, validEnv.ciphertext);
  assert.equal(calls[0].init.headers.Authorization, "Bearer " + baseCfg.token);

  const unchanged = await adapter.download({ etag: '"etag-1"' });
  assert.equal(unchanged.status, "not_modified");

  const missing = await adapter.download();
  assert.equal(missing.status, "not_found");

  // Upload 409 conflict retries once with freshly fetched SHA.
  let putCount = 0;
  const conflictAdapter = createGitHubRepoAdapter(baseCfg, {
    fetchImpl: async (url, init) => {
      if (init.method === "PUT") {
        putCount += 1;
        const body = JSON.parse(init.body);
        if (putCount === 1) {
          assert.equal(body.sha, "stale-sha");
          return { ok: false, status: 409, headers: makeHeaders() };
        }
        assert.equal(body.sha, "fresh-sha");
        return {
          ok: true,
          status: 200,
          headers: makeHeaders({ etag: '"etag-2"' }),
          json: async () => ({ content: { sha: "new-sha-2" } })
        };
      }
      return {
        ok: true,
        status: 200,
        headers: makeHeaders({ etag: '"etag-fresh"' }),
        json: async () => ({
          sha: "fresh-sha",
          content: cryptoMod.utf8ToBase64(JSON.stringify(validEnv))
        })
      };
    }
  });
  const uploaded = await conflictAdapter.upload(validEnv, { sha: "stale-sha" });
  assert.equal(uploaded.status, "ok");
  assert.equal(uploaded.sha, "new-sha-2");
  assert.equal(putCount, 2);

  // Error statuses never leak the token.
  for (const [status, headers, match] of [
    [401, {}, /401/],
    [403, { "x-ratelimit-remaining": "0" }, /rate limit/],
    [403, {}, /Contents read\/write/],
    [429, {}, /429/],
    [500, {}, /500/]
  ]) {
    const errAdapter = createGitHubRepoAdapter(baseCfg, {
      fetchImpl: async () => ({ ok: false, status, headers: makeHeaders(headers) })
    });
    await assert.rejects(
      () => errAdapter.download(),
      err => {
        assert.match(err.message, match);
        assert.ok(!err.message.includes(baseCfg.token));
        return true;
      }
    );
  }

  // Timeout guard.
  const slowAdapter = createGitHubRepoAdapter(baseCfg, {
    timeoutMs: 30,
    fetchImpl: (_, init) =>
      new Promise((resolve, reject) => {
        init.signal.addEventListener("abort", () => {
          const e = new Error("Aborted");
          e.name = "AbortError";
          reject(e);
        });
      })
  });
  await assert.rejects(() => slowAdapter.download(), /timed out/);

  // Oversize payload guard (> 900 KB).
  const hugeEnv = { ...validEnv, ciphertext: cryptoMod.bytesToBase64(new Uint8Array(schema.MAX_ENVELOPE_BYTES)) };
  const neverFetchAdapter = createGitHubRepoAdapter(baseCfg, {
    fetchImpl: async () => { throw new Error("Should not call fetch for oversize payload"); }
  });
  await assert.rejects(() => neverFetchAdapter.upload(hugeEnv), /900 KB limit/);

  console.log("PASS: GitHub adapter 200/304/404, 409 conflict retry, auth/rate/server errors without token leak, timeout, oversize cap.");
})().catch(e => { console.error(e); process.exit(1); });
