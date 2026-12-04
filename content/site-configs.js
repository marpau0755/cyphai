(() => {
  const SITE_CONFIGS = [
    {
      id: "facebook",
      name: "Facebook",
      hosts: ["facebook.com"],
      postSelectors: '[role="feed"] > div, [data-pagelet^="FeedUnit_"], [aria-posinset]',
      adSelectors: [
        '[data-ad-rendering-role^="cta"]',
        'a[aria-label="Ad"]',
        'a[aria-label="Sponsored"]',
        'a[href*="/ads/"]',
        'a[href*="ad_id="]',
        '[aria-label="Hide ad" i]',
        '[aria-label*="seeing this ad" i]'
      ],
      clutterSelectors: ['[role="complementary"]', '[data-pagelet="RightRail"]'],
      useFacebookObfuscatedAdCheck: true
    },
    {
      id: "youtube",
      name: "YouTube",
      hosts: ["youtube.com"],
      postSelectors: "ytd-comment-thread-renderer",
      adSelectors: [
        "ytd-ad-slot-renderer",
        "ytd-in-feed-ad-layout-renderer",
        "ytd-banner-promo-renderer",
        "ytd-statement-banner-renderer",
        "#masthead-ad",
        "ytd-promoted-sparkles-web-renderer"
      ],
      clutterSelectors: [
        'ytd-rich-section-renderer:has(a[href*="/shorts"])',
        "ytd-reel-shelf-renderer",
        "#secondary #related"
      ]
    },
    {
      id: "instagram",
      name: "Instagram",
      hosts: ["instagram.com"],
      skipScamScan: true,
      postSelectors: "article",
      adSelectors: [],
      adLabelText: ["Ad", "Sponsored"],
      clutterSelectors: []
    },
    {
      id: "tiktok",
      name: "TikTok",
      hosts: ["tiktok.com"],
      postSelectors: '[data-e2e="recommend-list-item-container"], [data-e2e="comment-item"]',
      adSelectors: ['[data-e2e="ad-tag"]', '[class*="SpanAd"]'],
      adLabelText: ["Sponsored"],
      clutterSelectors: []
    },
    {
      id: "x",
      name: "X (Twitter)",
      hosts: ["x.com", "twitter.com"],
      skipDomScan: true,
      postSelectors: 'article[data-testid="tweet"]',
      adSelectors: ['[data-testid="placementTracking"]'],
      clutterSelectors: ['[data-testid="sidebarColumn"]']
    },
    {
      id: "reddit",
      name: "Reddit",
      hosts: ["reddit.com"],
      postSelectors: 'shreddit-post, [data-testid="post-container"]',
      adSelectors: ["shreddit-ad-post", 'faceplate-tracker[noun="ad"]', '[data-promoted="true"]'],
      clutterSelectors: ["#right-sidebar-container", "aside"]
    },
    {
      id: "linkedin",
      name: "LinkedIn",
      hosts: ["linkedin.com"],
      postSelectors: '.feed-shared-update-v2, [data-urn^="urn:li:activity"]',
      adSelectors: [],
      adLabelText: ["Promoted"],
      clutterSelectors: ["aside.scaffold-layout__aside"]
    },
    {
      id: "gmail",
      name: "Gmail",
      hosts: ["mail.google.com"],
      isWebmail: true,
      postSelectors: "[data-message-id]",
      senderSelector: "[email][name]",
      adSelectors: [],
      clutterSelectors: []
    },
    {
      id: "yahoo_aol",
      name: "Yahoo / AOL Mail",
      hosts: ["mail.yahoo.com", "mail.aol.com"],
      isWebmail: true,
      postSelectors: '[data-test-id="message-view-body"], [data-test-id="message-view-body-content"]',
      senderSelector: '[data-test-id="message-from"]',
      adSelectors: ['[data-test-id="ad-slot"]', '[data-test-id="pencil-ad"]'],
      clutterSelectors: ['[data-test-id="right-rail"]']
    },
    {
      id: "outlook",
      name: "Outlook Web",
      hosts: ["outlook.live.com", "outlook.office.com", "outlook.office365.com"],
      isWebmail: true,
      postSelectors: '[role="region"][aria-label*="Message body" i], [aria-label="Email message" i]',
      adSelectors: [],
      clutterSelectors: []
    },
    {
      id: "messengers",
      name: "Messenger / WhatsApp Web",
      hosts: ["messenger.com", "web.whatsapp.com"],
      isWebmail: true,
      postSelectors: '[data-testid="msg-container"], [role="row"]',
      adSelectors: [],
      clutterSelectors: []
    }
  ];

  const DEFAULT_CONFIG = {
    id: "generic",
    name: "Generic Web",
    hosts: [],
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

  function getActiveConfig(hostname = location.hostname) {
    const h = (hostname || "").toLowerCase();
    return SITE_CONFIGS.find((cfg) => cfg.hosts.some((domain) => h === domain || h.endsWith(`.${domain}`))) || DEFAULT_CONFIG;
  }

  window.PageLensSites = {
    SITE_CONFIGS,
    DEFAULT_CONFIG,
    getActiveConfig
  };
})();
