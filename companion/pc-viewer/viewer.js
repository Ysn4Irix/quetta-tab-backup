"use strict";
const S = globalThis.VIEWER_STRINGS;
const Schema = globalThis.QuettaSyncSchema;
const $ = id => document.getElementById(id);

const BULK_CONFIRM_THRESHOLD = 10;

const view = {
  configured: false,
  cache: null,
  selectedIndices: new Set(),
  visibleItems: [],
  pendingOpenUrls: []
};

function hydrate() {
  document.title = S.appTitle;
  for (const el of document.querySelectorAll("[data-str]")) {
    const key = el.dataset.str;
    if (typeof S[key] === "string") el.textContent = S[key];
  }
  $("search-input").placeholder = S.placeholderSearch;
}

function setNotice(text) {
  $("notice").textContent = text;
}

function setBadge(label, tone) {
  const badge = $("status-badge");
  badge.textContent = label;
  badge.dataset.tone = tone;
}

function showStatePanel(heading, body, isError, actions = []) {
  const panel = $("state-panel");
  panel.hidden = false;
  panel.classList.toggle("is-error", Boolean(isError));
  $("state-heading").textContent = heading;
  $("state-body").textContent = body;
  const wrap = $("state-actions");
  wrap.replaceChildren();
  for (const action of actions) {
    wrap.append(action);
  }
}

function makeButton(label, cls, onClick) {
  const btn = document.createElement("button");
  btn.type = "button";
  btn.className = cls;
  btn.textContent = label;
  btn.addEventListener("click", onClick);
  return btn;
}

function makeLink(label, href, cls) {
  const a = document.createElement("a");
  a.href = href;
  a.className = cls;
  a.textContent = label;
  return a;
}

function populateDomains(tabs) {
  const select = $("domain-filter");
  const prev = select.value;
  const domains = new Map();
  for (const tab of tabs) {
    const host = Schema.extractHostname(tab.url);
    if (!host) continue;
    domains.set(host, (domains.get(host) || 0) + 1);
  }
  select.replaceChildren();
  const allOpt = document.createElement("option");
  allOpt.value = "";
  allOpt.textContent = S.optionAllDomains + " (" + tabs.length + ")";
  select.append(allOpt);
  for (const [host, count] of [...domains.entries()].sort((a, b) => a[0].localeCompare(b[0]))) {
    const opt = document.createElement("option");
    opt.value = host;
    opt.textContent = host + " (" + count + ")";
    select.append(opt);
  }
  select.value = domains.has(prev) ? prev : "";
}

function renderList() {
  const snap = view.cache?.currentSnapshot;
  if (!snap) return;
  const query = $("search-input").value.trim().toLowerCase();
  const domain = $("domain-filter").value;
  const onlyAdded = $("only-added").checked;
  const addedSet = new Set(view.cache?.diff?.added || []);

  const filtered = [];
  snap.tabs.forEach((tab, idx) => {
    const safeUrl = Schema.safeWebUrl(tab.url);
    if (!safeUrl) return;
    const host = Schema.extractHostname(safeUrl);
    if (domain && host !== domain) return;
    if (onlyAdded && !addedSet.has(safeUrl)) return;
    if (query) {
      const hay = (tab.title + " " + safeUrl + " " + host).toLowerCase();
      if (!hay.includes(query)) return;
    }
    filtered.push({ idx, tab, safeUrl, host, isAdded: addedSet.has(safeUrl) });
  });

  view.visibleItems = filtered;
  const listEl = $("tab-list");
  listEl.replaceChildren();

  if (!filtered.length) {
    listEl.hidden = true;
    showStatePanel(S.noMatchHeading, S.noMatchBody, false, [
      makeButton(S.btnClearFilters, "btn-secondary", () => {
        $("search-input").value = "";
        $("domain-filter").value = "";
        $("only-added").checked = false;
        renderList();
      })
    ]);
  } else {
    $("state-panel").hidden = true;
    listEl.hidden = false;
    for (const item of filtered) {
      const li = document.createElement("li");
      li.className = "tab-row";

      const check = document.createElement("input");
      check.type = "checkbox";
      check.className = "tab-check";
      check.checked = view.selectedIndices.has(item.idx);
      check.setAttribute("aria-label", item.tab.title || item.safeUrl);
      check.addEventListener("change", () => {
        if (check.checked) view.selectedIndices.add(item.idx);
        else view.selectedIndices.delete(item.idx);
        updateSelectionInfo();
      });

      const info = document.createElement("div");
      info.className = "tab-info";
      const link = document.createElement("a");
      link.className = "tab-title";
      link.href = item.safeUrl;
      link.target = "_blank";
      link.rel = "noopener noreferrer";
      link.textContent = item.tab.title || item.host || item.safeUrl;

      const meta = document.createElement("p");
      meta.className = "tab-url";
      const flags = [];
      if (item.tab.pinned) flags.push(S.statePinned);
      if (item.tab.active) flags.push(S.stateActive);
      if (item.isAdded) flags.push(S.stateAdded);
      meta.textContent = (flags.length ? flags.join(" · ") + " · " : "") + item.safeUrl;
      info.append(link, meta);

      const actions = document.createElement("div");
      actions.className = "row-actions";
      actions.append(
        makeButton(S.btnOpenSingle, "btn-secondary", () => openUrls([item.safeUrl])),
        makeButton(S.btnCopySingle, "btn-secondary", () => copyUrls([item.safeUrl]))
      );

      li.append(check, info, actions);
      listEl.append(li);
    }
  }
  updateSelectionInfo();
}

