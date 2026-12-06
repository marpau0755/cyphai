const unsavedBar = document.getElementById("unsaved-bar");
const topSaveBtn = document.getElementById("top-save-btn");
const themeSelectEl = document.getElementById("theme-select");
const optEnabledEl = document.getElementById("opt-enabled");
const optFilterScamEl = document.getElementById("opt-filter-scam");
const optFilterAdsEl = document.getElementById("opt-filter-ads");
const optFilterMatureEl = document.getElementById("opt-filter-mature");
const optFilterClutterEl = document.getElementById("opt-filter-clutter");
const aiEngineCard = document.getElementById("ai-engine");
const aiModeEl = document.getElementById("ai-mode");
const webgpuSection = document.getElementById("webgpu-section");
const httpSection = document.getElementById("http-section");
const webgpuModelEl = document.getElementById("webgpu-model");
const aiEndpointEl = document.getElementById("ai-endpoint");
const aiModelEl = document.getElementById("ai-model");
const aiKeyEl = document.getElementById("ai-key");
const chatHistoryLimitEl = document.getElementById("chat-history-limit");
const ollamaTip = document.getElementById("ollama-tip");

const testBtn = document.getElementById("test-btn");
const unloadBtn = document.getElementById("unload-btn");
const testStatusEl = document.getElementById("test-status");

const ghRepoEl = document.getElementById("gh-repo");
const ghBranchEl = document.getElementById("gh-branch");
const ghFolderEl = document.getElementById("gh-folder");
const ghTokenEl = document.getElementById("gh-token");
const mcpEnabledEl = document.getElementById("mcp-enabled");
const mcpUrlEl = document.getElementById("mcp-url");
const mcpTokenEl = document.getElementById("mcp-token");
const mcpTestBtn = document.getElementById("mcp-test-btn");
const mcpStatusEl = document.getElementById("mcp-status");

const agentsRulesCard = document.getElementById("agents-rules");
const optWsStatus = document.getElementById("opt-ws-status");
const optWsSuggest = document.getElementById("opt-ws-suggest");
const optSuggestPath = document.getElementById("opt-suggest-path");
const optSuggestStepNav = document.getElementById("opt-suggest-step-nav");
const optSuggestStepSub = document.getElementById("opt-suggest-step-sub");
const optCopyMkdirBtn = document.getElementById("opt-copy-mkdir-btn");
const optCopyMkdirStatus = document.getElementById("opt-copy-mkdir-status");
const optMountBtn = document.getElementById("opt-mount-btn");
const optUnmountBtn = document.getElementById("opt-unmount-btn");
const optStarterRow = document.getElementById("opt-starter-row");
const optStarterSelect = document.getElementById("opt-starter-select");
const optCreateTemplatesBtn = document.getElementById("opt-create-templates-btn");
const optWsList = document.getElementById("opt-ws-list");
const optCustomContextBox = document.getElementById("opt-custom-context-box");
const optSkillKind = document.getElementById("opt-skill-kind");
const optSkillName = document.getElementById("opt-skill-name");
const optSkillSubWrap = document.getElementById("opt-skill-sub-wrap");
const optSkillSub = document.getElementById("opt-skill-sub");
const optSkillBody = document.getElementById("opt-skill-body");
const optSkillSaveBtn = document.getElementById("opt-skill-save-btn");
const optSkillStatus = document.getElementById("opt-skill-status");

const aiFilterRuleEl = document.getElementById("ai-filter-rule");
const aiFilterExamples = document.querySelectorAll("#ai-filter-examples .example-chip");

