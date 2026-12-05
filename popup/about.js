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

function initScrollSpy() {
  const links = Array.from(document.querySelectorAll(".toc a[href^='#']"));
  const targets = links
    .map((a) => document.getElementById(a.getAttribute("href").slice(1)))
    .filter(Boolean);
  if (!targets.length) return;

  const setActive = (id) => {
    links.forEach((a) => a.classList.toggle("active", a.getAttribute("href") === `#${id}`));
  };
  setActive(targets[0].id);

  const observer = new IntersectionObserver(
    (entries) => {
      const visible = entries
        .filter((e) => e.isIntersecting)
        .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top);
      if (visible.length) setActive(visible[0].target.id);
    },
    { rootMargin: "-10% 0px -70% 0px", threshold: 0 }
  );
  targets.forEach((t) => observer.observe(t));

  links.forEach((a) =>
    a.addEventListener("click", () => setActive(a.getAttribute("href").slice(1)))
  );
}

initScrollSpy();
initAbout();
