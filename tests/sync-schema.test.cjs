const assert = require("node:assert/strict");
const schema = require("../companion/shared/schema.js");

const ownOrigin = "chrome-extension://sender123/";
const rawTabs = [
  { url: "https://example.com/a", title: "Example\nA", active: true, pinned: false, windowId: 1 },
  { url: "https://example.com/a", title: "Duplicate A", active: false, pinned: false, windowId: 1 },
  { pendingUrl: "http://example.org/pending", title: "Pending", active: false, pinned: true, windowId: 2 },
  { incognito: true, url: "https://secret.example/", title: "Private" },
  { url: ownOrigin + "panel.html", title: "Self" },
  { url: "javascript:alert(1)", title: "Evil JS" },
  { url: "chrome://settings", title: "Internal" },
  { url: "", title: "Blank" },
  { title: "Missing URL" }
];

const snap = schema.buildSnapshot(rawTabs, {
  ownOrigin,
  deviceLabel: "Quetta Phone",
  trigger: "manual",
  createdAtMs: Date.parse("2026-12-26T20:55:00.000Z")
});

assert.equal(snap.schemaVersion, 1);
assert.equal(snap.returnedTabs, 7, "Excludes incognito and ownOrigin only");
assert.equal(snap.tabs.length, 3, "Keeps valid http/https including duplicates and pendingUrl");
assert.equal(snap.missingUrlCount, 4, "Counts blank, missing, internal, and javascript: URLs");
assert.equal(snap.tabs[0].title, "Example A", "Strips CR/LF from titles");
assert.equal(snap.tabs[1].url, "https://example.com/a", "Preserves duplicate URLs");
assert.equal(snap.tabs[2].url, "http://example.org/pending");

// validateSnapshot strips injected non-http(s) URLs.
const validated = schema.validateSnapshot({
  ...snap,
  tabs: [...snap.tabs, { url: "javascript:alert(2)", title: "Injected" }, { url: "data:text/html,<script>", title: "Data" }]
});
assert.equal(validated.tabs.length, 3);

// Snapshot diff.
const diff = schema.diffSnapshots(
  { tabs: [{ url: "https://a.test/" }, { url: "https://b.test/" }] },
  { tabs: [{ url: "https://b.test/" }, { url: "https://c.test/" }] }
);
assert.deepEqual(diff.added, ["https://a.test/"]);
assert.deepEqual(diff.removed, ["https://c.test/"]);

// Bookmarks HTML escapes hostile characters safely.
const html = schema.encodeBookmarksHtml({
  ...snap,
  deviceLabel: '<img src=x onerror=1>',
  tabs: [{ url: "https://example.com/?a=1&b=2", title: '<script>alert("x")</script>', active: false, pinned: false, windowId: 1 }]
});
assert.ok(!html.includes("<script>"));
assert.ok(!html.includes("<img "));
assert.ok(html.includes("&lt;script&gt;alert(&quot;x&quot;)&lt;/script&gt;"));
assert.ok(html.includes("https://example.com/?a=1&amp;b=2"));

const txt = schema.encodePlainText(snap);
assert.ok(txt.includes("https://example.com/a\n"));
assert.ok(txt.includes("https://example.org/pending".replace("https", "http")));

// Config validation blocks path traversal and bad repo/branch names.
const okCfg = schema.validateGitHubConfig({
  owner: "Ysn4Irix",
  repo: "tab-sync-private",
  branch: "main",
  path: "snapshots/phone.enc.json",
  token: "ghp_test",
  passphrase: "strong-password"
});
assert.equal(okCfg.path, "snapshots/phone.enc.json");

assert.throws(() => schema.validateGitHubConfig({ ...okCfg, owner: "bad/owner" }), /owner/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, repo: ".." }), /repository/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, branch: "main..evil" }), /branch/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, path: "../secret.json" }), /relative \.json/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, path: "/abs/path.json" }), /relative \.json/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, path: "snapshots/file.txt" }), /relative \.json/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, token: "" }), /token/);
assert.throws(() => schema.validateGitHubConfig({ ...okCfg, passphrase: "123" }), /8 characters/);

console.log("PASS: snapshot filtering, duplicate preservation, URL allowlist, diff, HTML/TXT export escaping, config validation.");