aiFilterExamples.forEach((chip) => {
  chip.addEventListener("click", () => {
    const rule = chip.dataset.rule || "";
    if (!rule) return;
    const current = aiFilterRuleEl.value.trim();
    if (!current) {
      aiFilterRuleEl.value = rule;
    } else if (!current.toLowerCase().includes(rule.toLowerCase())) {
      aiFilterRuleEl.value = `${current}; ${rule}`;
    }
    markDirty();
  });
});
const threatSourceEl = document.getElementById("threat-source");
const threatAutoUpdateEl = document.getElementById("threat-auto-update");
const updateThreatBtn = document.getElementById("update-threat-btn");
const threatStatusEl = document.getElementById("threat-status");
const adCtaGridEl = document.getElementById("ad-cta-grid");
const blockedKeywordsEl = document.getElementById("blocked-keywords");
const addRecommendedKeywordsBtn = document.getElementById("add-recommended-keywords-btn");
const blockedKeywordChips = document.querySelectorAll("#blocked-keyword-examples .example-chip[data-kw]");

function appendBlockedKeywords(list) {
  const existing = blockedKeywordsEl.value
    .split("\n")
    .map((l) => l.trim())
    .filter(Boolean);
  const existingSet = new Set(existing.map((l) => l.toLowerCase()));
  let added = false;
  list.forEach((kw) => {
    if (kw && !existingSet.has(kw.toLowerCase())) {
      existing.push(kw);
      existingSet.add(kw.toLowerCase());
      added = true;
    }
  });
  if (added) {
    blockedKeywordsEl.value = existing.join("\n");
    markDirty();
  }
}

addRecommendedKeywordsBtn?.addEventListener("click", () => {
  appendBlockedKeywords(["sponsored", "promoted", "paid partnership", "clickbait", "crypto giveaway"]);
});

blockedKeywordChips.forEach((chip) => {
  chip.addEventListener("click", () => {
    appendBlockedKeywords([chip.dataset.kw]);
  });
});
const saveBtn = document.getElementById("save-btn");
const statusEl = document.getElementById("status");

const ALL_CTA_LABELS = [
  "Learn more",
  "Sign up",
  "See details",
  "Shop now",
  "Get offer",
  "Apply now",
  "Book now",
  "Download",
  "Install now",
  "Order now",
  "Contact us",
  "Watch more"
];

const PRESETS = {
  ollama: {
    endpoint: "http://localhost:11434/v1/chat/completions",
    model: "llama3.2:3b"
  },
  remote: {
    endpoint: "http://192.168.1.50:11434/v1/chat/completions",
    model: "llama3.1:8b"
  },
  openai: {
    endpoint: "https://api.openai.com/v1/chat/completions",
    model: "gpt-4o-mini"
  }
};

function syncModeUi(mode, applyPreset = false) {
  const isWebgpu = mode === "webgpu";
  webgpuSection.classList.toggle("hidden", !isWebgpu);
  httpSection.classList.toggle("hidden", isWebgpu);
  ollamaTip.classList.toggle("hidden", mode !== "ollama" && mode !== "remote");

  if (applyPreset && PRESETS[mode]) {
    aiEndpointEl.value = PRESETS[mode].endpoint;
    aiModelEl.value = PRESETS[mode].model;
  }
}

aiModeEl.addEventListener("change", () => {
  syncModeUi(aiModeEl.value, true);
  syncAiEngineAlert();
});

[aiEndpointEl, aiKeyEl].forEach((el) => {
  el?.addEventListener("input", syncAiEngineAlert);
});

webgpuModelEl?.addEventListener("change", syncAiEngineAlert);

async function syncAiEngineAlert() {
  const mode = aiModeEl.value;
  let loaded = false;
  if (mode === "webgpu") {
    let status = null;
    try {
      status = await chrome.runtime.sendMessage({ type: "WEBGPU_STATUS" });
      loaded = Boolean(status?.loaded);
    } catch {
      loaded = false;
    }
    if (loaded) {
      unloadBtn?.classList.remove("hidden");
      if (status?.modelId && status.modelId !== webgpuModelEl.value) {
        testBtn.textContent = "Switch Model";
        testBtn.classList.remove("hidden");
      } else {
        testBtn.classList.add("hidden");
      }
    } else {
      unloadBtn?.classList.add("hidden");
      testBtn.textContent = "Load / Test Model";
      testBtn.classList.remove("hidden");
    }
  } else {
    loaded = Boolean(aiEndpointEl.value.trim()) && (mode !== "openai" || Boolean(aiKeyEl.value.trim()));
    unloadBtn?.classList.add("hidden");
    testBtn.textContent = "Test Connection";
    testBtn.classList.remove("hidden");
  }
  aiEngineCard?.classList.toggle("card-alert-red", !loaded);
}