function updateSelectionInfo() {
  let selVisible = 0;
  for (const item of view.visibleItems) {
    if (view.selectedIndices.has(item.idx)) selVisible += 1;
  }
  $("selection-info").textContent = S.formatSelection(view.selectedIndices.size, view.visibleItems.length);
  $("btn-clear-sel").disabled = view.selectedIndices.size === 0;
  $("btn-open-sel").disabled = view.selectedIndices.size === 0;
  $("btn-copy-sel").disabled = view.selectedIndices.size === 0 && view.visibleItems.length === 0;
  void selVisible;
}

function selectedOrVisibleUrls(requireSelected) {
  const snap = view.cache?.currentSnapshot;
  if (!snap) return [];
  if (view.selectedIndices.size > 0) {
    return [...view.selectedIndices]
      .sort((a, b) => a - b)
      .map(i => Schema.safeWebUrl(snap.tabs[i]?.url))
      .filter(Boolean);
  }
  if (requireSelected) return [];
  return view.visibleItems.map(item => item.safeUrl);
}

async function copyUrls(urls) {
  if (!urls.length) {
    setNotice(S.noticeNoneSelected);
    return;
  }
  try {
    await navigator.clipboard.writeText(urls.join("\n"));
    setNotice(S.noticeCopied);
  } catch (_) {
    setNotice(S.noticeCopyFailed);
  }
}

function openUrls(urls) {
  const safe = urls.map(Schema.safeWebUrl).filter(Boolean);
  if (!safe.length) {
    setNotice(S.noticeNoneSelected);
    return;
  }
  if (safe.length > BULK_CONFIRM_THRESHOLD) {
    view.pendingOpenUrls = safe;
    $("confirm-open-body").textContent = S.formatConfirmOpenBody(safe.length);
    $("confirm-open-dialog").showModal();
    return;
  }
  for (const url of safe) {
    chrome.tabs.create({ url });
  }
  setNotice(S.noticeOpened);
}

function downloadBlob(content, mime, filename) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  setNotice(S.noticeExported);
}

