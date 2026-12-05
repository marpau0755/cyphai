const masterToggle = document.getElementById("master-toggle");
const filterScam = document.getElementById("filter-scam");
const filterAds = document.getElementById("filter-ads");
const filterMature = document.getElementById("filter-mature");
const filterClutter = document.getElementById("filter-clutter");
const scanScamBtn = document.getElementById("scan-scam-btn");
const scamStatus = document.getElementById("scam-status");

const openAboutBtn = document.getElementById("open-about");
const openOptionsBtn = document.getElementById("open-options");

const aiEngineLabel = document.getElementById("ai-engine-label");
const webgpuControls = document.getElementById("webgpu-controls");
const popupWebgpuModel = document.getElementById("popup-webgpu-model");
const loadWebgpuBtn = document.getElementById("load-webgpu-btn");
const unloadWebgpuBtn = document.getElementById("unload-webgpu-btn");
const webgpuProgressWrap = document.getElementById("webgpu-progress-wrap");
const webgpuProgressBar = document.getElementById("webgpu-progress-bar");
const webgpuStatus = document.getElementById("webgpu-status");

const aiFilterInput = document.getElementById("ai-filter-input");
const aiFilterChips = document.querySelectorAll("#ai-filter-chips .chip");
const aiFilterBtn = document.getElementById("ai-filter-btn");
const aiFilterStatus = document.getElementById("ai-filter-status");

const aiQuestion = document.getElementById("ai-question");
const aiAskBtn = document.getElementById("ai-ask");
const aiResponse = document.getElementById("ai-response");
const aiExportActions = document.getElementById("ai-export-actions");
const exportWordBtn = document.getElementById("export-word-btn");
const exportPdfBtn = document.getElementById("export-pdf-btn");
const saveMemoryBtn = document.getElementById("save-memory-btn");
const pushGithubBtn = document.getElementById("push-github-btn");
const exportStatus = document.getElementById("export-status");

const workspaceStatus = document.getElementById("workspace-status");
const workspaceSuggest = document.getElementById("workspace-suggest");
const copyMkdirBtn = document.getElementById("copy-mkdir-btn");
const copyMkdirStatus = document.getElementById("copy-mkdir-status");

const platformHint = (navigator.userAgentData?.platform || navigator.platform || navigator.userAgent || "");
const isWindows = /Win/i.test(platformHint) || /Windows/i.test(navigator.userAgent);
const isMac = !isWindows && (/Mac/i.test(platformHint) || /Macintosh/i.test(navigator.userAgent));
const osName = isWindows ? "windows" : isMac ? "mac" : "linux";

const FOLDER_GUIDE = {
  windows: {
    path: "C:\\Workspace\\PageLens",
    command: 'New-Item -ItemType Directory -Force -Path "C:\\Workspace\\PageLens"',
    terminal: "PowerShell (Start menu → type \"PowerShell\")",
    navStep: "In the window that opens, go to <code>C:\\</code>, click <strong>New folder</strong>, and name it <code>Workspace</code>.",
    subStep: "Open <code>Workspace</code>, click <strong>New folder</strong> again, and name it <code>PageLens</code>."
  },
  mac: {
    path: "~/Workspace/PageLens",
    command: "mkdir -p ~/Workspace/PageLens",
    terminal: "Terminal (Applications → Utilities → Terminal)",
    navStep: "In the window that opens, pick your home folder (your username in the sidebar), click <strong>New Folder</strong>, and name it <code>Workspace</code>.",
    subStep: "Open <code>Workspace</code>, click <strong>New Folder</strong> again, and name it <code>PageLens</code>."
  },
  linux: {
    path: "~/Workspace/PageLens",
    command: "mkdir -p ~/Workspace/PageLens",
    terminal: "a terminal (Ctrl+Alt+T on most distros)",
    navStep: "In the window that opens, go to your <strong>Home</strong> folder, click the <strong>New Folder</strong> button (or <code>Ctrl+Shift+N</code>), and name it <code>Workspace</code>.",
    subStep: "Open <code>Workspace</code>, create another folder named <code>PageLens</code>."
  }
};