async function load() {
  const { settings, threatList } = await chrome.storage.local.get(["settings", "threatList"]);
  const theme = settings?.theme || "auto";
  themeSelectEl.value = theme;
  document.documentElement.dataset.theme = theme;

  optEnabledEl.checked = Boolean(settings?.contentShieldEnabled);
  optFilterScamEl.checked = Boolean(settings?.filters?.scamShield);
  optFilterAdsEl.checked = settings?.filters?.ads !== false;
  optFilterMatureEl.checked = Boolean(settings?.filters?.mature);
  optFilterClutterEl.checked = Boolean(settings?.filters?.clutter);
  syncFilterToggles();

  const ai = settings?.ai || {};
  const mode = ai.mode || "webgpu";

  if (threatList?.domains?.length) {
    threatSourceEl.value = threatList.sourceKey || "phishing_army";
    const when = threatList.updatedAt ? new Date(threatList.updatedAt).toLocaleString() : "";
    threatStatusEl.textContent = `${threatList.domains.length.toLocaleString()} domains (${threatList.sourceName}, ${when})`;
  }

  aiModeEl.value = mode;
  webgpuModelEl.value = ai.webgpuModel || "Llama-3.2-1B-Instruct-q4f16_1-MLC";
  aiEndpointEl.value = ai.endpoint || PRESETS.ollama.endpoint;
  aiModelEl.value = ai.model || PRESETS.ollama.model;
  aiKeyEl.value = ai.apiKey || "";
  if (chatHistoryLimitEl) chatHistoryLimitEl.value = String(settings?.chatHistoryLimit || 6);

  aiFilterRuleEl.value = settings?.aiFilterRule || "";
  threatAutoUpdateEl.checked = settings?.threatAutoUpdate !== false;
  blockedKeywordsEl.value = (settings?.blockedKeywords || []).join("\n");

  const gh = settings?.github || {};
  ghRepoEl.value = gh.repo || "";
  ghBranchEl.value = gh.branch || "main";
  ghFolderEl.value = gh.folder || "reports";
  ghTokenEl.value = gh.token || "";

  const mcp = settings?.mcp || {};
  mcpEnabledEl.checked = Boolean(mcp.enabled);
  mcpUrlEl.value = mcp.url || "";
  mcpTokenEl.value = mcp.token || "";

  const activeCtas = new Set(
    (settings?.adCtaKeywords || ALL_CTA_LABELS).map((k) => String(k).trim().toLowerCase())
  );
  adCtaGridEl.innerHTML = "";
  ALL_CTA_LABELS.forEach((label) => {
    const item = document.createElement("label");
    item.className = "cta-toggle";
    const cb = document.createElement("input");
    cb.type = "checkbox";
    cb.value = label.toLowerCase();
    cb.checked = activeCtas.has(cb.value);
    const span = document.createElement("span");
    span.textContent = label;
    item.append(cb, span);
    adCtaGridEl.appendChild(item);
  });

  syncModeUi(mode, false);
  await syncAiEngineAlert();
}

function buildAiConfig() {
  return {
    mode: aiModeEl.value,
    webgpuModel: webgpuModelEl.value,
    endpoint: aiEndpointEl.value.trim(),
    model: aiModelEl.value.trim(),
    apiKey: aiKeyEl.value.trim()
  };
}

function syncFilterToggles() {
  const on = optEnabledEl.checked;
  [optFilterScamEl, optFilterAdsEl, optFilterMatureEl, optFilterClutterEl].forEach((cb) => {
    cb.disabled = !on;
    cb.closest(".toggle-row")?.classList.toggle("is-disabled", !on);
  });
}

