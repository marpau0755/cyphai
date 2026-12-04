const masterToggle = document.getElementById("master-toggle");
const filterScam = document.getElementById("filter-scam");
const filterAds = document.getElementById("filter-ads");
const filterMature = document.getElementById("filter-mature");
const filterClutter = document.getElementById("filter-clutter");
const scanScamBtn = document.getElementById("scan-scam-btn");
const scamStatus = document.getElementById("scam-status");

const openTabBtn = document.getElementById("open-tab");
const openOptionsBtn = document.getElementById("open-options");

const urlParams = new URLSearchParams(location.search);
const pinnedTabId = urlParams.get("tabId") ? Number(urlParams.get("tabId")) : null;
if (pinnedTabId) {
  document.body.classList.add("full-tab");
  openTabBtn?.classList.add("hidden");
}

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

let settings = null;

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
}

async function refreshWebgpuStatus() {
  try {
    const status = await chrome.runtime.sendMessage({ type: "WEBGPU_STATUS" });
    const selectedModel = popupWebgpuModel.value;
    if (status?.loaded) {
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
      unloadWebgpuBtn.classList.add("hidden");
      loadWebgpuBtn.textContent = "Downloading / Loading...";
      loadWebgpuBtn.disabled = true;
      webgpuProgressWrap.classList.remove("hidden");
      webgpuProgressBar.style.width = `${Math.round((status.progress || 0) * 100)}%`;
      webgpuStatus.textContent = status.progressText || "Loading model...";
    } else {
      unloadWebgpuBtn.classList.add("hidden");
      loadWebgpuBtn.textContent = "Load Local AI (Free, Offline)";
      loadWebgpuBtn.disabled = false;
      webgpuStatus.textContent = "Not loaded yet (one-click browser download & cache).";
    }
  } catch {
    webgpuStatus.textContent = "WebGPU status unavailable.";
  }
}

chrome.runtime.onMessage.addListener((msg) => {
  if (msg?.type === "WEBGPU_PROGRESS") {
    webgpuProgressWrap.classList.remove("hidden");
    const pct = Math.max(2, Math.round((msg.progress || 0) * 100));
    webgpuProgressBar.style.width = `${pct}%`;
    webgpuStatus.textContent = msg.text || `Loading (${pct}%)...`;
    if (msg.progress >= 1) {
      loadWebgpuBtn.textContent = "Local AI Ready (Loaded)";
      loadWebgpuBtn.disabled = true;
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
  el.addEventListener("change", saveSettings);
});

aiFilterInput.addEventListener("change", saveSettings);

openTabBtn?.addEventListener("click", async () => {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  const targetUrl = chrome.runtime.getURL(`popup/popup.html?tabId=${tab?.id || ""}`);
  chrome.tabs.create({ url: targetUrl });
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
    loadWebgpuBtn.textContent = "Local AI Ready (Loaded)";
    unloadWebgpuBtn.classList.remove("hidden");
    unloadWebgpuBtn.disabled = false;
    webgpuProgressBar.style.width = "100%";
    webgpuStatus.textContent = `Ready! ${res.modelId} is running locally.`;
  } else {
    loadWebgpuBtn.disabled = false;
    loadWebgpuBtn.textContent = "Retry Load Local AI";
    webgpuStatus.textContent = `Error: ${res?.error || "Failed to load WebGPU model."}`;
  }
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

aiAskBtn.addEventListener("click", async () => {
  const question = aiQuestion.value.trim();
  if (!question) return;

  aiAskBtn.disabled = true;
  aiResponse.classList.remove("hidden");
  aiResponse.textContent = "Reading page & asking AI...";

  try {
    let targetTabId = pinnedTabId;
    if (!targetTabId) {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      targetTabId = tab?.id;
    }
    const pageContextRes = await chrome.tabs.sendMessage(targetTabId, { type: "EXTRACT_PAGE_CONTEXT" });
    const pageContext = `Title: ${pageContextRes?.title || ""}\nURL: ${pageContextRes?.url || ""}\n\n${pageContextRes?.text || ""}`;

    const reply = await chrome.runtime.sendMessage({
      type: "ASK_AI",
      question,
      pageContext
    });

    aiResponse.textContent = reply?.ok ? reply.answer : `Error: ${reply?.error || "Unknown error"}`;
  } catch (err) {
    aiResponse.textContent = `Error: ${err.message}`;
  } finally {
    aiAskBtn.disabled = false;
  }
});

loadSettings();