const folderGuide = FOLDER_GUIDE[osName];
const suggestedPath = folderGuide.path;
const mkdirCommand = folderGuide.command;

(function initSuggestedFolder() {
  const pathEl = document.getElementById("suggest-path");
  if (pathEl) pathEl.textContent = suggestedPath;
  const navStep = document.getElementById("suggest-step-nav");
  const subStep = document.getElementById("suggest-step-sub");
  if (navStep) navStep.innerHTML = folderGuide.navStep;
  if (subStep) subStep.innerHTML = folderGuide.subStep;
})();

copyMkdirBtn?.addEventListener("click", async () => {
  copyMkdirStatus.classList.remove("hidden");
  try {
    await navigator.clipboard.writeText(mkdirCommand);
    copyMkdirStatus.textContent = `Copied! Open ${folderGuide.terminal}, paste it, press Enter, then click Mount Folder.`;
  } catch {
    copyMkdirStatus.textContent = `Copy failed. Run this yourself: ${mkdirCommand}`;
  }
});
const mountFolderBtn = document.getElementById("mount-folder-btn");
const reloadWorkspaceBtn = document.getElementById("reload-workspace-btn");
const createTemplatesBtn = document.getElementById("create-templates-btn");
const unmountFolderBtn = document.getElementById("unmount-folder-btn");
const agentRoleWrap = document.getElementById("agent-role-wrap");
const agentRoleSelect = document.getElementById("agent-role-select");
const agentRoleDesc = document.getElementById("agent-role-desc");

const DEFAULT_ROLE_DESC =
  "A general-purpose helper. It still follows every file in your rules/ folder, but has no special job.";

function describeRole(role) {
  const text = (role?.instructions || "").replace(/\s+/g, " ").trim();
  const preview = text.length > 220 ? `${text.slice(0, 217)}...` : text;
  return preview
    ? `${role.name}: ${preview}`
    : `${role.name}: no instructions written yet. Add them under this heading in AGENTS.md.`;
}

function describeTeam() {
  const names = (mountedContext?.roles || []).map((r) => r.name).join(" → ");
  return `Runs every agent in order, passing each one's answer to the next: ${names}. Takes longer, since the AI runs once per agent.`;
}

function updateRoleDescription() {
  if (!agentRoleDesc) return;
  const value = agentRoleSelect.value;
  if (!value) {
    agentRoleDesc.textContent = DEFAULT_ROLE_DESC;
  } else if (value === "__TEAM__") {
    agentRoleDesc.textContent = describeTeam();
  } else {
    const role = mountedContext?.roles?.find((r) => r.name === value);
    agentRoleDesc.textContent = role ? describeRole(role) : "";
  }
}

agentRoleSelect?.addEventListener("change", updateRoleDescription);

let lastExportData = { title: "PageLens AI Output", url: "", question: "", answer: "" };
let mountedContext = null;

let settings = null;
let isWebgpuLoaded = false;

function syncChatAvailability() {
  const isEnabled = masterToggle.checked;
  const mode = settings?.ai?.mode || "webgpu";
  const chatReady = isEnabled && (mode !== "webgpu" || isWebgpuLoaded);

  const askCard = aiQuestion.closest("section.card");
  if (askCard) {
    askCard.classList.toggle("disabled-card", !chatReady);
  }
  aiAskBtn.disabled = !chatReady;
  aiQuestion.disabled = !chatReady;
  aiQuestion.placeholder =
    !isEnabled
      ? "Enable PageLens above to use AI..."
      : mode === "webgpu" && !isWebgpuLoaded
        ? "Load Local AI above first to enable chat..."
        : "Summarize this page or ask a question...";
}