optEnabledEl.addEventListener("change", syncFilterToggles);

themeSelectEl.addEventListener("change", () => {
  document.documentElement.dataset.theme = themeSelectEl.value;
});

function markDirty() {
  unsavedBar?.classList.remove("hidden");
}

function clearDirty() {
  unsavedBar?.classList.add("hidden");
}

async function saveAllSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  const next = settings || {};

  next.theme = themeSelectEl.value || "auto";
  next.contentShieldEnabled = optEnabledEl.checked;
  if (next.enabled === undefined) next.enabled = true;
  next.filters = {
    ...(next.filters || {}),
    scamShield: optFilterScamEl.checked,
    ads: optFilterAdsEl.checked,
    mature: optFilterMatureEl.checked,
    clutter: optFilterClutterEl.checked
  };

  next.blockedKeywords = blockedKeywordsEl.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  next.adCtaKeywords = Array.from(adCtaGridEl.querySelectorAll("input:checked")).map((cb) => cb.value);

  next.aiFilterRule = aiFilterRuleEl.value.trim();
  next.chatHistoryLimit = Number(chatHistoryLimitEl?.value) || 6;
  next.threatAutoUpdate = threatAutoUpdateEl.checked;
  next.ai = buildAiConfig();
  next.github = {
    repo: ghRepoEl.value.trim(),
    branch: ghBranchEl.value.trim() || "main",
    folder: ghFolderEl.value.trim() || "reports",
    token: ghTokenEl.value.trim()
  };
  next.mcp = {
    enabled: mcpEnabledEl.checked,
    url: mcpUrlEl.value.trim(),
    token: mcpTokenEl.value.trim()
  };

  await chrome.storage.local.set({ settings: next });
  clearDirty();
  statusEl.textContent = "Saved!";
  setTimeout(() => {
    statusEl.textContent = "";
  }, 2000);
}

saveBtn.addEventListener("click", saveAllSettings);
topSaveBtn?.addEventListener("click", saveAllSettings);

[
  "#appearance",
  "#content-shield",
  "#ai-engine",
  "#github-backup",
  "#ai-filter",
  "#threat-list",
  "#ad-cta",
  "#blocked-keywords-card",
  "#mcp-advanced"
].forEach((sel) => {
  const section = document.querySelector(sel);
  section?.addEventListener("input", markDirty);
  section?.addEventListener("change", markDirty);
});

mcpTestBtn?.addEventListener("click", async () => {
  mcpTestBtn.disabled = true;
  mcpStatusEl.textContent = "Connecting to MCP server...";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "TEST_MCP_CONNECTION",
      mcpConfig: {
        enabled: mcpEnabledEl.checked,
        url: mcpUrlEl.value.trim(),
        token: mcpTokenEl.value.trim()
      }
    });
    if (res?.ok) {
      const names = (res.tools || []).slice(0, 6).map((t) => t.name).join(", ");
      const more = res.tools?.length > 6 ? `, +${res.tools.length - 6} more` : "";
      mcpStatusEl.textContent = `Connected! Discovered ${res.tools?.length || 0} tool(s)${names ? `: ${names}${more}` : ""}`;
    } else {
      mcpStatusEl.textContent = `Error: ${res?.error || "MCP connection failed"}`;
    }
  } catch (err) {
    mcpStatusEl.textContent = `Error: ${err.message}`;
  } finally {
    mcpTestBtn.disabled = false;
  }
});

