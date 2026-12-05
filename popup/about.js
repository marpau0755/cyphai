async function initAbout() {
  const { settings } = await chrome.storage.local.get("settings");
  document.documentElement.dataset.theme = settings?.theme || "auto";
}

chrome.storage.onChanged.addListener((changes, area) => {
  if (area === "local" && changes.settings?.newValue) {
    document.documentElement.dataset.theme = changes.settings.newValue.theme || "auto";
  }
});

document.getElementById("open-settings-btn").addEventListener("click", () => {
  chrome.runtime.openOptionsPage();
});

initAbout();