function syncMasterState() {
  const isEnabled = masterToggle.checked;
  document.querySelectorAll(".container > section.card").forEach((card) => {
    card.classList.toggle("disabled-card", !isEnabled);
  });
  popupWebgpuModel.disabled = !isEnabled;
  if (!isEnabled) {
    loadWebgpuBtn.disabled = true;
    unloadWebgpuBtn.disabled = true;
  } else if (settings?.ai?.mode === "webgpu") {
    refreshWebgpuStatus();
  }
  syncChatAvailability();
}

async function loadSettings() {
  const res = await chrome.storage.local.get("settings");
  settings = res.settings || {
    enabled: true,
    filters: { ads: true, mature: false, clutter: false, scamShield: true },
    layout: "default",
    blockedKeywords: [],
    aiFilterRule: "",
    ai: { mode: "webgpu", webgpuModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC" }
  };

  masterToggle.checked = Boolean(settings.enabled);
  document.documentElement.dataset.theme = settings.theme || "auto";
  filterScam.checked = settings.filters?.scamShield !== false;
  filterAds.checked = Boolean(settings.filters?.ads);
  filterMature.checked = Boolean(settings.filters?.mature);
  filterClutter.checked = Boolean(settings.filters?.clutter);
  aiFilterInput.value = settings.aiFilterCustom || "";
  syncActiveChips(settings.aiFilterTopics || []);

  const mode = settings.ai?.mode || "webgpu";
  const selectedWebgpuModel = settings.ai?.webgpuModel || "Llama-3.2-1B-Instruct-q4f16_1-MLC";
  popupWebgpuModel.value = selectedWebgpuModel;
  const modeNames = {
    webgpu: `In-Browser WebGPU`,
    ollama: `Local Ollama (${settings.ai?.model || "llama3.2:3b"})`,
    remote: `Remote LAN / Linux (${settings.ai?.model || "custom"})`,
    openai: `OpenAI-Compatible (${settings.ai?.model || "gpt-4o-mini"})`
  };
  aiEngineLabel.textContent = `Mode: ${modeNames[mode] || mode}`;
  webgpuControls.classList.toggle("hidden", mode !== "webgpu");

  if (mode === "webgpu") {
    refreshWebgpuStatus();
  }
  syncGithubButton();
  await refreshWorkspace({ requestPermission: false });
  syncMasterState();
}

function syncGithubButton() {
  const configured = Boolean(settings?.github?.repo && settings?.github?.token);
  pushGithubBtn?.classList.toggle("hidden", !configured);
}

async function refreshWorkspace({ requestPermission = false } = {}) {
  if (!window.PageLensWorkspace) return;
  try {
    mountedContext = await window.PageLensWorkspace.readMountedContext({ requestPermission });
    if (!mountedContext?.mounted) {
      workspaceStatus.textContent = "No folder mounted (optional for power users).";
      workspaceSuggest?.classList.remove("hidden");
      mountFolderBtn.textContent = "Mount Folder";
      reloadWorkspaceBtn.classList.add("hidden");
      createTemplatesBtn.classList.add("hidden");
      unmountFolderBtn.classList.add("hidden");
      agentRoleWrap.classList.add("hidden");
      saveMemoryBtn.classList.add("hidden");
      return;
    }

    mountFolderBtn.textContent = "Change Folder";
    workspaceSuggest?.classList.add("hidden");
    reloadWorkspaceBtn.classList.remove("hidden");
    unmountFolderBtn.classList.remove("hidden");

    if (mountedContext.needsPermission) {
      workspaceStatus.textContent = `Mounted: ${mountedContext.folderName} (click Reload Rules to grant access).`;
      reloadWorkspaceBtn.textContent = "Grant Access";
      createTemplatesBtn.classList.add("hidden");
      agentRoleWrap.classList.add("hidden");
      saveMemoryBtn.classList.add("hidden");
      return;
    }

    reloadWorkspaceBtn.textContent = "Reload Rules";
    createTemplatesBtn.classList.toggle("hidden", Boolean(mountedContext.hasAgentsMd && mountedContext.rules?.length));
    saveMemoryBtn.classList.remove("hidden");
    const parts = [];
    if (mountedContext.hasAgentsMd) parts.push("AGENTS.md");
    if (mountedContext.rules?.length) parts.push(`${mountedContext.rules.length} rule(s)`);
    if (mountedContext.memory) parts.push("memory.md");
    workspaceStatus.textContent = `Mounted: ${mountedContext.folderName} (${parts.join(", ") || "no .md files found"})`;

    agentRoleSelect.innerHTML = "";
    const defaultOpt = document.createElement("option");
    defaultOpt.value = "";
    defaultOpt.textContent = "Default Assistant";
    defaultOpt.title = DEFAULT_ROLE_DESC;
    agentRoleSelect.appendChild(defaultOpt);

    if (mountedContext.roles?.length) {
      mountedContext.roles.forEach((role) => {
        const opt = document.createElement("option");
        opt.value = role.name;
        opt.textContent = role.subtitle ? `${role.name} — ${role.subtitle}` : role.name;
        opt.title = describeRole(role);
        agentRoleSelect.appendChild(opt);
      });
      if (mountedContext.roles.length >= 2) {
        const teamOpt = document.createElement("option");
        teamOpt.value = "__TEAM__";
        teamOpt.textContent = `Run Team Pipeline (${mountedContext.roles.length} agents)`;
        teamOpt.title = describeTeam();
        agentRoleSelect.appendChild(teamOpt);
      }
      agentRoleWrap.classList.remove("hidden");
    } else {
      agentRoleWrap.classList.add("hidden");
    }
    updateRoleDescription();
  } catch (err) {
    workspaceStatus.textContent = `Workspace error: ${err.message}`;
  }
}

async function refreshWebgpuStatus() {
  try {
    const status = await chrome.runtime.sendMessage({ type: "WEBGPU_STATUS" });
    const selectedModel = popupWebgpuModel.value;
    if (status?.loaded) {
      isWebgpuLoaded = true;
      unloadWebgpuBtn.classList.remove("hidden");
      unloadWebgpuBtn.disabled = false;
      if (status.modelId !== selectedModel) {
        loadWebgpuBtn.textContent = "Switch to Selected Model";
        loadWebgpuBtn.disabled = false;
        webgpuStatus.textContent = `Currently running ${status.modelId}. Click above to switch.`;
      } else {
        loadWebgpuBtn.textContent = "Local AI Ready (Loaded)";
        loadWebgpuBtn.disabled = true;
        webgpuStatus.textContent = `Running ${status.modelId} locally in browser.`;
      }
      webgpuProgressWrap.classList.add("hidden");
    } else if (status?.loading) {
      isWebgpuLoaded = false;
      unloadWebgpuBtn.classList.add("hidden");
      loadWebgpuBtn.textContent = "Downloading / Loading...";
      loadWebgpuBtn.disabled = true;
      webgpuProgressWrap.classList.remove("hidden");
      webgpuProgressBar.style.width = `${Math.round((status.progress || 0) * 100)}%`;
      webgpuStatus.textContent = status.progressText || "Loading model...";
    } else {
      isWebgpuLoaded = false;
      unloadWebgpuBtn.classList.add("hidden");
      loadWebgpuBtn.textContent = "Load Local AI (Free, Offline)";
      loadWebgpuBtn.disabled = false;
      webgpuStatus.textContent = "Not loaded yet (one-click browser download & cache).";
    }
  } catch {
    isWebgpuLoaded = false;
    webgpuStatus.textContent = "WebGPU status unavailable.";
  } finally {
    syncChatAvailability();
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "WEBGPU_PROGRESS") {
    webgpuProgressWrap.classList.remove("hidden");
    const pct = Math.max(2, Math.round((msg.progress || 0) * 100));
    webgpuProgressBar.style.width = `${pct}%`;
    webgpuStatus.textContent = msg.text || `Loading (${pct}%)...`;
    if (msg.progress >= 1) {
      isWebgpuLoaded = true;
      loadWebgpuBtn.textContent = "Local AI Ready (Loaded)";
      loadWebgpuBtn.disabled = true;
      syncChatAvailability();
    }
  }
});

