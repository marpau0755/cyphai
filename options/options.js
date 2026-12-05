const themeSelectEl = document.getElementById("theme-select");
const aiModeEl = document.getElementById("ai-mode");
const webgpuSection = document.getElementById("webgpu-section");
const httpSection = document.getElementById("http-section");
const webgpuModelEl = document.getElementById("webgpu-model");
const aiEndpointEl = document.getElementById("ai-endpoint");
const aiModelEl = document.getElementById("ai-model");
const aiKeyEl = document.getElementById("ai-key");
const ollamaTip = document.getElementById("ollama-tip");

const testBtn = document.getElementById("test-btn");
const unloadBtn = document.getElementById("unload-btn");
const testStatusEl = document.getElementById("test-status");

const ghRepoEl = document.getElementById("gh-repo");
const ghBranchEl = document.getElementById("gh-branch");
const ghFolderEl = document.getElementById("gh-folder");
const ghTokenEl = document.getElementById("gh-token");

const aiFilterRuleEl = document.getElementById("ai-filter-rule");
const threatSourceEl = document.getElementById("threat-source");
const updateThreatBtn = document.getElementById("update-threat-btn");
const threatStatusEl = document.getElementById("threat-status");
const adCtaGridEl = document.getElementById("ad-cta-grid");
const blockedKeywordsEl = document.getElementById("blocked-keywords");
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
});

async function load() {
  const { settings, threatList } = await chrome.storage.local.get(["settings", "threatList"]);
  const theme = settings?.theme || "auto";
  themeSelectEl.value = theme;
  document.documentElement.dataset.theme = theme;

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

  aiFilterRuleEl.value = settings?.aiFilterRule || "";
  blockedKeywordsEl.value = (settings?.blockedKeywords || []).join("\n");

  const gh = settings?.github || {};
  ghRepoEl.value = gh.repo || "";
  ghBranchEl.value = gh.branch || "main";
  ghFolderEl.value = gh.folder || "reports";
  ghTokenEl.value = gh.token || "";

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

themeSelectEl.addEventListener("change", () => {
  document.documentElement.dataset.theme = themeSelectEl.value;
});

saveBtn.addEventListener("click", async () => {
  const { settings } = await chrome.storage.local.get("settings");
  const next = settings || {};

  next.theme = themeSelectEl.value || "auto";

  next.blockedKeywords = blockedKeywordsEl.value
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  next.adCtaKeywords = Array.from(adCtaGridEl.querySelectorAll("input:checked")).map((cb) => cb.value);

  next.aiFilterRule = aiFilterRuleEl.value.trim();
  next.ai = buildAiConfig();
  next.github = {
    repo: ghRepoEl.value.trim(),
    branch: ghBranchEl.value.trim() || "main",
    folder: ghFolderEl.value.trim() || "reports",
    token: ghTokenEl.value.trim()
  };

  await chrome.storage.local.set({ settings: next });
  statusEl.textContent = "Saved!";
  setTimeout(() => {
    statusEl.textContent = "";
  }, 2000);
});

testBtn.addEventListener("click", async () => {
  testBtn.disabled = true;
  testStatusEl.textContent = "Testing connection (WebGPU may download on first run)...";
  try {
    const res = await chrome.runtime.sendMessage({
      type: "TEST_AI_CONNECTION",
      aiConfig: buildAiConfig()
    });
    testStatusEl.textContent = res?.ok ? res.message : `Error: ${res?.error || "Test failed"}`;
  } catch (err) {
    testStatusEl.textContent = `Error: ${err.message}`;
  } finally {
    testBtn.disabled = false;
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

load();