testBtn.addEventListener("click", async () => {
  const cfg = buildAiConfig();
  if (cfg.mode === "webgpu") {
    try {
      const status = await chrome.runtime.sendMessage({ type: "WEBGPU_STATUS" });
      if (!status?.loaded || status.modelId !== cfg.webgpuModel) {
        const sizeMap = {
          "Llama-3.2-1B-Instruct-q4f16_1-MLC": "~700 MB",
          "SmolLM2-1.7B-Instruct-q4f16_1-MLC": "~1.0 GB",
          "Llama-3.2-3B-Instruct-q4f16_1-MLC": "~1.8 GB"
        };
        const size = sizeMap[cfg.webgpuModel] || "~700 MB - 1.8 GB";
        const ok = window.confirm(
          `Loading this In-Browser WebGPU model will download ${size} of model weights into your browser cache on first run (stored locally for offline use).\n\nContinue?`
        );
        if (!ok) {
          testStatusEl.textContent = "Model download cancelled.";
          return;
        }
      }
    } catch {
      // Proceed to test connection if status check fails
    }
  }

  testBtn.disabled = true;
  testStatusEl.textContent = "Testing connection (WebGPU may download on first run)...";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "TEST_AI_CONNECTION",
      aiConfig: cfg
    });
    testStatusEl.textContent = res?.ok ? res.message : `Error: ${res?.error || "Test failed"}`;
  } catch (err) {
    testStatusEl.textContent = `Error: ${err.message}`;
  } finally {
    testBtn.disabled = false;
    await syncAiEngineAlert();
  }
});

unloadBtn.addEventListener("click", async () => {
  unloadBtn.disabled = true;
  testStatusEl.textContent = "Stopping / unloading running WebGPU model...";
  try {
    const res = await chrome.runtime.sendMessage({ type: "WEBGPU_UNLOAD" });
    testStatusEl.textContent = res?.ok
      ? "Running model unloaded. Save settings and load your new model."
      : `Error: ${res?.error || "Unload failed"}`;
  } catch (err) {
    testStatusEl.textContent = `Error: ${err.message}`;
  } finally {
    unloadBtn.disabled = false;
    await syncAiEngineAlert();
  }
});

updateThreatBtn.addEventListener("click", async () => {
  updateThreatBtn.disabled = true;
  threatStatusEl.textContent = "Downloading & validating threat list...";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "UPDATE_THREAT_LIST",
      sourceKey: threatSourceEl.value
    });
    if (res?.ok) {
      threatStatusEl.textContent = `Updated! ${res.count.toLocaleString()} validated domains (${res.sourceName})`;
    } else {
      threatStatusEl.textContent = `Error: ${res?.error || "Update failed"}`;
    }
  } catch (err) {
    threatStatusEl.textContent = `Error: ${err.message}`;
  } finally {
    updateThreatBtn.disabled = false;
  }
});

const optPlatformHint = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || "");
const optIsWin = /Win/i.test(optPlatformHint) || /Windows/i.test(navigator.userAgent);
const optIsMac = !optIsWin && (/Mac/i.test(optPlatformHint) || /Macintosh/i.test(navigator.userAgent));
const OPT_FOLDER_GUIDE = optIsWin
  ? {
      path: "C:\\Workspace\\CyphAI",
      command: 'New-Item -ItemType Directory -Force -Path "C:\\Workspace\\CyphAI"',
      terminal: 'PowerShell (Start menu → type "PowerShell")',
      navStep: "In the window that opens, go to <code>C:\\</code>, click <strong>New folder</strong>, and name it <code>Workspace</code>.",
      subStep: "Open <code>Workspace</code>, click <strong>New folder</strong> again, and name it <code>CyphAI</code>."
    }
  : {
      path: "~/Workspace/CyphAI",
      command: "mkdir -p ~/Workspace/CyphAI",
      terminal: optIsMac ? "Terminal (Applications → Utilities → Terminal)" : "your terminal",
      navStep: "In the window that opens, pick your home folder, click <strong>New Folder</strong>, and name it <code>Workspace</code>.",
      subStep: "Open <code>Workspace</code>, click <strong>New Folder</strong> again, and name it <code>CyphAI</code>."
    };

if (optSuggestPath) optSuggestPath.textContent = OPT_FOLDER_GUIDE.path;
if (optSuggestStepNav) optSuggestStepNav.innerHTML = OPT_FOLDER_GUIDE.navStep;
if (optSuggestStepSub) optSuggestStepSub.innerHTML = OPT_FOLDER_GUIDE.subStep;

