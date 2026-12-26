(function (root) {
  "use strict";

  const API_ORIGIN = "https://api.github.com";
  const API_VERSION = "2022-11-28";
  const DEFAULT_TIMEOUT_MS = 15000;

  function getCrypto() {
    if (root.QuettaSyncCrypto) return root.QuettaSyncCrypto;
    if (typeof require === "function") return require("../crypto.js");
    throw new Error("QuettaSyncCrypto module not loaded.");
  }

  function getSchema() {
    if (root.QuettaSyncSchema) return root.QuettaSyncSchema;
    if (typeof require === "function") return require("../schema.js");
    throw new Error("QuettaSyncSchema module not loaded.");
  }

  function encodeRepoPath(relPath) {
    return relPath.split("/").map(encodeURIComponent).join("/");
  }

  function buildHeaders(token, extra = {}) {
    return {
      Authorization: "Bearer " + token,
      Accept: "application/vnd.github+json",
      "X-GitHub-Api-Version": API_VERSION,
      ...extra
    };
  }

  function statusError(status, responseHeaders) {
    if (status === 401) {
      return new Error("GitHub authentication failed (401). Check your personal access token.");
    }
    if (status === 403) {
      const remaining = responseHeaders?.get?.("x-ratelimit-remaining");
      if (remaining === "0") {
        return new Error("GitHub API rate limit reached (403). Try again later.");
      }
      return new Error("GitHub denied access (403). Ensure the token has Contents read/write access to this private repository.");
    }
    if (status === 429) {
      return new Error("GitHub rate limited this request (429). Try again later.");
    }
    if (status === 409) {
      return new Error("Sync conflict (409). Remote snapshot changed during upload.");
    }
    if (status === 422) {
      return new Error("GitHub rejected the request (422). Verify repository, branch, and file path.");
    }
    return new Error("GitHub API error (" + status + ").");
  }

  async function fetchWithTimeout(fetchImpl, url, init, timeoutMs) {
    const controller = typeof AbortController === "function" ? new AbortController() : null;
    let timer;
    try {
      const promise = fetchImpl(url, controller ? { ...init, signal: controller.signal } : init);
      if (!controller) return await promise;
      const timeoutPromise = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(new Error("Request to GitHub timed out."));
        }, timeoutMs);
      });
      return await Promise.race([promise, timeoutPromise]);
    } catch (err) {
      if (err?.name === "AbortError") {
        throw new Error("Request to GitHub timed out.");
      }
      throw new Error(err?.message || "Network request to GitHub failed.");
    } finally {
      if (timer) clearTimeout(timer);
    }
  }

  function createGitHubRepoAdapter(rawConfig, options = {}) {
    const schema = getSchema();
    const cryptoMod = getCrypto();
    const config = schema.validateGitHubConfig(rawConfig, { requirePassphrase: false });
    const fetchImpl = options.fetchImpl || root.fetch?.bind(root);
    const timeoutMs = Number.isFinite(options.timeoutMs) ? options.timeoutMs : DEFAULT_TIMEOUT_MS;
    if (typeof fetchImpl !== "function") {
      throw new Error("Fetch API is unavailable in this browser context.");
    }

    const baseUrl =
      API_ORIGIN +
      "/repos/" +
      encodeURIComponent(config.owner) +
      "/" +
      encodeURIComponent(config.repo) +
      "/contents/" +
      encodeRepoPath(config.path);

    async function download(opts = {}) {
      const headers = buildHeaders(
        config.token,
        opts.etag ? { "If-None-Match": opts.etag } : {}
      );
      const url = baseUrl + "?ref=" + encodeURIComponent(config.branch);
      const res = await fetchWithTimeout(fetchImpl, url, { method: "GET", headers }, timeoutMs);
      const etag = res.headers?.get?.("etag") || "";

      if (res.status === 304) {
        return { status: "not_modified", etag: etag || opts.etag || "" };
      }
      if (res.status === 404) {
        return { status: "not_found", etag: "" };
      }
      if (!res.ok) {
        throw statusError(res.status, res.headers);
      }
      const data = await res.json();
      if (!data || typeof data.content !== "string" || !data.content.trim()) {
        throw new Error("GitHub snapshot file is empty or exceeds the 1 MB inline Contents API limit.");
      }
      let envelope;
      try {
        const jsonText = cryptoMod.base64ToUtf8(data.content);
        envelope = JSON.parse(jsonText);
      } catch (_) {
        throw new Error("Remote snapshot file could not be parsed as JSON.");
      }
      cryptoMod.validateEnvelope(envelope);
      return {
        status: "ok",
        envelope,
        sha: typeof data.sha === "string" ? data.sha : "",
        etag
      };
    }

    async function putEnvelope(envelope, sha, message) {
      const serialized = JSON.stringify(envelope);
      const byteLen = schema.utf8ByteLength(serialized);
      if (byteLen > schema.MAX_ENVELOPE_BYTES) {
        throw new Error(
          "Encrypted snapshot exceeds " +
            Math.round(schema.MAX_ENVELOPE_BYTES / 1024) +
            " KB limit for GitHub Contents API."
        );
      }
      const body = {
        message: message || "sync: update encrypted tab snapshot",
        content: cryptoMod.utf8ToBase64(serialized),
        branch: config.branch,
        ...(sha ? { sha } : {})
      };
      const res = await fetchWithTimeout(
        fetchImpl,
        baseUrl,
        {
          method: "PUT",
          headers: buildHeaders(config.token, { "Content-Type": "application/json" }),
          body: JSON.stringify(body)
        },
        timeoutMs
      );
      if (res.status === 409) {
        return { conflict: true };
      }
      if (!res.ok) {
        throw statusError(res.status, res.headers);
      }
      const data = await res.json();
      const nextSha = typeof data?.content?.sha === "string" ? data.content.sha : "";
      const etag = res.headers?.get?.("etag") || "";
      return { conflict: false, status: "ok", sha: nextSha, etag };
    }

    async function upload(envelope, opts = {}) {
      cryptoMod.validateEnvelope(envelope);
      const first = await putEnvelope(envelope, opts.sha || "", opts.message);
      if (!first.conflict) return first;
      // Re-fetch latest SHA once on 409 conflict and retry with the same fresh snapshot.
      const latest = await download();
      const retrySha = latest.status === "ok" ? latest.sha : "";
      const second = await putEnvelope(envelope, retrySha, opts.message);
      if (second.conflict) {
        throw statusError(409);
      }
      return second;
    }

    return { download, upload, config };
  }

  const api = {
    API_ORIGIN,
    API_VERSION,
    DEFAULT_TIMEOUT_MS,
    createGitHubRepoAdapter
  };

  root.QuettaSyncGitHubAdapter = api;
  if (typeof module !== "undefined" && module.exports) {
    module.exports = api;
  }
})(typeof globalThis !== "undefined" ? globalThis : this);