function buildCombinedAiRule() {
  const activeRules = [];
  aiFilterChips.forEach((chip) => {
    if (chip.classList.contains("active") && chip.dataset.rule) {
      activeRules.push(chip.dataset.rule);
    }
  });
  const custom = aiFilterInput.value.trim();
  if (custom) activeRules.push(custom);
  return activeRules.join("; ");
}

async function saveSettings() {
  settings.enabled = masterToggle.checked;
  settings.filters = {
    scamShield: filterScam.checked,
    ads: filterAds.checked,
    mature: filterMature.checked,
    clutter: filterClutter.checked
  };
  settings.aiFilterTopics = Array.from(aiFilterChips)
    .filter((c) => c.classList.contains("active"))
    .map((c) => c.dataset.topic);
  settings.aiFilterCustom = aiFilterInput.value.trim();
  settings.aiFilterRule = buildCombinedAiRule();
  await chrome.storage.local.set({ settings });
}

[masterToggle, filterScam, filterAds, filterMature, filterClutter].forEach((el) => {
  el.addEventListener("change", async () => {
    await saveSettings();
    if (el === masterToggle) {
      syncMasterState();
    }
  });
});

aiFilterInput.addEventListener("change", saveSettings);

openAboutBtn.addEventListener("click", () => {
  chrome.tabs.create({ url: chrome.runtime.getURL("popup/about.html") });
});

