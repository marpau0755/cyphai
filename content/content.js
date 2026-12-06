(() => {
  const ROOT = document.documentElement;
  const SITE = window.PageLensSites?.getActiveConfig?.() || {
    id: "generic",
    isWebmail: false,
    postSelectors: "article, [role='article'], .post, .feed-item, section, [data-email-message]",
    adSelectors: [
      "[data-ad]",
      '[id^="google_ads_"]',
      'iframe[src*="doubleclick.net"]',
      'iframe[src*="googlesyndication"]',
      'a[aria-label="Sponsored"]',
      ".sponsored-post",
      '[data-sponsored="true"]'
    ],
    clutterSelectors: []
  };
  let currentSettings = null;
  let observer = null;
  let scanTimer = null;
  let scamDismissed = false;
  let lastAiScamResult = null;
  let aiScanInFlight = false;
  let threatDomainSet = new Set(["example-malware-test.invalid"]);

  const SCAM_PATTERNS = [
    { label: "Fake security / tech-support alert", regex: /(your (pc|computer|device) is (infected|locked)|windows defender alert|call (microsoft|apple|support) immediately|error code 0x|do not shut down)/i },
    { label: "Fake invoice / subscription callback scam", regex: /(norton|mcafee|geek ?squad|paypal|amazon|apple|best ?buy)[\s\S]{0,100}(auto[- ]?renew|invoice|charged|debited|subscription|toll[- ]?free|call (us|support|\+?1))/i },
    { label: "Urgent account suspension / verify phishing", regex: /(account (will be |is )?(suspended|locked|closed|terminated)|verify your (identity|account|payment) immediately|confirm your password|update your billing)/i },
    { label: "Gift card payment demand", regex: /(apple gift card|google play (gift )?card|steam card|target gift card|buy gift cards? and (send|read|share))/i },
    { label: "Urgent wire / crypto transfer demand", regex: /(wire transfer immediately|bitcoin atm|send (crypto|bitcoin|usdt|seed phrase)|act within \d+ minutes|account (will be|is) suspended)/i },
    { label: "Secrecy / isolation pressure", regex: /(do not tell anyone|keep this confidential|stay on the line)/i },
    { label: "Unsolicited photo/file link lure", regex: /(sending (this one|you)|shared a|view (the )?|open (the )?).{0,45}(photograph|photo|image|document|file|voicemail|fax)[\s\S]{0,60}https?:\/\//i }
  ];

  const MESSAGE_CONTAINER_SELECTOR = [
    "[data-message-id]",
    "div.a3s.aiL",
    '[role="region"][aria-label*="Message body" i]',
    '[aria-label="Email message" i]',
    '[data-testid="msg-container"]',
    "[data-email-message]"
  ].join(", ");

  function isWebmailOrMessenger() {
    return Boolean(SITE.isWebmail);
  }

  function loadThreatSet(threatList) {
    const next = new Set(["example-malware-test.invalid"]);
    if (Array.isArray(threatList?.domains)) {
      for (const d of threatList.domains) {
        if (typeof d === "string" && d) next.add(d);
      }
    }
    threatDomainSet = next;
  }

  function isThreatDomain(hostname) {
    const host = (hostname || "").toLowerCase();
    if (!host) return false;
    if (threatDomainSet.has(host)) return true;
    const parts = host.split(".");
    for (let i = 1; i < parts.length - 1; i += 1) {
      if (threatDomainSet.has(parts.slice(i).join("."))) return true;
    }
    return false;
  }

  async function init() {
    const { settings, threatList } = await chrome.storage.local.get(["settings", "threatList"]);
    loadThreatSet(threatList);
    if (settings) {
      applySettings(settings);
    }

    chrome.storage.onChanged.addListener((changes, area) => {
      if (area === "local" && changes.threatList?.newValue) {
        loadThreatSet(changes.threatList.newValue);
      }
      if (area === "local" && changes.settings?.newValue) {
        applySettings(changes.settings.newValue);
      }
    });

    chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
      if (msg?.type === "EXTRACT_PAGE_CONTEXT") {
        const text = (document.body?.innerText || "").replace(/\s+/g, " ").trim();
        sendResponse({
          title: document.title,
          url: location.href,
          text: text.slice(0, 12000)
        });
        return;
      }

      if (msg?.type === "RUN_SCAM_CHECK") {
        runScamShield({ useAi: true, forceBanner: true })
          .then((res) => sendResponse({ ok: true, ...res }))
          .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
      }

      if (msg?.type === "RUN_AI_FILTER") {
        runAiContentFilter(msg.rule)
          .then((count) => sendResponse({ ok: true, hiddenCount: count }))
          .catch((err) => sendResponse({ ok: false, error: err.message }));
        return true;
      }
    });
  }

  function isContentShieldActive(s = currentSettings) {
    return Boolean(s?.enabled && s?.contentShieldEnabled);
  }

  function applySettings(settings) {
    currentSettings = settings;
    const shieldOn = isContentShieldActive(settings);

    ROOT.classList.toggle("pagelens-enabled", shieldOn);
    ROOT.classList.toggle("pagelens-filter-ads", Boolean(shieldOn && settings.filters?.ads));
    ROOT.classList.toggle("pagelens-filter-mature", Boolean(shieldOn && settings.filters?.mature));
    ROOT.classList.toggle("pagelens-filter-clutter", Boolean(shieldOn && settings.filters?.clutter));

    ROOT.classList.remove("pagelens-layout-default", "pagelens-layout-focus", "pagelens-layout-compact");
    if (shieldOn && settings.layout) {
      ROOT.classList.add(`pagelens-layout-${settings.layout}`);
    }

    if (SITE.skipDomScan) {
      return;
    }

    scanDom();
    ensureObserver();

    if (!SITE.skipScamScan && shieldOn && settings.filters?.scamShield && !scamDismissed) {
      const canAutoAi = isAiConfiguredForAuto();
      runScamShield({ useAi: canAutoAi && !lastAiScamResult, forceBanner: false });
    } else {
      removeScamBanner();
    }

    if (!SITE.skipScamScan && shieldOn && (settings.filters?.scamShield || settings.aiFilterRule)) {
      autoScanWithAi();
    }
  }

  function isAiConfiguredForAuto() {
    const ai = currentSettings?.ai;
    if (!ai) return false;
    if (ai.mode === "webgpu") return Boolean(ai.webgpuReadyOnce);
    return Boolean(ai.endpoint);
  }

  function ensureObserver() {
    if (observer || !document.body) return;
    observer = new MutationObserver((mutations) => {
      const relevant = mutations.some((m) => {
        const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
        return !el?.closest?.("#pagelens-scam-banner, .pagelens-flag-overlay");
      });
      if (!relevant) return;

      clearTimeout(scanTimer);
      scanTimer = setTimeout(() => {
        scanDom();
        if (isContentShieldActive() && currentSettings?.filters?.scamShield && !scamDismissed) {
          runScamShield({ useAi: false, forceBanner: false });
        }
        if (isContentShieldActive() && (currentSettings?.filters?.scamShield || currentSettings?.aiFilterRule)) {
          autoScanWithAi();
        }
      }, 350);
    });
    observer.observe(document.body, { childList: true, subtree: true });

    let scrollTimer = null;
    window.addEventListener(
      "scroll",
      () => {
        clearTimeout(scrollTimer);
        scrollTimer = setTimeout(() => {
          if (!isContentShieldActive()) return;
          scanDom();
          if (currentSettings?.filters?.scamShield || currentSettings?.aiFilterRule) {
            autoScanWithAi();
          }
        }, 300);
      },
      { passive: true }
    );
  }

  function scanDom() {
    document.querySelectorAll(".pagelens-hidden:not(.pagelens-ai-hidden)").forEach((el) => {
      el.classList.remove("pagelens-hidden");
    });

    if (!isContentShieldActive()) {
      document.querySelectorAll(".pagelens-ai-hidden").forEach((el) => {
        el.classList.remove("pagelens-hidden", "pagelens-ai-hidden");
      });
      document.querySelectorAll(".pagelens-flagged").forEach(unflagElement);
      return;
    }

    if (currentSettings.filters?.ads) {
      if (SITE.useFacebookObfuscatedAdCheck) {
        hideFacebookAds();
      } else {
        (SITE.adSelectors || []).forEach((selector) => {
          try {
            document.querySelectorAll(selector).forEach((el) => {
              const postRoot = SITE.postSelectors ? el.closest(SITE.postSelectors) : null;
              (postRoot || el).classList.add("pagelens-hidden");
            });
          } catch {
            // Ignore unsupported selectors
          }
        });

        if (Array.isArray(SITE.adLabelText) && SITE.adLabelText.length > 0 && SITE.postSelectors) {
          const labelSet = new Set(SITE.adLabelText.map((s) => s.toLowerCase()));
          document.querySelectorAll(SITE.postSelectors).forEach((post) => {
            if (post.classList.contains("pagelens-hidden")) return;
            const spans = post.querySelectorAll("span, a");
            const limit = Math.min(spans.length, 30);
            for (let i = 0; i < limit; i += 1) {
              const t = (spans[i].innerText || "").trim().toLowerCase();
              if (labelSet.has(t)) {
                post.classList.add("pagelens-hidden");
                break;
              }
            }
          });
        }
      }
    }

    if (currentSettings.filters?.clutter && Array.isArray(SITE.clutterSelectors)) {
      SITE.clutterSelectors.forEach((selector) => {
        try {
          document.querySelectorAll(selector).forEach((el) => el.classList.add("pagelens-hidden"));
        } catch {
          // Ignore unsupported selectors
        }
      });
    }

    const keywords = (currentSettings.blockedKeywords || [])
      .map((k) => k.trim().toLowerCase())
      .filter(Boolean);

    if (keywords.length > 0) {
      const candidates = document.querySelectorAll("article, [role='article'], li, section, .post, .feed-item");
      candidates.forEach((el) => {
        if (el.id === "pagelens-scam-banner") return;
        const text = (el.innerText || "").toLowerCase();
        if (keywords.some((kw) => text.includes(kw))) {
          el.classList.add("pagelens-hidden");
        }
      });
    }

    // Immediate zero-click heuristic flagging (blur + disable clicks) on dangerous blocks
    if (!SITE.skipScamScan && currentSettings.filters?.scamShield) {
      const blocks = document.querySelectorAll(
        `article, [role='article'], .post, .feed-item, section, [data-scareware-overlay], .scareware-overlay, ${MESSAGE_CONTAINER_SELECTOR}`
      );
      blocks.forEach((el) => {
        if (el.id === "pagelens-scam-banner" || el.classList.contains("pagelens-hidden")) return;
        // In Gmail, prefer the outer [data-message-id] if .a3s.aiL is inside it
        if (el.matches("div.a3s.aiL") && el.closest("[data-message-id]")) return;
        const text = el.innerText || "";
        const hit = SCAM_PATTERNS.find((rule) => rule.regex.test(text));
        if (hit) {
          flagElement(el, hit.label);
          return;
        }

        // Webmail-specific check: sender display name vs. email mismatch with external link
        if (isWebmailOrMessenger()) {
          const senderEl = el.querySelector("[email][name]");
          if (senderEl && el.querySelector('a[href^="http"]')) {
            const name = (senderEl.getAttribute("name") || "").toLowerCase();
            const email = (senderEl.getAttribute("email") || "").toLowerCase();
            const words = name.split(/\s+/).filter((w) => w.length >= 3);
            if (words.length >= 2 && email && !words.some((w) => email.includes(w))) {
              flagElement(el, `Sender name ("${senderEl.getAttribute("name")}") doesn't match email (${email})`);
            }
          }
        }
      });
    }
  }

  function getVisibleText(el) {
    const walker = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    let out = "";
    let node;
    while ((node = walker.nextNode())) {
      const parent = node.parentElement;
      if (!parent) continue;
      const rect = parent.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) continue;
      const style = getComputedStyle(parent);
      if (style.display === "none" || style.visibility === "hidden" || style.opacity === "0" || parseFloat(style.fontSize) === 0) {
        continue;
      }
      out += node.nodeValue;
    }
    return out.replace(/\s+/g, " ").trim();
  }

  function findFacebookPostRoot(el) {
    const direct = el.closest('[data-pagelet^="FeedUnit_"], [aria-posinset], [role="feed"] > div');
    if (direct && direct.offsetHeight <= 2600) return direct;

    const ignoreDyn = el.closest('[data-visualcompletion="ignore-dynamic"]');
    if (ignoreDyn && ignoreDyn.offsetHeight >= 120 && ignoreDyn.offsetHeight <= 2600 && ignoreDyn.offsetWidth <= 900) {
      return ignoreDyn;
    }

    const rail = el.closest('[role="complementary"], [data-pagelet="RightRail"]');
    if (rail) {
      let curr = el;
      let best = null;
      while (curr && curr !== rail) {
        if (curr.offsetWidth >= 200 && curr.offsetHeight >= 80 && curr.offsetHeight <= 2600) {
          best = curr;
        }
        curr = curr.parentElement;
      }
      return best || rail;
    }

    // Fallback: walk up to the outermost card wrapper (<= 900px wide, <= 2600px tall) below [role="main"]
    let curr = el;
    let best = null;
    while (curr && curr !== document.body && curr.getAttribute("role") !== "main") {
      if (
        curr.offsetWidth >= 200 &&
        curr.offsetWidth <= 900 &&
        curr.offsetHeight >= 80 &&
        curr.offsetHeight <= 2600
      ) {
        best = curr;
      }
      curr = curr.parentElement;
    }
    return best;
  }

  function hideFacebookUnit(el) {
    const root = findFacebookPostRoot(el);
    if (root && !root.classList.contains("pagelens-hidden")) {
      root.classList.add("pagelens-hidden");
    }
  }

  function hideFacebookAds() {
    // 1. Direct ad attributes anywhere in the feed (cta-* rendering role, not generic story roles)
    document
      .querySelectorAll(
        '[data-ad-rendering-role^="cta"], a[aria-label="Ad"], a[aria-label="Sponsored"], a[href*="/ads/"], a[href*="ad_id="], [aria-label="Hide ad" i], [aria-label*="seeing this ad" i]'
      )
      .forEach(hideFacebookUnit);

    // 2. Visible "Ad" / "Sponsored" header labels (defeats hidden-span letter splitting & ::after)
    document.querySelectorAll("a, span, h2, h3, h4, b, strong").forEach((node) => {
      if (node.closest(".pagelens-hidden")) return;
      if (node.children.length > 45) return; // skip huge containers while allowing obfuscated letter spans
      const txt = getVisibleText(node);
      if (txt === "Ad" || txt === "Sponsored" || /^Ad\s*·/.test(txt) || /^Sponsored\s*·/.test(txt)) {
        hideFacebookUnit(node);
        return;
      }
      const after = getComputedStyle(node, "::after").content;
      const before = getComputedStyle(node, "::before").content;
      if (after === '"Ad"' || after === '"Sponsored"' || before === '"Ad"' || before === '"Sponsored"') {
        hideFacebookUnit(node);
      }
    });

    // 3. Ad CTA buttons/labels ("Learn more", "Sign up", "See details", etc.) configurable in Settings
    const ctaList = Array.isArray(currentSettings?.adCtaKeywords)
      ? currentSettings.adCtaKeywords
      : [
          "sign up",
          "learn more",
          "shop now",
          "see details",
          "get offer",
          "apply now",
          "book now",
          "download",
          "install now",
          "order now",
          "contact us",
          "watch more"
        ];
    const CTA_LABELS = new Set(ctaList.map((k) => String(k).trim().toLowerCase()).filter(Boolean));
    if (CTA_LABELS.size > 0) {
      document.querySelectorAll("span, a, div").forEach((el) => {
        if (el.children.length > 1) return;
        if (el.closest(".pagelens-hidden")) return;
        const label = (el.innerText || el.getAttribute("aria-label") || "")
          .replace(/\s+/g, " ")
          .trim()
          .toLowerCase();
        if (CTA_LABELS.has(label)) {
          hideFacebookUnit(el);
        }
      });
    }
  }

  function flagElement(el, reason) {
    if (el.classList.contains("pagelens-flagged")) return;
    el.dataset.pagelensReason = reason || "Suspicious content";
    el.classList.add("pagelens-flagged");
  }

  function unflagElement(el) {
    el.classList.remove("pagelens-flagged", "pagelens-revealed");
    delete el.dataset.pagelensReason;
  }

  const AI_SCAM_PREFILTER = /(http|bit\.ly|gift card|crypto|bitcoin|usdt|seed phrase|wallet|airdrop|wire transfer|bank|account|suspend|verify|password|login|support|error code|urgent|act now|act within|dm me|whatsapp|telegram|won a|claim your|prize|investment|guaranteed return)/i;

  async function autoScanWithAi() {
    if (aiScanInFlight || !isAiConfiguredForAuto()) return;

    const hasCustomRule = Boolean((currentSettings?.aiFilterRule || "").trim());
    const scamOn = Boolean(currentSettings?.filters?.scamShield);
    if (!hasCustomRule && !scamOn) return;

    const selector = SITE.postSelectors || "article, [role='article'], .post, .feed-item, section";

    const candidates = Array.from(document.querySelectorAll(selector)).filter((el) => {
      if (
        el.id === "pagelens-scam-banner" ||
        el.classList.contains("pagelens-hidden") ||
        el.classList.contains("pagelens-flagged") ||
        el.dataset.pagelensScanned
      ) {
        return false;
      }
      const text = (el.innerText || "").trim();
      if (text.length <= 25 || text.length > 3500) return false;
      // Skip outer layout containers that wrap multiple posts
      if (el.tagName === "SECTION" && el.querySelector("article, [role='article'], [aria-posinset]")) {
        return false;
      }
      // Only send to AI if user set a custom filter rule OR post has a suspicious trigger word/link
      return hasCustomRule || AI_SCAM_PREFILTER.test(text);
    });

    if (candidates.length === 0) return;

    aiScanInFlight = true;
    const batch = candidates.slice(0, 8);
    batch.forEach((el) => {
      el.dataset.pagelensScanned = "1";
    });

    try {
      const items = batch.map((el, idx) => ({
        id: idx,
        text: (el.innerText || "").replace(/\s+/g, " ").trim()
      }));

      const reply = await chrome.runtime.sendMessage({
        type: "AUTO_SCAN_ITEMS",
        items,
        scamShield: Boolean(currentSettings?.filters?.scamShield),
        aiFilterRule: currentSettings?.aiFilterRule || ""
      });

      if (reply?.ok && Array.isArray(reply.flags)) {
        reply.flags.forEach((flag) => {
          const target = batch[Number(flag?.id)];
          if (target) {
            flagElement(target, flag.reason || "Flagged by Local AI");
          }
        });
      }
    } catch {
      // Silent fail on background auto-scan
    } finally {
      aiScanInFlight = false;
    }
  }

  function detectScamHeuristics() {
    const bodyText = (document.body?.innerText || "").slice(0, 15000);
    const signals = [];
    for (const rule of SCAM_PATTERNS) {
      if (rule.regex.test(bodyText)) {
        signals.push(rule.label);
      }
    }
    return { signals, bodyText };
  }

  async function runScamShield({ useAi = false, forceBanner = false } = {}) {
    const { signals, bodyText } = detectScamHeuristics();
    if (signals.length === 0 && !forceBanner) {
      removeScamBanner();
      return { signals: [], riskLevel: "low" };
    }

    let aiResult = lastAiScamResult;
    if (useAi) {
      try {
        const reply = await chrome.runtime.sendMessage({
          type: "ANALYZE_SCAM_PAGE",
          pageSummary: bodyText.slice(0, 3500),
          heuristicSignals: signals
        });
        if (reply?.ok && reply.result) {
          aiResult = reply.result;
          lastAiScamResult = aiResult;
        }
      } catch {
        // Keep heuristic banner if AI is unavailable
      }
    }

    showScamBanner({ signals, aiResult });
    return {
      signals,
      riskLevel: aiResult?.riskLevel || (signals.length > 0 ? "high" : "low"),
      aiResult
    };
  }

  function showScamBanner({ signals, aiResult }) {
    if (!document.body) return;
    let banner = document.getElementById("pagelens-scam-banner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "pagelens-scam-banner";
      document.body.appendChild(banner);
    }

    const risk = (aiResult?.riskLevel || (signals.length > 0 ? "high" : "low")).toUpperCase();
    const headline =
      risk === "LOW" && signals.length === 0
        ? "CyphAI Scam Shield: Looks Safe"
        : "CyphAI Scam Shield: Pause & Double-Check";

    const details = aiResult
      ? `${aiResult.reason} ${aiResult.advice}`
      : `Detected red flags: ${signals.join(", ")}. Suspicious blocks on this page have been blurred and clicks disabled.`;

    banner.innerHTML = `
      <div class="pl-banner-head">
        <span class="pl-banner-title">🛡️ ${escapeHtml(headline)}</span>
        <button class="pl-btn-secondary" data-action="dismiss">Dismiss</button>
      </div>
      <div class="pl-banner-body">${escapeHtml(details)}</div>
      <div class="pl-banner-actions">
        <button class="pl-btn-primary" data-action="ai-check">${aiResult ? "Re-run Local AI Check" : "Analyze Deeper with Local AI"}</button>
      </div>
    `;

    banner.querySelector('[data-action="dismiss"]').addEventListener("click", () => {
      scamDismissed = true;
      removeScamBanner();
    });

    const aiBtn = banner.querySelector('[data-action="ai-check"]');
    aiBtn.addEventListener("click", async () => {
      aiBtn.disabled = true;
      aiBtn.textContent = "Checking with Local AI...";
      try {
        await runScamShield({ useAi: true, forceBanner: true });
      } catch (err) {
        aiBtn.textContent = `AI check unavailable: ${err.message}`;
      }
    });
  }

  function removeScamBanner() {
    document.getElementById("pagelens-scam-banner")?.remove();
  }

  async function runAiContentFilter(ruleText) {
    const rule = (ruleText ?? currentSettings?.aiFilterRule ?? "").trim();
    if (!rule) return 0;

    const candidates = Array.from(
      document.querySelectorAll("article, [role='article'], [aria-posinset], [role='feed'] > div, .post, .feed-item, section")
    ).filter((el) => el.id !== "pagelens-scam-banner" && !el.classList.contains("pagelens-hidden"));

    if (candidates.length === 0) return 0;

    const items = candidates.slice(0, 12).map((el, idx) => ({
      id: String(idx),
      text: (el.innerText || "").replace(/\s+/g, " ").trim()
    }));

    const reply = await chrome.runtime.sendMessage({
      type: "AI_FILTER_ITEMS",
      items,
      rule
    });

    if (!reply?.ok) {
      throw new Error(reply?.error || "AI filter request failed.");
    }

    let hiddenCount = 0;
    (reply.hideIds || []).forEach((id) => {
      const idx = Number(id);
      if (Number.isInteger(idx) && candidates[idx]) {
        flagElement(candidates[idx], `Matched rule: ${rule}`);
        hiddenCount += 1;
      }
    });

    return hiddenCount;
  }

  function escapeHtml(str) {
    return String(str || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setupLinkClickGuard() {
    const SHORTENERS = new Set(["bit.ly", "tinyurl.com", "t.co", "cutt.ly", "rb.gy", "is.gd", "ow.ly"]);
    const BRAND_DOMAINS = [
      ["paypal", "paypal.com"],
      ["amazon", "amazon.com"],
      ["apple", "apple.com"],
      ["microsoft", "microsoft.com"],
      ["google", "google.com"],
      ["chase", "chase.com"],
      ["bank of america", "bankofamerica.com"],
      ["wells fargo", "wellsfargo.com"],
      ["norton", "norton.com"],
      ["netflix", "netflix.com"]
    ];

    document.addEventListener(
      "click",
      (e) => {
        if (!isContentShieldActive() || !currentSettings?.filters?.scamShield) return;
        const link = e.target?.closest?.("a[href]");
        if (!link) return;
        if (link.closest("#pagelens-scam-banner, #pagelens-link-guard")) return;

        // Check local threat list globally on any site, and brand/shortener checks in webmail/messengers
        let url;
        try {
          url = new URL(link.href, location.href);
        } catch {
          return;
        }
        if (url.protocol !== "http:" && url.protocol !== "https:") return;

        const host = url.hostname.toLowerCase();
        if (isThreatDomain(host)) {
          e.preventDefault();
          e.stopPropagation();
          showLinkGuardModal(
            url.href,
            host,
            "This domain is listed on your local open-source malware/phishing threat list."
          );
          return;
        }

        // Remaining heuristic link checks apply inside webmail/messengers or test email blocks
        if (!isWebmailOrMessenger() && !link.closest(MESSAGE_CONTAINER_SELECTOR)) return;

        const linkText = (link.innerText || "").toLowerCase();
        let reason = null;

        if (/^\d{1,3}(\.\d{1,3}){3}$/.test(host)) {
          reason = "This link goes to a raw IP address instead of a real company domain.";
        } else if (SHORTENERS.has(host)) {
          reason = "This link uses a URL shortener that hides the real destination.";
        } else {
          for (const [brand, expectedDomain] of BRAND_DOMAINS) {
            if (linkText.includes(brand) && host !== expectedDomain && !host.endsWith(`.${expectedDomain}`)) {
              reason = `The link mentions "${brand}" but actually goes to ${host}.`;
              break;
            }
          }
        }

        if (!reason) return;

        e.preventDefault();
        e.stopPropagation();
        showLinkGuardModal(url.href, host, reason);
      },
      true
    );
  }

  function showLinkGuardModal(href, host, reason) {
    document.getElementById("pagelens-link-guard")?.remove();
    const modal = document.createElement("div");
    modal.id = "pagelens-link-guard";
    modal.innerHTML = `
      <div class="pl-guard-card">
        <h3>🛡️ Pause &amp; Double-Check This Link</h3>
        <p>${escapeHtml(reason)}</p>
        <div class="pl-guard-dest">Actual destination: ${escapeHtml(host)}</div>
        <div class="pl-guard-actions">
          <button type="button" class="pl-guard-proceed">Open Anyway</button>
          <button type="button" class="pl-guard-safe">Go Back (Safe)</button>
        </div>
      </div>
    `;

    modal.querySelector(".pl-guard-safe").addEventListener("click", () => modal.remove());
    modal.querySelector(".pl-guard-proceed").addEventListener("click", () => {
      modal.remove();
      window.open(href, "_blank", "noopener,noreferrer");
    });
    document.body.appendChild(modal);
  }

  setupLinkClickGuard();
  init();
})();
