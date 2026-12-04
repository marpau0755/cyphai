async function initExport() {
  const { pendingExport } = await chrome.storage.local.get("pendingExport");
  if (!pendingExport) return;

  document.getElementById("doc-title").textContent = pendingExport.title || "PageLens AI Output";
  document.getElementById("doc-prompt").textContent = pendingExport.question || "";
  document.getElementById("doc-date").textContent = pendingExport.generatedAt || "";

  if (pendingExport.url) {
    document.getElementById("doc-url").textContent = pendingExport.url;
  } else {
    document.getElementById("doc-url-row").style.display = "none";
  }

  document.getElementById("doc-body").innerHTML = pendingExport.htmlBody || "";
  setTimeout(() => window.print(), 250);
}

document.getElementById("print-btn").addEventListener("click", () => window.print());
initExport();