openOptionsBtn.addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

popupWebgpuModel.addEventListener("change", async () => {
  settings.ai = { ...(settings.ai || {}), webgpuModel: popupWebgpuModel.value };
  await chrome.storage.local.set({ settings });
  refreshWebgpuStatus();
});

loadWebgpuBtn.addEventListener("click", async () => {
  loadWebgpuBtn.disabled = true;
  unloadWebgpuBtn.classList.add("hidden");
  loadWebgpuBtn.textContent = "Starting Local AI...";
  webgpuProgressWrap.classList.remove("hidden");
  webgpuProgressBar.style.width = "3%";
  webgpuStatus.textContent = "Preparing WebGPU engine (first download may take 1-2 min)...";

  const res = await chrome.runtime.sendMessage({
    type: "WEBGPU_LOAD_MODEL",
    modelId: popupWebgpuModel.value
  });

  if (res?.ok) {
    isWebgpuLoaded = true;
    loadWebgpuBtn.textContent = "Local AI Ready (Loaded)";
    unloadWebgpuBtn.classList.remove("hidden");
    unloadWebgpuBtn.disabled = false;
    webgpuProgressBar.style.width = "100%";
    webgpuStatus.textContent = `Ready! ${res.modelId} is running locally.`;
  } else {
    isWebgpuLoaded = false;
    loadWebgpuBtn.disabled = false;
    loadWebgpuBtn.textContent = "Retry Load Local AI";
    webgpuStatus.textContent = `Error: ${res?.error || "Failed to load WebGPU model."}`;
  }
  syncChatAvailability();
});

unloadWebgpuBtn.addEventListener("click", async () => {
  unloadWebgpuBtn.disabled = true;
  unloadWebgpuBtn.textContent = "Stopping...";
  const res = await chrome.runtime.sendMessage({ type: "WEBGPU_UNLOAD" });
  unloadWebgpuBtn.textContent = "Stop / Unload Model";
  if (res?.ok) {
    webgpuProgressWrap.classList.add("hidden");
    webgpuProgressBar.style.width = "0%";
    refreshWebgpuStatus();
  } else {
    unloadWebgpuBtn.disabled = false;
    webgpuStatus.textContent = `Unload error: ${res?.error || "Unknown error"}`;
  }
});