optCopyMkdirBtn?.addEventListener("click", async () => {
  try {
    await navigator.clipboard.writeText(OPT_FOLDER_GUIDE.command);
    optCopyMkdirStatus.textContent = `Copied! Open ${OPT_FOLDER_GUIDE.terminal}, paste it, press Enter, then click Mount Context Folder.`;
  } catch {
    optCopyMkdirStatus.textContent = `Copy failed. Run this yourself: ${OPT_FOLDER_GUIDE.command}`;
  }
});

optStarterSelect?.addEventListener("change", async () => {
  if (!window.PageLensWorkspace) return;
  try {
    await window.PageLensWorkspace.createStarterTemplates(optStarterSelect.value, { overwriteAgents: true });
    await refreshOptionsWorkspace(false);
  } catch (err) {
    optWsStatus.textContent = `Bundle switch error: ${err.message}`;
  }
});

optCreateTemplatesBtn?.addEventListener("click", async () => {
  if (!window.PageLensWorkspace) return;
  optCreateTemplatesBtn.disabled = true;
  try {
    await window.PageLensWorkspace.createStarterTemplates(optStarterSelect.value, { overwriteAgents: true });
    await refreshOptionsWorkspace(false);
  } catch (err) {
    optWsStatus.textContent = `Starter files error: ${err.message}`;
  } finally {
    optCreateTemplatesBtn.disabled = false;
  }
});

async function refreshOptionsWorkspace(requestPermission = false) {
  if (!window.PageLensWorkspace) return;
  try {
    const ctx = await window.PageLensWorkspace.readMountedContext({ requestPermission });
    if (!ctx?.mounted) {
      optWsStatus.textContent = "No folder mounted yet. Click below to mount one.";
      optMountBtn.textContent = "Mount Context Folder";
      optUnmountBtn?.classList.add("hidden");
      optWsSuggest?.classList.remove("hidden");
      optStarterRow?.classList.add("hidden");
      optWsList?.classList.add("hidden");
      optCustomContextBox?.classList.add("hidden");
      agentsRulesCard?.classList.add("card-alert-yellow");
    } else if (ctx.needsPermission) {
      optWsStatus.textContent = `Mounted: ${ctx.folderName} (click below to grant access).`;
      optMountBtn.textContent = "Grant Folder Access";
      optUnmountBtn?.classList.remove("hidden");
      optWsSuggest?.classList.add("hidden");
      optStarterRow?.classList.add("hidden");
      optWsList?.classList.add("hidden");
      optCustomContextBox?.classList.add("hidden");
      agentsRulesCard?.classList.add("card-alert-yellow");
    } else {
      optWsStatus.textContent = `Mounted: ${ctx.folderName} (${ctx.roles?.length || 0} agent(s), ${ctx.rules?.length || 0} rule(s))`;
      optMountBtn.textContent = "Change Mounted Folder";
      optUnmountBtn?.classList.remove("hidden");
      optWsSuggest?.classList.add("hidden");
      optStarterRow?.classList.remove("hidden");
      if (optStarterSelect && ctx.hasAgentsMd) {
        optStarterSelect.value = ctx.bundleType || "everyday";
      }
      optCreateTemplatesBtn?.classList.toggle("hidden", Boolean(ctx.hasAgentsMd));
      const hasFiles = Boolean(ctx.hasAgentsMd || ctx.roles?.length || ctx.rules?.length);
      optCustomContextBox?.classList.toggle("hidden", !hasFiles);
      agentsRulesCard?.classList.remove("card-alert-yellow");
      renderOptionsWorkspaceList(ctx);
    }
  } catch (err) {
    optWsStatus.textContent = `Workspace error: ${err.message}`;
  }
}

