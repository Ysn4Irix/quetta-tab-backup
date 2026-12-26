(function (root) {
  "use strict";

  const SCHEMA_VERSION = 1;
  const MAX_ENVELOPE_BYTES = 900 * 1024;
  const MAX_TITLE_LENGTH = 512;
  const MAX_DEVICE_LABEL_LENGTH = 64;
  const DEFAULT_BRANCH = "main";
  const DEFAULT_PATH = "snapshots/quetta-tabs.enc.json";
  const SAFE_REPO_PART = /^[A-Za-z0-9_.-]+$/;
  const SAFE_BRANCH_RE = /^[A-Za-z0-9._/-]+$/;
  const SAFE_PATH_SEGMENT = /^[A-Za-z0-9._-]+$/;

  const encoder = new TextEncoder();

  function utf8ByteLength(text) {
    return encoder.encode(String(text)).length;
  }

  function cleanSingleLine(value, maxLen) {
    const str = String(value ?? "").replace(/[\r\n]+/g, " ").trim();
    return maxLen ? str.slice(0, maxLen) : str;
  }

  function safeWebUrl(raw) {
    if (typeof raw !== "string") return "";
    const trimmed = raw.replace(/[\r\n]+/g, "").trim();
    if (!trimmed) return "";
    try {
      const parsed = new URL(trimmed);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") return "";
      return parsed.href;
    } catch (_) {
      return "";
    }
  }

  function extractHostname(rawUrl) {
    const href = safeWebUrl(rawUrl);
    if (!href) return "";
    try {
      return new URL(href).hostname.toLowerCase();
    } catch (_) {
      return "";
    }
  }

  function generateSnapshotId(startedAtMs) {
    if (root.crypto && typeof root.crypto.randomUUID === "function") {
      return root.crypto.randomUUID();
    }
    return "snap-" + String(startedAtMs) + "-" + Math.random().toString(16).slice(2, 10);
  }

  function buildSnapshot(rawTabs, options = {}) {
    if (!Array.isArray(rawTabs)) {
      throw new Error("Tabs API returned an invalid result.");
    }
    const ownOrigin = typeof options.ownOrigin === "string" ? options.ownOrigin : "";
    const startedAtMs = Number.isFinite(options.createdAtMs) ? options.createdAtMs : Date.now();
    const regularTabs = rawTabs.filter(t => {
      if (!t || t.incognito) return false;
      const candidate = String(t.url || t.pendingUrl || "").trim();
      if (ownOrigin && candidate.startsWith(ownOrigin)) return false;
      return true;
    });

    const tabs = [];
    let missingUrlCount = 0;
    for (const tab of regularTabs) {
      const rawUrl = String(tab.url || tab.pendingUrl || "").replace(/[\r\n]+/g, "").trim();
      if (!rawUrl) {
        missingUrlCount += 1;
        continue;
      }
      const allowedUrl = safeWebUrl(rawUrl);
      if (!allowedUrl) {
        // Non-http(s) internal URLs are counted as unreadable/omitted from sync.
        missingUrlCount += 1;
        continue;
      }
      const title = cleanSingleLine(tab.title, MAX_TITLE_LENGTH);
      tabs.push({
        url: allowedUrl,
        title,
        active: Boolean(tab.active),
        pinned: Boolean(tab.pinned),
        windowId: Number.isInteger(tab.windowId) ? tab.windowId : null
      });
    }

    return {
      schemaVersion: SCHEMA_VERSION,
      snapshotId: generateSnapshotId(startedAtMs),
      deviceLabel: cleanSingleLine(options.deviceLabel || "Quetta Android", MAX_DEVICE_LABEL_LENGTH),
      createdAt: new Date(startedAtMs).toISOString(),
      trigger: cleanSingleLine(options.trigger || "manual", 48),
      returnedTabs: regularTabs.length,
      missingUrlCount,
      tabs
    };
  }

  function validateSnapshot(snapshot) {
    if (!snapshot || typeof snapshot !== "object" || Array.isArray(snapshot)) {
      throw new Error("Snapshot must be an object.");
    }
    if (snapshot.schemaVersion !== SCHEMA_VERSION) {
      throw new Error("Unsupported snapshot schema version.");
    }
    if (!Array.isArray(snapshot.tabs)) {
      throw new Error("Snapshot tabs field must be an array.");
    }
    const safeTabs = [];
    for (const entry of snapshot.tabs) {
      if (!entry || typeof entry !== "object") continue;
      const url = safeWebUrl(entry.url);
      if (!url) continue;
      safeTabs.push({
        url,
        title: cleanSingleLine(entry.title, MAX_TITLE_LENGTH),
        active: Boolean(entry.active),
        pinned: Boolean(entry.pinned),
        windowId: Number.isInteger(entry.windowId) ? entry.windowId : null
      });
    }
    return {
      schemaVersion: SCHEMA_VERSION,
      snapshotId: cleanSingleLine(snapshot.snapshotId, 80),
      deviceLabel: cleanSingleLine(snapshot.deviceLabel || "Quetta Android", MAX_DEVICE_LABEL_LENGTH),
      createdAt: cleanSingleLine(snapshot.createdAt, 40),
      trigger: cleanSingleLine(snapshot.trigger || "unknown", 48),
      returnedTabs: Number.isInteger(snapshot.returnedTabs) && snapshot.returnedTabs >= 0 ? snapshot.returnedTabs : safeTabs.length,
      missingUrlCount: Number.isInteger(snapshot.missingUrlCount) && snapshot.missingUrlCount >= 0 ? snapshot.missingUrlCount : 0,
      tabs: safeTabs
    };
  }

  function diffSnapshots(current, previous) {
    const curSet = new Set((current?.tabs || []).map(t => t.url));
    const prevSet = new Set((previous?.tabs || []).map(t => t.url));
    const added = [];
    const removed = [];
    for (const url of curSet) {
      if (!prevSet.has(url)) added.push(url);
    }
    for (const url of prevSet) {
      if (!curSet.has(url)) removed.push(url);
    }
    return { added, removed };
  }

  function validateGitHubConfig(input, options = {}) {
    const requirePassphrase = options.requirePassphrase !== false;
    const cfg = input && typeof input === "object" ? input : {};
    const owner = String(cfg.owner || "").trim();
    const repo = String(cfg.repo || "").trim();
    const branch = String(cfg.branch || DEFAULT_BRANCH).trim();
    const filePath = String(cfg.path || DEFAULT_PATH).trim();
    const token = String(cfg.token || "").trim();
    const passphrase = typeof cfg.passphrase === "string" ? cfg.passphrase : "";
    const deviceLabel = cleanSingleLine(cfg.deviceLabel || "Quetta Android", MAX_DEVICE_LABEL_LENGTH);
    const autoSyncEnabled = Boolean(cfg.autoSyncEnabled);
    const minIntervalMinutes = Number.isFinite(Number(cfg.minIntervalMinutes))
      ? Math.max(5, Math.min(1440, Math.round(Number(cfg.minIntervalMinutes))))
      : 60;

    if (!SAFE_REPO_PART.test(owner) || owner === "." || owner === "..") {
      throw new Error("Enter a valid GitHub owner/username.");
    }
    if (!SAFE_REPO_PART.test(repo) || repo === "." || repo === "..") {
      throw new Error("Enter a valid GitHub repository name.");
    }
    if (
      !branch ||
      branch.startsWith("/") ||
      branch.endsWith("/") ||
      branch.includes("..") ||
      branch.includes("//") ||
      !SAFE_BRANCH_RE.test(branch)
    ) {
      throw new Error("Enter a valid branch name (for example main).");
    }
    const segments = filePath.split("/");
    if (
      !filePath ||
      filePath.startsWith("/") ||
      filePath.endsWith("/") ||
      !filePath.toLowerCase().endsWith(".json") ||
      segments.some(seg => !seg || seg === "." || seg === ".." || !SAFE_PATH_SEGMENT.test(seg))
    ) {
      throw new Error("Enter a safe relative .json file path (for example snapshots/quetta-tabs.enc.json).");
    }
    if (!token) {
      throw new Error("Enter a GitHub fine-grained personal access token.");
    }
    if (requirePassphrase && passphrase.length < 8) {
      throw new Error("Enter an encryption passphrase of at least 8 characters.");
    }

    return {
      owner,
      repo,
      branch,
      path: filePath,
      token,
      passphrase,
      deviceLabel,
      autoSyncEnabled,
      minIntervalMinutes
    };
  }

  function escapeHtml(text) {
    return String(text ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function encodeBookmarksHtml(snapshot) {
    const safe = validateSnapshot(snapshot);
    const epoch = Math.floor((Date.parse(safe.createdAt) || Date.now()) / 1000);
    const heading = escapeHtml(safe.deviceLabel + " (" + safe.createdAt + ")");
    const items = safe.tabs.map(tab => {
      const label = escapeHtml(tab.title || extractHostname(tab.url) || tab.url);
      const href = escapeHtml(tab.url);
      return `        <DT><A HREF="${href}" ADD_DATE="${epoch}">${label}</A>`;
    });
    return [
      "<!DOCTYPE NETSCAPE-Bookmark-file-1>",
      '<META HTTP-EQUIV="Content-Type" CONTENT="text/html; charset=UTF-8">',
      "<TITLE>Bookmarks</TITLE>",
      "<H1>Bookmarks</H1>",
      "<DL><p>",
      `    <DT><H3 ADD_DATE="${epoch}">${heading}</H3>`,
      "    <DL><p>",
      ...items,
      "    </DL><p>",
      "</DL><p>",
      ""
    ].join("\n");
  }

  function encodePlainText(snapshot) {
    const safe = validateSnapshot(snapshot);
    const lines = [
      "# Quetta Synced Tabs (" + safe.createdAt + ")",
      "# Device: " + safe.deviceLabel,
      "# Trigger: " + safe.trigger,
      "# Readable URLs: " + safe.tabs.length + " of " + safe.returnedTabs + " regular tabs",
      ...safe.tabs.map(t => t.url)
    ];
    return lines.join("\n") + "\n";
  }

  const api = {
    SCHEMA_VERSION,
    MAX_ENVELOPE_BYTES,
    MAX_TITLE_LENGTH,
    MAX_DEVICE_LABEL_LENGTH,
    DEFAULT_BRANCH,
    DEFAULT_PATH,
    utf8ByteLength,
    cleanSingleLine,
    safeWebUrl,
    extractHostname,
    buildSnapshot,
    validateSnapshot,
    diffSnapshots,
    validateGitHubConfig,
    escapeHtml,
    encodeBookmarksHtml,
    encodePlainText
  };

  root.QuettaSyncSchema = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