scanScamBtn.addEventListener("click", async () => {
  scanScamBtn.disabled = true;
  scamStatus.classList.remove("hidden");
  scamStatus.textContent = "Scanning page with Scam Shield + AI...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.tabs.sendMessage(tab.id, { type: "RUN_SCAM_CHECK" });
    if (res?.ok) {
      scamStatus.textContent = `Risk: ${(res.riskLevel || "low").toUpperCase()} — ${res.aiResult?.reason || (res.signals?.length ? res.signals.join(", ") : "No scam signals found.")}`;
    } else {
      scamStatus.textContent = `Error: ${res?.error || "Could not scan tab."}`;
    }
  } catch (err) {
    scamStatus.textContent = `Error: ${err.message} (Reload the tab if just installed.)`;
  } finally {
    scanScamBtn.disabled = false;
  }
});

function syncActiveChips(topics = []) {
  const set = new Set(topics);
  aiFilterChips.forEach((chip) => {
    chip.classList.toggle("active", set.has(chip.dataset.topic));
  });
}

aiFilterChips.forEach((chip) => {
  chip.addEventListener("click", async () => {
    chip.classList.toggle("active");
    await saveSettings();
    const combined = buildCombinedAiRule();
    if (combined) {
      applyAiFilterRule(combined);
    } else {
      aiFilterStatus.classList.remove("hidden");
      aiFilterStatus.textContent = "All AI topic filters turned off.";
    }
  });
});

async function applyAiFilterRule(rule) {
  aiFilterBtn.disabled = true;
  aiFilterStatus.classList.remove("hidden");
  aiFilterStatus.textContent = "Classifying page items with AI...";
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const res = await chrome.tabs.sendMessage(tab.id, { type: "RUN_AI_FILTER", rule });
    aiFilterStatus.textContent = res?.ok
      ? `Flagged ${res.hiddenCount} matching item(s).`
      : `Error: ${res?.error || "AI filter failed."}`;
  } catch (err) {
    aiFilterStatus.textContent = `Error: ${err.message}`;
  } finally {
    aiFilterBtn.disabled = false;
  }
}

aiFilterBtn.addEventListener("click", async () => {
  await saveSettings();
  const combined = buildCombinedAiRule();
  if (!combined) {
    aiFilterStatus.classList.remove("hidden");
    aiFilterStatus.textContent = "Toggle at least one topic or enter a custom rule.";
    return;
  }
  await applyAiFilterRule(combined);
});

mountFolderBtn?.addEventListener("click", async () => {
  try {
    await window.PageLensWorkspace.mountContextFolder();
    await refreshWorkspace({ requestPermission: true });
  } catch (err) {
    if (err.name !== "AbortError") {
      workspaceStatus.textContent = `Mount error: ${err.message}`;
    }
  }
});

reloadWorkspaceBtn?.addEventListener("click", () => {
  refreshWorkspace({ requestPermission: true });
});

createTemplatesBtn?.addEventListener("click", async () => {
  createTemplatesBtn.disabled = true;
  try {
    const res = await window.PageLensWorkspace.createStarterTemplates();
    await refreshWorkspace({ requestPermission: false });
    if (res.createdCount === 0) {
      workspaceStatus.textContent += " (Starter files already exist.)";
    }
  } catch (err) {
    workspaceStatus.textContent = `Template error: ${err.message}`;
  } finally {
    createTemplatesBtn.disabled = false;
  }
});

unmountFolderBtn?.addEventListener("click", async () => {
  await window.PageLensWorkspace.clearHandle();
  await refreshWorkspace();
});

function buildSystemPrompt(roleOverride = null) {
  const sections = ["You are a helpful, concise assistant answering questions about the current web page."];
  if (!mountedContext?.mounted || mountedContext.needsPermission) {
    return sections[0];
  }
  if (mountedContext.globalInstructions) {
    sections.push(`## Workspace Instructions (AGENTS.md)\n${mountedContext.globalInstructions}`);
  }
  if (mountedContext.rules?.length) {
    const rulesText = mountedContext.rules.map((r) => `### Rule: ${r.name}\n${r.content}`).join("\n\n");
    sections.push(`## Active Rules\n${rulesText}`);
  }
  if (mountedContext.memory) {
    sections.push(`## Saved Context (memory.md)\n${mountedContext.memory.slice(-3000)}`);
  }
  const roleName = roleOverride || agentRoleSelect.value;
  if (roleName && roleName !== "__TEAM__") {
    const role = mountedContext.roles?.find((r) => r.name === roleName);
    if (role) {
      sections.push(`## Active Agent Role: ${role.name}\n${role.instructions}`);
    }
  }
  return sections.join("\n\n");
}