function renderOptionsWorkspaceList(ctx) {
  if (!optWsList) return;
  const roles = ctx.roles || [];
  const rules = ctx.rules || [];
  if (!roles.length && !rules.length) {
    optWsList.innerHTML = '<div class="hint" style="margin:0;">No agents or rules found in this folder yet.</div>';
    optWsList.classList.remove("hidden");
    return;
  }

  optWsList.innerHTML = "";
  if (roles.length) {
    const h = document.createElement("h3");
    h.textContent = "Loaded Agents (AGENTS.md)";
    optWsList.appendChild(h);
    roles.forEach((r) => {
      const div = document.createElement("div");
      div.className = "ws-item";
      const strong = document.createElement("strong");
      strong.textContent = r.subtitle ? `${r.name} — ${r.subtitle}` : r.name;
      div.appendChild(strong);
      const body = (r.instructions || "").trim();
      if (body) {
        const p = document.createElement("div");
        p.style.whiteSpace = "pre-wrap";
        p.style.marginTop = "2px";
        p.textContent = body;
        div.appendChild(p);
      }
      optWsList.appendChild(div);
    });
  }

  if (rules.length) {
    const h = document.createElement("h3");
    h.textContent = "Loaded Rules (rules/)";
    if (roles.length) h.style.marginTop = "6px";
    optWsList.appendChild(h);
    rules.forEach((rule) => {
      const div = document.createElement("div");
      div.className = "ws-item";
      const strong = document.createElement("strong");
      strong.textContent = rule.name;
      div.appendChild(strong);
      const cleaned = (rule.content || "").replace(/^#.*\r?\n+/m, "").trim();
      if (cleaned) {
        const p = document.createElement("div");
        p.style.whiteSpace = "pre-wrap";
        p.style.marginTop = "2px";
        p.textContent = cleaned;
        div.appendChild(p);
      }
      optWsList.appendChild(div);
    });
  }

  optWsList.classList.remove("hidden");
}

optSkillKind?.addEventListener("change", () => {
  const isAgent = optSkillKind.value === "agent";
  optSkillSubWrap.classList.toggle("hidden", !isAgent);
  optSkillName.placeholder = isAgent ? "@Auditor" : "banking-checks";
});

optMountBtn?.addEventListener("click", async () => {
  try {
    const ctx = await window.PageLensWorkspace.readMountedContext({ requestPermission: false });
    if (ctx?.mounted && ctx.needsPermission) {
      await refreshOptionsWorkspace(true);
    } else {
      await window.PageLensWorkspace.mountContextFolder();
      await refreshOptionsWorkspace(false);
    }
  } catch (err) {
    if (err.name !== "AbortError") {
      optWsStatus.textContent = `Mount error: ${err.message}`;
    }
  }
});

optUnmountBtn?.addEventListener("click", async () => {
  if (!window.PageLensWorkspace) return;
  await window.PageLensWorkspace.clearHandle();
  await refreshOptionsWorkspace(false);
});

optSkillSaveBtn?.addEventListener("click", async () => {
  const name = optSkillName.value.trim();
  const body = optSkillBody.value.trim();
  if (!name || !body) {
    optSkillStatus.textContent = "Enter both a name and instructions.";
    return;
  }
  optSkillSaveBtn.disabled = true;
  optSkillStatus.textContent = "Saving...";
  try {
    if (optSkillKind.value === "agent") {
      const res = await window.PageLensWorkspace.addAgentRole(name, optSkillSub.value, body);
      optSkillStatus.textContent = `Added ${res.roleName} to AGENTS.md! (Click Reload Rules in Side Panel.)`;
    } else {
      const res = await window.PageLensWorkspace.saveRuleFile(name, body);
      optSkillStatus.textContent = `Saved rules/${res.filename}! (Click Reload Rules in Side Panel.)`;
    }
    optSkillName.value = "";
    optSkillSub.value = "";
    optSkillBody.value = "";
    await refreshOptionsWorkspace(false);
  } catch (err) {
    optSkillStatus.textContent = `Error: ${err.message}`;
  } finally {
    optSkillSaveBtn.disabled = false;
  }
});

refreshOptionsWorkspace(false);
load();
