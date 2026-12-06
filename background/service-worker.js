const DEFAULT_SETTINGS = {
  enabled: true,
  theme: "auto", // "auto" | "light" | "dark"
  filters: {
    ads: true,
    mature: false,
    clutter: false,
    scamShield: false
  },
  layout: "default", // "default" | "focus" | "compact"
  blockedKeywords: [],
  adCtaKeywords: [
    "learn more",
    "sign up",
    "see details",
    "shop now",
    "get offer",
    "apply now",
    "book now",
    "download",
    "install now",
    "order now",
    "contact us",
    "watch more"
  ],
  aiFilterTopics: [],
  aiFilterRule: "",
  ai: {
    mode: "webgpu", // "webgpu" | "ollama" | "remote" | "openai"
    webgpuModel: "Llama-3.2-1B-Instruct-q4f16_1-MLC",
    webgpuReadyOnce: false,
    endpoint: "http://localhost:11434/v1/chat/completions",
    model: "llama3.2:3b",
    apiKey: ""
  },
  github: {
    repo: "",
    branch: "main",
    folder: "reports",
    token: ""
  }
};

function mergeDefaults(existing = {}) {
  return {
    ...DEFAULT_SETTINGS,
    ...existing,
    filters: {
      ...DEFAULT_SETTINGS.filters,
      ...(existing.filters || {})
    },
    ai: {
      ...DEFAULT_SETTINGS.ai,
      ...(existing.ai || {})
    },
    github: {
      ...DEFAULT_SETTINGS.github,
      ...(existing.github || {})
    }
  };
}

chrome.runtime.onInstalled.addListener(async () => {
  const existing = await chrome.storage.local.get("settings");
  await chrome.storage.local.set({ settings: mergeDefaults(existing.settings) });
  chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});
});

chrome.sidePanel?.setPanelBehavior?.({ openPanelOnActionClick: true }).catch(() => {});

chrome.runtime.onStartup.addListener(async () => {
  const settings = await getSettings();
  if (settings.enabled && settings.ai?.mode === "webgpu" && settings.ai?.webgpuReadyOnce) {
    try {
      await ensureOffscreenDocument();
      await chrome.runtime.sendMessage({
        type: "OFFSCREEN_LOAD_MODEL",
        modelId: settings.ai.webgpuModel
      });
    } catch {
      // Ignore startup warmup errors; will retry on demand
    }
  }
});

let offscreenCreating = null;

async function hasOffscreenDocument() {
  if (!chrome.offscreen) {
    throw new Error("Offscreen API is not supported in this browser. Use Ollama or an OpenAI-compatible endpoint in Settings.");
  }
  if (chrome.runtime.getContexts) {
    const contexts = await chrome.runtime.getContexts({
      contextTypes: ["OFFSCREEN_DOCUMENT"],
      documentUrls: [chrome.runtime.getURL("offscreen/offscreen.html")]
    });
    return contexts.length > 0;
  }
  return false;
}

async function ensureOffscreenDocument() {
  if (await hasOffscreenDocument()) return;

  if (offscreenCreating) {
    await offscreenCreating;
    return;
  }

  offscreenCreating = chrome.offscreen.createDocument({
    url: "offscreen/offscreen.html",
    reasons: ["WORKERS"],
    justification: "Run local WebGPU LLM inference for CyphAI without blocking the UI or sleeping in the service worker."
  });

  try {
    await offscreenCreating;
  } finally {
    offscreenCreating = null;
  }
}