aiAskBtn.addEventListener("click", async () => {
  const question = aiQuestion.value.trim();
  if (!question) return;

  aiAskBtn.disabled = true;
  aiResponse.classList.remove("hidden");
  aiExportActions.classList.add("hidden");
  aiResponse.textContent = "Reading page & asking AI...";

  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    const pageContextRes = await chrome.tabs.sendMessage(tab.id, { type: "EXTRACT_PAGE_CONTEXT" });
    const pageContext = `Title: ${pageContextRes?.title || ""}\nURL: ${pageContextRes?.url || ""}\n\n${pageContextRes?.text || ""}`;

    let finalAnswer = "";
    if (agentRoleSelect.value === "__TEAM__" && mountedContext?.roles?.length >= 2) {
      let handoff = "";
      for (let i = 0; i < mountedContext.roles.length; i += 1) {
        const role = mountedContext.roles[i];
        aiResponse.textContent = `Running ${role.name} (${i + 1}/${mountedContext.roles.length})...`;
        const stepQuestion = handoff
          ? `${question}\n\nPrevious agent output:\n${handoff}`
          : question;
        const reply = await chrome.runtime.sendMessage({
          type: "ASK_AI",
          question: stepQuestion,
          pageContext,
          systemPrompt: buildSystemPrompt(role.name)
        });
        if (!reply?.ok) throw new Error(reply?.error || `Agent ${role.name} failed.`);
        handoff = reply.answer;
      }
      finalAnswer = handoff;
    } else {
      const reply = await chrome.runtime.sendMessage({
        type: "ASK_AI",
        question,
        pageContext,
        systemPrompt: buildSystemPrompt()
      });
      if (!reply?.ok) throw new Error(reply?.error || "Unknown error");
      finalAnswer = reply.answer;
    }

    aiResponse.textContent = finalAnswer;
    lastExportData = {
      title: pageContextRes?.title || "PageLens AI Output",
      url: pageContextRes?.url || "",
      question,
      answer: finalAnswer
    };
    aiExportActions.classList.remove("hidden");
  } catch (err) {
    aiResponse.textContent = `Error: ${err.message}`;
  } finally {
    aiAskBtn.disabled = false;
  }
});

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function markdownToHtml(md) {
  const lines = String(md || "").split(/\r?\n/);
  const out = [];
  let inList = false;

  for (const raw of lines) {
    const line = raw.trim();
    if (!line) {
      if (inList) {
        out.push("</ul>");
        inList = false;
      }
      continue;
    }
    const formatInline = (txt) =>
      escapeHtml(txt)
        .replace(/\*\*(.+?)\*\*/g, "<strong>$1</strong>")
        .replace(/\*(.+?)\*/g, "<em>$1</em>");

    if (/^###\s+/.test(line)) {
      if (inList) { out.push("</ul>"); inList = false; }
      out.push(`<h3>${formatInline(line.replace(/^###\s+/, ""))}</h3>`);
    } else if (/^##\s+/.test(line)) {
      if (inList) { out.push("</ul>"); inList = false; }
      out.push(`<h2>${formatInline(line.replace(/^##\s+/, ""))}</h2>`);
    } else if (/^#\s+/.test(line)) {
      if (inList) { out.push("</ul>"); inList = false; }
      out.push(`<h1>${formatInline(line.replace(/^#\s+/, ""))}</h1>`);
    } else if (/^[-*•]\s+/.test(line)) {
      if (!inList) {
        out.push("<ul>");
        inList = true;
      }
      out.push(`<li>${formatInline(line.replace(/^[-*•]\s+/, ""))}</li>`);
    } else {
      if (inList) { out.push("</ul>"); inList = false; }
      out.push(`<p>${formatInline(line)}</p>`);
    }
  }
  if (inList) out.push("</ul>");
  return out.join("\n");
}

