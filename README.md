# CyphAI - Browser Chat Bot

**CyphAI** is a free, open-source, privacy-first browser extension (Manifest V3) that empowers everyone with **free, unlimited local AI chat** right inside Chrome/Edge—with zero accounts, zero token fees, and zero telemetry.

---

## Key Features

- **🛡️ Zero-Click Scam Shield (Web, Email & Messengers):**
  - Automatically flags, blurs, and disables clicks on fake tech-support scareware overlays, gift-card/crypto/wire urgency demands, fake Norton/PayPal/Amazon renewal invoice scams, unsolicited photo/file link lures, and spoofed sender names in Gmail/Outlook/Messenger/WhatsApp Web.
  - **Link Click-Guard:** Intercepts clicks on raw IP links, URL shorteners (`bit.ly`, `tinyurl.com`, etc.), brand-mismatch links (e.g., text says `paypal.com` while linking elsewhere), and domains on your local threat list—showing a calm **"Pause & Double-Check"** confirmation before opening.
- **🤖 One-Click Local AI (WebGPU) + Power-User Presets:**
  - **Zero-Install Mode (Chrome / Edge):** Click **Load Local AI (Free, Offline)** in the popup to download and cache a small quantized LLM (`Llama-3.2-1B-Instruct`, `SmolLM2-1.7B`, or `Llama-3.2-3B`) directly on your GPU via WebGPU.
  - **Power-User Mode:** Point CyphAI to **Local Ollama**, a **Remote LAN / Linux Box**, or any **OpenAI-compatible API** in Settings.
- **🧹 Ad, Clutter & AI Feed Filtering:**
  - Hides ads/sponsored posts (including Facebook feed ads), blurs mature/NSFW blocks, hides sidebars/clutter, and blocks custom keywords.
  - **AI Feed Filter:** Toggle multi-select topics (**Clickbait**, **Crypto Spam**, **Politics**, **Spoilers**) or enter a custom rule—your local AI scans posts as you scroll and blurs matching items.
- **💬 Ask Page AI:** Summarize or ask questions about the active tab using your local or BYOK LLM.

---

## Installation (Third-Party / Unpacked)

CyphAI is distributed directly via GitHub rather than browser extension stores.

### Chrome / Edge
1. Download or clone this repository to a local folder (e.g. `M:\htdocs\cyphai`).
2. Open `chrome://extensions` (or `edge://extensions`).
3. Turn on **Developer mode** (top-right toggle).
4. Click **Load unpacked** and select the `cyphai` folder.
5. *(Recommended)* Pin **CyphAI** from the toolbar puzzle-piece menu for quick access.
6. *(Optional for testing the local HTML demo)* Click **Details** on CyphAI and enable **Allow access to file URLs**.

### Firefox
1. Open `about:debugging#/runtime/this-firefox`.
2. Click **Load Temporary Add-on...** and select `manifest.json` inside the `cyphai` folder.
   > **Note:** The one-click In-Browser WebGPU runner uses Chrome/Edge's Offscreen API. On Firefox, open CyphAI **Settings (`⚙️`)** and select **Local Ollama** or an **OpenAI-Compatible** endpoint.

---

## Popup Controls

Click the **CyphAI** toolbar icon to open the full-height right Side Panel:

- **Master Switch (top-right):** Instantly enable or disable all CyphAI functionality.
- **Settings (`⚙️`):** Opens the full Settings page.
- **Content & Scam Shield:**
  - **Scam Shield (Fraud & Scareware):** Auto-flags, blurs, and disables clicks on suspicious blocks/emails and guards risky links.
  - **Hide Ads & Sponsored:** Collapses ad units and social feed ads without leaving blank gaps.
  - **Blur Mature / Sensitive:** Blurs elements marked NSFW/18+ (hover to unblur).
  - **Hide Sidebars & Clutter:** Hides `<aside>` and complementary sidebar clutter.
  - **Scan This Page for Scams:** Runs an on-demand Scam Shield + Local AI check on the current tab.
- **Local AI Engine:**
  - Click **Load Local AI (Free, Offline)** once to download and cache the WebGPU model (~700 MB for 1B). Future sessions warm up automatically from browser cache.
- **AI Feed Filter:**
  - Toggle any combination of **Clickbait**, **Crypto Spam**, **Politics**, and **Spoilers** (plus an optional custom rule) to flag and blur matching posts as you scroll.