async function getSettings() {
  const { settings } = await chrome.storage.local.get("settings");
  return mergeDefaults(settings);
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message?.type) return;

  if (message.type === "WEBGPU_LOAD_MODEL") {
    (async () => {
      const settings = await getSettings();
      if (!settings.enabled) {
        throw new Error("CyphAI is turned off. Enable the master toggle first.");
      }
      const modelId = message.modelId || settings.ai.webgpuModel;
      await ensureOffscreenDocument();
      const res = await chrome.runtime.sendMessage({
        type: "OFFSCREEN_LOAD_MODEL",
        modelId
      });
      if (res?.ok && !settings.ai?.webgpuReadyOnce) {
        settings.ai.webgpuReadyOnce = true;
        await chrome.storage.local.set({ settings });
      }
      return res;
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "WEBGPU_STATUS") {
    (async () => {
      if (!(await hasOffscreenDocument())) {
        return { ok: true, loaded: false, loading: false, modelId: null };
      }
      return await chrome.runtime.sendMessage({ type: "OFFSCREEN_STATUS" });
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, loaded: false, error: err.message }));
    return true;
  }

  if (message.type === "WEBGPU_UNLOAD") {
    (async () => {
      if (await hasOffscreenDocument()) {
        await chrome.runtime.sendMessage({ type: "OFFSCREEN_UNLOAD" });
        await chrome.offscreen.closeDocument();
      }
      return { ok: true };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "ASK_AI") {
    const systemContent =
      message.systemPrompt ||
      "You are a helpful, concise assistant answering questions about the current web page.";
    const history = Array.isArray(message.history) ? message.history.slice(-6) : [];
    const messages = [
      { role: "system", content: systemContent },
      {
        role: "user",
        content: `Here is the webpage I am viewing:\n${(message.pageContext || "").slice(0, 6500)}`
      },
      {
        role: "assistant",
        content: "Got it. I have read the page. What would you like to know?"
      },
      ...history,
      { role: "user", content: message.question }
    ];
    handleAiChat(messages, null, message.maxTokens)
      .then((answer) => sendResponse({ ok: true, answer }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "ANALYZE_SCAM_PAGE") {
    analyzeScamWithAi(message.pageSummary, message.heuristicSignals)
      .then((result) => sendResponse({ ok: true, result }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "AI_FILTER_ITEMS") {
    classifyItemsWithAi(message.items, message.rule)
      .then((hideIds) => sendResponse({ ok: true, hideIds }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "AUTO_SCAN_ITEMS") {
    autoScanItemsWithAi(message.items, message.scamShield, message.aiFilterRule)
      .then((flags) => sendResponse({ ok: true, flags }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "TEST_AI_CONNECTION") {
    testAiConnection(message.aiConfig)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "UPDATE_THREAT_LIST") {
    updateThreatList(message.sourceKey)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "PUSH_TO_GITHUB") {
    pushReportToGithub(message.report)
      .then((result) => sendResponse({ ok: true, ...result }))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});

async function handleAiChat(messages, overrideAi = null, maxTokens = 4096) {
  const settings = await getSettings();
  if (!overrideAi && !settings.enabled) {
    throw new Error("CyphAI is turned off. Enable the master toggle in the popup.");
  }
  const ai = overrideAi || settings.ai;

  if (ai.mode === "webgpu") {
    const targetModel = ai.webgpuModel || DEFAULT_SETTINGS.ai.webgpuModel;
    await ensureOffscreenDocument();
    const status = await chrome.runtime.sendMessage({ type: "OFFSCREEN_STATUS" });
    if (!status?.loaded || status.modelId !== targetModel) {
      await chrome.runtime.sendMessage({
        type: "OFFSCREEN_LOAD_MODEL",
        modelId: targetModel
      });
    }
    const res = await chrome.runtime.sendMessage({
      type: "OFFSCREEN_CHAT",
      messages,
      maxTokens
    });
    if (!res?.ok) {
      throw new Error(res?.error || "In-browser WebGPU inference failed.");
    }
    return res.answer;
  }

  const endpoint = (ai.endpoint || "").trim();
  if (!endpoint) {
    throw new Error("No API endpoint configured. Open CyphAI Settings.");
  }

  const isLocal = endpoint.includes("localhost") || endpoint.includes("127.0.0.1");
  if (!ai.apiKey && !isLocal && ai.mode === "openai") {
    throw new Error("No API key configured. Open CyphAI Settings to add your key.");
  }

  const headers = { "Content-Type": "application/json" };
  if (ai.apiKey) {
    headers["Authorization"] = `Bearer ${ai.apiKey}`;
  }

  const res = await fetch(endpoint, {
    method: "POST",
    headers,
    body: JSON.stringify({
      model: ai.model || "llama3.2:3b",
      messages,
      temperature: 0.2
    })
  });

  if (!res.ok) {
    const text = await res.text();
    if (res.status === 403 && endpoint.includes("11434")) {
      throw new Error('Ollama blocked the extension origin (403). Start Ollama with OLLAMA_ORIGINS="*" and try again.');
    }
    throw new Error(`LLM request failed (${res.status}): ${text.slice(0, 200)}`);
  }

  const data = await res.json();
  return data?.choices?.[0]?.message?.content || "No response returned.";
}

async function testAiConnection(aiConfig) {
  if (aiConfig?.mode === "webgpu") {
    if (!chrome.offscreen) {
      throw new Error("In-browser WebGPU offscreen runner is unavailable in this browser.");
    }
    const answer = await handleAiChat(
      [{ role: "user", content: 'Reply with only the word "READY".' }],
      aiConfig
    );
    return { message: `In-browser WebGPU model responded: ${answer.slice(0, 60)}` };
  }

  const answer = await handleAiChat(
    [{ role: "user", content: 'Reply with only the word "READY".' }],
    aiConfig
  );
  return { message: `Connected! Model replied: ${answer.slice(0, 60)}` };
}

async function analyzeScamWithAi(pageSummary, heuristicSignals = []) {
  const prompt = [
    "Analyze this webpage snippet for online scam or fraud indicators (tech-support scareware, urgent gift-card/crypto/wire payment demands, impersonation, or credential phishing).",
    `Detected heuristic signals: ${heuristicSignals.join(", ") || "none"}`,
    `Page snippet:\n${(pageSummary || "").slice(0, 3500)}`,
    'Respond ONLY with JSON: {"riskLevel":"low|medium|high","reason":"1 short plain-English sentence","advice":"1 calm sentence telling an everyday user what to do next"}'
  ].join("\n\n");

  const raw = await handleAiChat([
    { role: "system", content: "You are a calm, protective scam-detection assistant. Output valid JSON only." },
    { role: "user", content: prompt }
  ]);

  const match = raw.match(/\{[\s\S]*\}/);
  if (!match) {
    return {
      riskLevel: heuristicSignals.length > 0 ? "medium" : "low",
      reason: raw.slice(0, 180),
      advice: "Pause and verify this page through an official website or trusted family member before clicking or paying."
    };
  }
  try {
    return JSON.parse(match[0]);
  } catch {
    return {
      riskLevel: heuristicSignals.length > 0 ? "medium" : "low",
      reason: "Potential suspicious language detected on this page.",
      advice: "Take a moment to double-check before sharing personal details or sending money."
    };
  }
}

async function classifyItemsWithAi(items = [], rule = "") {
  if (!items.length || !rule.trim()) return [];

  const numbered = items
    .slice(0, 12)
    .map((item) => `[${item.id}] ${item.text.slice(0, 220)}`)
    .join("\n");

  const raw = await handleAiChat([
    {
      role: "system",
      content: "You filter web feed items. Return ONLY a JSON array of numeric IDs that match the user's hide rule, e.g. [1, 4]. Return [] if none match."
    },
    {
      role: "user",
      content: `Hide rule: "${rule.trim()}"\n\nItems:\n${numbered}`
    }
  ]);

  const match = raw.match(/\[[\s\S]*?\]/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]);
    return Array.isArray(parsed) ? parsed.map(String) : [];
  } catch {
    return [];
  }
}

async function autoScanItemsWithAi(items = [], scamShield = false, aiFilterRule = "") {
  if (!items.length || (!scamShield && !aiFilterRule.trim())) return [];

  const numbered = items
    .slice(0, 8)
    .map((item) => `[${item.id}] ${item.text.slice(0, 240)}`)
    .join("\n");

  const criteria = [];
  if (scamShield) {
    criteria.push("scams, phishing, fake tech support, gift-card/crypto/seed-phrase demands, or urgent financial manipulation");
  }
  if (aiFilterRule.trim()) {
    criteria.push(`items matching: "${aiFilterRule.trim()}"`);
  }

  const raw = await handleAiChat([
    {
      role: "system",
      content: 'You are a strict, low-false-positive scam scanner. Most posts are normal and safe—return [] unless an item CLEARLY asks for money, gift cards, crypto, passwords, or urgent action. Return ONLY JSON: [{"id":0,"reason":"specific 4-6 word reason"}].'
    },
    {
      role: "user",
      content: `Only flag items that clearly match ${criteria.join(" OR ")}. Do NOT flag normal personal posts, jokes, or family updates.\n\nItems:\n${numbered}`
    }
  ]);

  const match = raw.match(/\[[\s\S]*\]/);
  if (!match) return [];
  try {
    const parsed = JSON.parse(match[0]);
    if (!Array.isArray(parsed)) return [];
    // Guard against 1B model echoing the prompt's category list verbatim
    return parsed.filter(
      (f) => f && f.reason && !/scam:\s*phishing:/i.test(String(f.reason))
    );
  } catch {
    return [];
  }
}

const THREAT_FEEDS = {
  phishing_army: {
    name: "Phishing Army (Active Phishing Domains)",
    url: "https://phishing.army/download/phishing_army_blocklist.txt"
  },
  openphish: {
    name: "OpenPhish (Community Phishing Feed)",
    url: "https://openphish.com/feed.txt"
  },
  stevenblack: {
    name: "StevenBlack (Unified Adware & Malware)",
    url: "https://raw.githubusercontent.com/StevenBlack/hosts/master/hosts"
  }
};

// Hardcoded safety guardrail so a poisoned or buggy feed can never block major legitimate sites
const SAFE_DOMAIN_ALLOWLIST = new Set([
  "google.com",
  "gmail.com",
  "mail.google.com",
  "youtube.com",
  "microsoft.com",
  "live.com",
  "outlook.com",
  "apple.com",
  "icloud.com",
  "amazon.com",
  "paypal.com",
  "facebook.com",
  "messenger.com",
  "instagram.com",
  "whatsapp.com",
  "github.com",
  "wikipedia.org",
  "chase.com",
  "bankofamerica.com",
  "wellsfargo.com",
  "capitalone.com",
  "discover.com",
  "usbank.com",
  "localhost"
]);

const VALID_HOSTNAME_RE = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/;

async function updateThreatList(sourceKey = "phishing_army") {
  const feed = THREAT_FEEDS[sourceKey] || THREAT_FEEDS.phishing_army;
  const res = await fetch(feed.url, { cache: "no-store" });
  if (!res.ok) {
    throw new Error(`Feed download failed (${res.status}).`);
  }

  const contentType = (res.headers.get("content-type") || "").toLowerCase();
  if (contentType && !contentType.includes("text/plain") && !contentType.includes("application/octet-stream")) {
    throw new Error(`Unexpected feed content-type: ${contentType}`);
  }

  const text = await res.text();
  if (text.length > 10 * 1024 * 1024) {
    throw new Error("Feed exceeded 10 MB safety limit and was rejected.");
  }

  const domains = new Set();
  const MAX_DOMAINS = 50000;
  const lines = text.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim().toLowerCase();
    if (!line || line.startsWith("#") || line.startsWith("!")) continue;

    // Support URLs (OpenPhish), hostfile ("127.0.0.1 bad.com" / "0.0.0.0 bad.com"), and plain domain lines
    let candidate = "";
    if (line.startsWith("http://") || line.startsWith("https://")) {
      try {
        candidate = new URL(line).hostname.toLowerCase();
      } catch {
        continue;
      }
    } else {
      const parts = line.split(/\s+/);
      candidate =
        parts.length >= 2 && (parts[0] === "127.0.0.1" || parts[0] === "0.0.0.0")
          ? parts[1]
          : parts[0];
    }

    if (!candidate || candidate.length > 253 || !VALID_HOSTNAME_RE.test(candidate)) continue;
    if (SAFE_DOMAIN_ALLOWLIST.has(candidate)) continue;

    // Skip if it's a subdomain of an allowlisted root domain
    const blockedByAllowlist = Array.from(SAFE_DOMAIN_ALLOWLIST).some(
      (safe) => candidate.endsWith(`.${safe}`)
    );
    if (blockedByAllowlist) continue;

    domains.add(candidate);
    if (domains.size >= MAX_DOMAINS) break;
  }

  if (domains.size < 50) {
    throw new Error("Feed validation failed: too few valid domains parsed (kept previous list).");
  }

  const payload = {
    domains: Array.from(domains),
    sourceName: feed.name,
    sourceKey,
    updatedAt: new Date().toISOString()
  };

  await chrome.storage.local.set({ threatList: payload });
  return { count: payload.domains.length, sourceName: feed.name, updatedAt: payload.updatedAt };
}

async function pushReportToGithub(report) {
  const settings = await getSettings();
  const gh = settings.github || {};
  const repo = (gh.repo || "").trim().replace(/^https?:\/\/github\.com\//i, "").replace(/\.git$/i, "");
  const branch = (gh.branch || "main").trim();
  const folder = (gh.folder || "reports").trim().replace(/^\/+|\/+$/g, "");
  const token = (gh.token || "").trim();

  if (!repo || !repo.includes("/")) {
    throw new Error("Configure your GitHub repository (owner/repo) in CyphAI Settings.");
  }
  if (!token) {
    throw new Error("Configure your GitHub Personal Access Token in CyphAI Settings.");
  }

  const datePrefix = new Date().toISOString().slice(0, 10);
  const slug = (report?.title || "cyphai-report")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 48) || "report";
  const timeSuffix = new Date().toISOString().slice(11, 19).replace(/:/g, "");
  const filename = `${datePrefix}-${slug}-${timeSuffix}.md`;
  const path = folder ? `${folder}/${filename}` : filename;

  const mdContent = [
    `# ${report?.title || "CyphAI Report"}`,
    "",
    `- **Prompt:** ${report?.question || ""}`,
    report?.url ? `- **Source:** ${report.url}` : null,
    `- **Generated:** ${new Date().toISOString()}`,
    "",
    "---",
    "",
    report?.answer || ""
  ]
    .filter((line) => line !== null)
    .join("\n");

  const bytes = new TextEncoder().encode(mdContent);
  let binary = "";
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  const encodedContent = btoa(binary);

  const apiUrl = `https://api.github.com/repos/${repo}/contents/${path}`;
  const res = await fetch(apiUrl, {
    method: "PUT",
    headers: {
      Authorization: `Bearer ${token}`,
      Accept: "application/vnd.github+json",
      "Content-Type": "application/json"
    },
    body: JSON.stringify({
      message: `Add CyphAI report: ${filename}`,
      content: encodedContent,
      branch
    })
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`GitHub push failed (${res.status}): ${errText.slice(0, 180)}`);
  }

  const data = await res.json();
  return {
    path,
    htmlUrl: data?.content?.html_url || `https://github.com/${repo}/blob/${branch}/${path}`
  };
}