function buildExportHtml(data) {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office" xmlns:w="urn:schemas-microsoft-com:office:word" lang="en">
<head>
<meta charset="UTF-8" />
<title>${escapeHtml(data.title)}</title>
<style>
  body { font-family: Georgia, "Times New Roman", serif; line-height: 1.6; color: #111827; max-width: 740px; margin: 36px auto; padding: 0 20px; }
  h1 { font-size: 22px; margin-bottom: 6px; }
  h2 { font-size: 17px; margin-top: 20px; }
  h3 { font-size: 15px; margin-top: 16px; }
  .meta { font-family: system-ui, sans-serif; font-size: 12px; color: #4b5563; border-bottom: 1px solid #d1d5db; padding-bottom: 10px; margin-bottom: 18px; }
  p { margin: 0 0 12px; }
  ul { margin: 0 0 12px 20px; }
  li { margin-bottom: 4px; }
</style>
</head>
<body>
  <h1>${escapeHtml(data.title)}</h1>
  <div class="meta">
    <div><strong>Prompt:</strong> ${escapeHtml(data.question)}</div>
    ${data.url ? `<div><strong>Source:</strong> ${escapeHtml(data.url)}</div>` : ""}
    <div><strong>Generated:</strong> ${new Date().toLocaleString()}</div>
  </div>
  ${markdownToHtml(data.answer)}
</body>
</html>`;
}

exportWordBtn?.addEventListener("click", () => {
  const html = buildExportHtml(lastExportData);
  const blob = new Blob(["\ufeff", html], { type: "application/msword" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "PageLens-Output.doc";
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
});

exportPdfBtn?.addEventListener("click", async () => {
  const htmlBody = markdownToHtml(lastExportData.answer);
  await chrome.storage.local.set({
    pendingExport: {
      ...lastExportData,
      htmlBody,
      generatedAt: new Date().toLocaleString()
    }
  });
  chrome.tabs.create({ url: chrome.runtime.getURL("popup/export.html") });
});

saveMemoryBtn?.addEventListener("click", async () => {
  if (!lastExportData?.answer) return;
  saveMemoryBtn.disabled = true;
  try {
    const entry = `## ${lastExportData.title} (${new Date().toLocaleString()})\n**Prompt:** ${lastExportData.question}\n\n${lastExportData.answer}`;
    await window.PageLensWorkspace.appendToMemory(entry);
    saveMemoryBtn.textContent = "Saved!";
    await refreshWorkspace({ requestPermission: false });
    setTimeout(() => {
      saveMemoryBtn.textContent = "Save to memory.md";
    }, 2000);
  } catch (err) {
    workspaceStatus.textContent = `Save error: ${err.message}`;
  } finally {
    saveMemoryBtn.disabled = false;
  }
});

pushGithubBtn?.addEventListener("click", async () => {
  if (!lastExportData?.answer) return;
  pushGithubBtn.disabled = true;
  exportStatus.classList.remove("hidden");
  exportStatus.textContent = "Pushing report to GitHub...";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "PUSH_TO_GITHUB",
      report: lastExportData
    });
    if (res?.ok) {
      exportStatus.innerHTML = `Backed up to <a href="${escapeHtml(res.htmlUrl)}" target="_blank" rel="noopener noreferrer" style="color:inherit;">${escapeHtml(res.path)}</a>`;
    } else {
      exportStatus.textContent = `Error: ${res?.error || "GitHub push failed."}`;
    }
  } catch (err) {
    exportStatus.textContent = `Error: ${err.message}`;
  } finally {
    pushGithubBtn.disabled = false;
  }
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings?.newValue) {
    settings = changes.settings.newValue;
    document.documentElement.dataset.theme = settings.theme || "auto";
    syncGithubButton();
  }
});

loadSettings();
