import { CreateMLCEngine } from "../vendor/webllm.js";

let engine = null;
let loadedModelId = null;
let loadingPromise = null;
let lastProgress = { progress: 0, text: "" };

function broadcastProgress(payload) {
  lastProgress = { progress: payload.progress ?? 0, text: payload.text || "" };
  chrome.runtime.sendMessage({
    type: "WEBGPU_PROGRESS",
    ...payload
  }).catch(() => {
    // Popup/options may not be open; ignore
  });
}

async function loadModel(modelId) {
  if (!navigator.gpu) {
    throw new Error("WebGPU is not available in this browser/GPU. Switch to Local Ollama in Settings.");
  }

  if (engine && loadedModelId === modelId) {
    return { ok: true, modelId, alreadyLoaded: true };
  }

  if (loadingPromise) {
    return await loadingPromise;
  }

  loadingPromise = (async () => {
    try {
      if (engine) {
        await engine.unload();
        engine = null;
        loadedModelId = null;
      }

      broadcastProgress({ progress: 0.01, text: `Initializing ${modelId}...`, modelId });

      engine = await CreateMLCEngine(modelId, {
        initProgressCallback: (report) => {
          broadcastProgress({
            progress: report.progress || 0,
            text: report.text || "Loading model...",
            modelId
          });
        }
      });

      loadedModelId = modelId;
      broadcastProgress({ progress: 1, text: "Local model ready!", modelId });
      return { ok: true, modelId };
    } finally {
      loadingPromise = null;
    }
  })();

  return await loadingPromise;
}

chrome.runtime.onMessage.addListener((message, _sender, sendResponse) => {
  if (!message?.type) return;

  if (message.type === "OFFSCREEN_STATUS") {
    sendResponse({
      ok: true,
      loaded: Boolean(engine && loadedModelId),
      loading: Boolean(loadingPromise),
      modelId: loadedModelId,
      progress: lastProgress.progress,
      progressText: lastProgress.text
    });
    return;
  }

  if (message.type === "OFFSCREEN_LOAD_MODEL") {
    loadModel(message.modelId)
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "OFFSCREEN_CHAT") {
    (async () => {
      if (!engine) {
        throw new Error("Local WebGPU model is not loaded yet.");
      }
      const reply = await engine.chat.completions.create({
        messages: message.messages,
        temperature: 0.2,
        max_tokens: 4096
      });
      return { ok: true, answer: reply?.choices?.[0]?.message?.content || "No response." };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }

  if (message.type === "OFFSCREEN_UNLOAD") {
    (async () => {
      if (engine) {
        await engine.unload();
        engine = null;
        loadedModelId = null;
      }
      lastProgress = { progress: 0, text: "" };
      return { ok: true };
    })()
      .then((res) => sendResponse(res))
      .catch((err) => sendResponse({ ok: false, error: err.message }));
    return true;
  }
});