- **Ask AI About This Page:**
  - Type any question about the current page and click **Ask Page AI**.

---

## Settings (`⚙️`) Guide

### 1. AI Engine Mode
- **In-Browser WebGPU (One-Click, Zero Install):** Choose between `Llama 3.2 1B` (~700 MB, fastest), `SmolLM2 1.7B` (~1.0 GB, balanced), or `Llama 3.2 3B` (~1.8 GB, smarter).
- **Local Ollama (Desktop):** Pre-fills `http://localhost:11434/v1/chat/completions`.
  - **CORS Tip:** If Ollama returns `403`, start Ollama with:
    ```bash
    OLLAMA_ORIGINS="*" ollama serve
    ```
- **Remote LAN / Linux Box:** Point to a faster GPU machine on your local network or Tailscale (`http://<server-ip>:11434/v1/chat/completions`).
- **OpenAI-Compatible Cloud API (BYOK):** Use your own API key with OpenAI, OpenRouter, Groq, etc.
- Click **Test Connection** to verify your active AI engine.

### 2. Local Malware & Phishing Threat List
- Pulls a local domain blocklist into `chrome.storage.local` so **Link Click-Guard** checks clicked links offline in `O(1)` time without leaking your browsing history.
- Supported verified feeds:
  - **Phishing Army** (Active Phishing Domains)
  - **OpenPhish** (Community Phishing Feed)
  - **StevenBlack** (Unified Adware & Malware)
- **Built-in Tamper Protection:** Feeds are validated for plain-text MIME types, capped at 10 MB / 50,000 strict DNS hostnames, and filtered against a hardcoded safe-domain allowlist (`google.com`, `gmail.com`, `paypal.com`, major banks, etc.) so a corrupt feed can never block legitimate sites.
  - **Not Antivirus Software:** CyphAI is not antivirus software or a replacement for endpoint security, and does not claim or guarantee it can stop all malware, phishing, or malicious content from being accessed or exploited in your browser.

### 3. Ad Action Button Toggles (Social Feeds)
- Choose which social ad CTA labels (`Learn more`, `Sign up`, `See details`, `Shop now`, etc.) should trigger ad hiding. Uncheck any action button you still want to see.

### 4. Blocked Keywords & Default AI Feed Filter Rule
- **Blocked Keywords:** One keyword or phrase per line; matching posts/articles are hidden immediately without needing the AI.
- **Default AI Feed Filter Rule:** Plain-English topic rule saved for automatic scroll scanning.

---

## Local Test Page

Open `demo/test-page.html` in your browser (with **Allow access to file URLs** enabled, or via `http://localhost/cyphai/demo/test-page.html`) to safely test:
- Fake Windows Defender / Apple Gift Card scareware overlay
- Sponsored ad block
- Crypto/seed-phrase clickbait post
- 18+ mature blur block
- Simulated Norton/PayPal phishing email with a mismatched link

---

## Privacy & Open-Source Note

- **Zero Telemetry:** CyphAI has no analytics, no tracking, and no backend servers.
- **Hardware & Power-User Disclaimer:** Local WebGPU inference runs directly on your device's GPU/memory. Everyday users should stick with the default `Llama 3.2 1B` model. Larger models (`1.7B` / `3B`), Mounted Context multi-agent pipelines, and Remote MCP tools are optional, intended for experienced users with capable hardware, and used at your own discretion and risk. Maintainers and open-source contributors are held harmless under the [MIT License](LICENSE) ("AS IS", without warranty of any kind).
- **Privacy & Terms:** See [docs/privacy.html](docs/privacy.html) and [docs/terms.html](docs/terms.html).
- **Hardware & Power-User Disclaimer:** Local WebGPU inference runs directly on your device's GPU/memory. Everyday users should stick with the default `Llama 3.2 1B` model. Larger models (`1.7B` / `3B`), Mounted Context multi-agent pipelines, and Remote MCP tools are optional, intended for experienced users with capable hardware, and used at your own discretion and risk. Maintainers and open-source contributors are held harmless under the [MIT License](LICENSE) ("AS IS", without warranty of any kind).
- **Privacy & Terms:** See [docs/privacy.html](docs/privacy.html) and [docs/terms.html](docs/terms.html).
- **Evolving Sites:** Social platforms (like Facebook) frequently change DOM class names and rendering patterns. Contributions and selector updates via pull requests are welcome.