function renderAll() {
  const cache = view.cache || {};
  $("btn-sync").disabled = !view.configured;
  if (!view.configured) {
    setBadge(S.badgeSetup, "info");
    $("meta-line").textContent = "";
    $("search-wrap").hidden = true;
    $("toolbar").hidden = true;
    $("tab-list").hidden = true;
    showStatePanel(S.setupHeading, S.setupBody, false, [
      makeLink(S.btnSettings, "settings.html", "btn-primary")
    ]);
    return;
  }

  if (cache.status === "error" && !cache.currentSnapshot) {
    setBadge(S.badgeError, "err");
    $("meta-line").textContent = "";
    $("search-wrap").hidden = true;
    $("toolbar").hidden = true;
    $("tab-list").hidden = true;
    showStatePanel(S.badgeError, cache.lastError || S.workerFallback, true, [
      makeButton(S.btnSyncNow, "btn-primary", () => pullNow(true)),
      makeLink(S.btnSettings, "settings.html", "btn-secondary")
    ]);
    return;
  }

  if (!cache.currentSnapshot) {
    setBadge(cache.status === "empty" ? S.badgeEmpty : S.badgeIdle, cache.status === "empty" ? "warn" : "info");
    $("meta-line").textContent = "";
    $("search-wrap").hidden = true;
    $("toolbar").hidden = true;
    $("tab-list").hidden = true;
    showStatePanel(S.emptyHeading, S.emptyBody, false, [
      makeButton(S.btnSyncNow, "btn-primary", () => pullNow(false))
    ]);
    return;
  }

  if (cache.status === "error") {
    setBadge(S.badgeError, "err");
    setNotice(cache.lastError || S.workerFallback);
  } else {
    setBadge(S.badgeOk, "ok");
  }
  $("meta-line").textContent = S.formatMeta(cache.currentSnapshot, cache.diff, cache.lastPullAt);
  $("search-wrap").hidden = false;
  $("toolbar").hidden = false;
  populateDomains(cache.currentSnapshot.tabs);
  renderList();
}

async function loadState() {
  const res = await chrome.runtime.sendMessage({ type: "getState" });
  if (!res?.ok) throw new Error(res?.error || S.workerFallback);
  view.configured = Boolean(res.configured);
  view.cache = res.cache || {};
  view.selectedIndices.clear();
  renderAll();
}

async function pullNow(force) {
  $("btn-sync").disabled = true;
  setBadge(S.badgeSyncing, "info");
  setNotice(S.syncingText);
  try {
    const res = await chrome.runtime.sendMessage({ type: "pullNow", force });
    await loadState();
    setNotice(res?.ok ? S.noticeSynced : (res?.error || S.badgeError));
  } catch (err) {
    setNotice(String(err?.message || err));
  } finally {
    $("btn-sync").disabled = !view.configured;
  }
}

$("btn-sync").addEventListener("click", () => pullNow(false));
$("search-input").addEventListener("input", renderList);
$("domain-filter").addEventListener("change", renderList);
$("only-added").addEventListener("change", renderList);

$("btn-select-all").addEventListener("click", () => {
  for (const item of view.visibleItems) view.selectedIndices.add(item.idx);
  renderList();
});
$("btn-clear-sel").addEventListener("click", () => {
  view.selectedIndices.clear();
  renderList();
});
$("btn-open-sel").addEventListener("click", () => openUrls(selectedOrVisibleUrls(true)));
$("btn-copy-sel").addEventListener("click", () => copyUrls(selectedOrVisibleUrls(false)));

$("btn-export-txt").addEventListener("click", () => {
  if (!view.cache?.currentSnapshot) return;
  downloadBlob(
    Schema.encodePlainText(view.cache.currentSnapshot),
    "text/plain;charset=utf-8",
    "quetta-tabs-" + view.cache.currentSnapshot.createdAt.replace(/[:.]/g, "-") + ".txt"
  );
});
$("btn-export-html").addEventListener("click", () => {
  if (!view.cache?.currentSnapshot) return;
  downloadBlob(
    Schema.encodeBookmarksHtml(view.cache.currentSnapshot),
    "text/html;charset=utf-8",
    "quetta-bookmarks-" + view.cache.currentSnapshot.createdAt.replace(/[:.]/g, "-") + ".html"
  );
});

const confirmDialog = $("confirm-open-dialog");
confirmDialog.addEventListener("close", () => {
  const choice = confirmDialog.returnValue;
  confirmDialog.returnValue = "";
  const pending = view.pendingOpenUrls;
  view.pendingOpenUrls = [];
  if (choice !== "confirm") return;
  for (const url of pending) {
    chrome.tabs.create({ url });
  }
  setNotice(S.noticeOpened);
});

hydrate();
loadState().catch(err => showStatePanel(S.badgeError, String(err?.message || err), true));
