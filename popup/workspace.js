(() => {
  const DB_NAME = "pagelens-workspace";
  const STORE_NAME = "handles";
  const HANDLE_KEY = "contextDir";

  function openDb() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open(DB_NAME, 1);
      req.onupgradeneeded = () => {
        if (!req.result.objectStoreNames.contains(STORE_NAME)) {
          req.result.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  async function saveHandle(handle) {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).put(handle, HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function loadHandle() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readonly");
      const req = tx.objectStore(STORE_NAME).get(HANDLE_KEY);
      req.onsuccess = () => resolve(req.result || null);
      req.onerror = () => reject(req.error);
    });
  }

  async function clearHandle() {
    const db = await openDb();
    return new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, "readwrite");
      tx.objectStore(STORE_NAME).delete(HANDLE_KEY);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function readTextFile(dirHandle, filename) {
    try {
      const fh = await dirHandle.getFileHandle(filename);
      const file = await fh.getFile();
      return await file.text();
    } catch {
      return null;
    }
  }

  async function readRulesFolder(dirHandle) {
    const rules = [];
    try {
      const rulesDir = await dirHandle.getDirectoryHandle("rules");
      for await (const [name, entry] of rulesDir.entries()) {
        if (entry.kind === "file" && name.toLowerCase().endsWith(".md")) {
          const file = await entry.getFile();
          rules.push({ name, content: await file.text() });
        }
      }
      rules.sort((a, b) => a.name.localeCompare(b.name));
    } catch {
      // No rules/ folder; that's fine
    }
    return rules;
  }

  function parseAgentsMd(markdown) {
    if (!markdown) return { globalInstructions: "", roles: [] };
    const lines = markdown.split(/\r?\n/);
    const roles = [];
    const globalLines = [];
    let currentRole = null;

    for (const line of lines) {
      const roleMatch = line.match(/^#{1,3}\s+(@[A-Za-z0-9_-]+)\s*(.*)$/);
      if (roleMatch) {
        if (currentRole) roles.push(currentRole);
        currentRole = {
          name: roleMatch[1],
          subtitle: (roleMatch[2] || "").trim(),
          lines: []
        };
      } else if (currentRole) {
        currentRole.lines.push(line);
      } else {
        globalLines.push(line);
      }
    }
    if (currentRole) roles.push(currentRole);

    return {
      globalInstructions: globalLines.join("\n").trim(),
      roles: roles.map((r) => ({
        name: r.name,
        subtitle: r.subtitle,
        instructions: r.lines.join("\n").trim()
      }))
    };
  }

  async function readMountedContext({ requestPermission = false } = {}) {
    const handle = await loadHandle();
    if (!handle) {
      return { mounted: false, needsPermission: false };
    }

    let perm = await handle.queryPermission({ mode: "read" });
    if (perm !== "granted" && requestPermission) {
      perm = await handle.requestPermission({ mode: "read" });
    }
    if (perm !== "granted") {
      return { mounted: true, needsPermission: true, folderName: handle.name };
    }

    const agentsRaw = await readTextFile(handle, "AGENTS.md");
    const memoryRaw = await readTextFile(handle, "memory.md");
    const rules = await readRulesFolder(handle);
    const parsed = parseAgentsMd(agentsRaw);
    const isEverydayBundle = /Everyday Bundle/i.test(agentsRaw || "");

    return {
      mounted: true,
      needsPermission: false,
      folderName: handle.name,
      hasAgentsMd: Boolean(agentsRaw),
      bundleType: isEverydayBundle ? "everyday" : "business",
      globalInstructions: parsed.globalInstructions,
      roles: parsed.roles,
      rules,
      memory: memoryRaw || ""
    };
  }

  async function mountContextFolder() {
    if (!window.showDirectoryPicker) {
      throw new Error("File System Access API is not supported in this browser.");
    }
    const handle = await window.showDirectoryPicker({
      id: "pagelens-context", // browser remembers the last folder you picked for this id
      mode: "readwrite",
      startIn: "documents"
    });
    await saveHandle(handle);
    return await readMountedContext({ requestPermission: true });
  }

  async function appendToMemory(entryText) {
    const handle = await loadHandle();
    if (!handle) throw new Error("No context folder mounted.");

    let perm = await handle.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      perm = await handle.requestPermission({ mode: "readwrite" });
    }
    if (perm !== "granted") {
      throw new Error("Write permission denied for mounted folder.");
    }

    const existing = (await readTextFile(handle, "memory.md")) || "";
    const fh = await handle.getFileHandle("memory.md", { create: true });
    const writable = await fh.createWritable();
    const prefix = existing ? `${existing.trimEnd()}\n\n` : "# CyphAI Context Memory\n\n";
    await writable.write(`${prefix}${entryText.trim()}\n`);
    await writable.close();
  }

  async function writeFileIfMissing(dirHandle, filename, content) {
    try {
      await dirHandle.getFileHandle(filename);
      return false; // already exists; don't overwrite
    } catch {
      const fh = await dirHandle.getFileHandle(filename, { create: true });
      const writable = await fh.createWritable();
      await writable.write(content);
      await writable.close();
      return true;
    }
  }

  async function createStarterTemplates(bundle = "everyday", { overwriteAgents = false } = {}) {
    const handle = await ensureWriteHandle();

    const everydayAgents = `# CyphAI Team — Everyday Bundle (AGENTS.md)

Welcome! This file defines your custom AI helpers.
- Any heading starting with \`## @Name\` becomes a selectable role in CyphAI.
- Choose **Run Team Pipeline** in CyphAI to have the Project Manager/Coordinator pick only the relevant helpers for your question and run them in order.

## @Reader Plain-English Summarizer
Explain what this page is about in 5 short, easy-to-read bullet points using everyday language.

## @FactFinder Dates, Prices & Action Items
Pull out only concrete facts from the page: dollar amounts, dates, deadlines, contact info, and required next steps. If something is not on the page, say "Not listed."

## @SafetyCheck Fine Print & Red Flags
Check the page for hidden fees, auto-renewals, urgent pressure tactics, missing details, or claims that sound too good to be true.

## @Writer Clean Report Builder
Combine the findings into a clear, well-organized report with a title, key takeaways, and recommended next steps—ready to export to Word, PDF, or GitHub.
`;

    const businessAgents = `# CyphAI Team — Business / Project Bundle (AGENTS.md)

Lightweight project roles designed for single-page specs, tickets, ledgers, and web apps.
- Choose **Run Team Pipeline** and CyphAI will automatically engage only the roles needed for your prompt (e.g. skipping @UIUX on financial/data queries).

## @ProjectManager Coordinator & Action Tracker
Identify the goal, key tasks, owners, deadlines, risks, and next steps from the page. Keep scope focused and practical.

## @ProductOwner User Stories & Acceptance Criteria
Turn the page content or feature request into clear user stories ("As a user, I want...") with testable acceptance criteria.

## @QA Test Cases & Verification
Write practical test cases, edge cases, and verification checks based strictly on what is shown on the page (confirming exact titles, amounts, or behaviors).

## @UIUX Usability & Clarity Reviewer
Review the page's layout, wording, navigation labels, and user flow for friction, confusing copy, or accessibility gaps.

## @Writer Deliverable Formatter
Organize the final findings into a clean executive summary or project deliverable ready for Word, PDF, or GitHub export.
`;

    const starterAgents = bundle === "business" ? businessAgents : everydayAgents;

    const starterRule = `# General Rules (rules/general.md)

Every file inside the \`rules/\` folder is automatically included as ground rules for CyphAI.

- Be 100% honest: never invent facts, numbers, dates, or quotes that are not on the page.
- Write in plain, everyday English—avoid technical jargon unless asked.
- Clearly call out anything that involves money, a deadline, or sharing personal information.
`;

    const starterPrivacyRule = `# Privacy & Tone Rules (rules/privacy-and-tone.md)

- Keep your tone calm, objective, and helpful.
- Never repeat sensitive data like full account numbers, passwords, or SSNs in summaries—refer to them generically (e.g. "your checking account").
`;

    const starterMemory = `# CyphAI Context Memory

When you click "Save to memory.md" after an AI answer, it gets saved here so CyphAI can remember it across tabs.
`;

    let createdCount = 0;
    if (overwriteAgents) {
      const fh = await handle.getFileHandle("AGENTS.md", { create: true });
      const writable = await fh.createWritable();
      await writable.write(starterAgents);
      await writable.close();
      createdCount += 1;
    } else if (await writeFileIfMissing(handle, "AGENTS.md", starterAgents)) {
      createdCount += 1;
    }
    if (await writeFileIfMissing(handle, "memory.md", starterMemory)) createdCount += 1;

    const rulesDir = await handle.getDirectoryHandle("rules", { create: true });
    if (await writeFileIfMissing(rulesDir, "general.md", starterRule)) createdCount += 1;
    if (await writeFileIfMissing(rulesDir, "privacy-and-tone.md", starterPrivacyRule)) createdCount += 1;

    return { createdCount, bundle };
  }

  async function ensureWriteHandle() {
    const handle = await loadHandle();
    if (!handle) throw new Error("Mount a context folder first.");
    let perm = await handle.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      perm = await handle.requestPermission({ mode: "readwrite" });
    }
    if (perm !== "granted") {
      throw new Error("Write permission denied for mounted folder.");
    }
    return handle;
  }

  async function saveRuleFile(ruleName, content) {
    const handle = await ensureWriteHandle();
    const rulesDir = await handle.getDirectoryHandle("rules", { create: true });
    const slug = (ruleName || "custom-rule")
      .toLowerCase()
      .replace(/\.md$/i, "")
      .replace(/[^a-z0-9_-]+/g, "-")
      .replace(/^-+|-+$/g, "") || "custom-rule";
    const filename = `${slug}.md`;
    const body = `# ${ruleName.trim() || slug}\n\n${(content || "").trim()}\n`;

    const fh = await rulesDir.getFileHandle(filename, { create: true });
    const writable = await fh.createWritable();
    await writable.write(body);
    await writable.close();
    return { filename };
  }

  async function addAgentRole(roleName, subtitle, instructions) {
    const handle = await ensureWriteHandle();
    const cleanName = `@${String(roleName || "CustomAgent")
      .replace(/^@+/, "")
      .replace(/[^A-Za-z0-9_-]+/g, "") || "CustomAgent"}`;
    const cleanSub = (subtitle || "").trim();
    const header = cleanSub ? `## ${cleanName} ${cleanSub}` : `## ${cleanName}`;

    const existing = (await readTextFile(handle, "AGENTS.md")) || "# CyphAI Team (AGENTS.md)\n\n";
    const fh = await handle.getFileHandle("AGENTS.md", { create: true });
    const writable = await fh.createWritable();
    await writable.write(`${existing.trimEnd()}\n\n${header}\n${(instructions || "").trim()}\n`);
    await writable.close();
    return { roleName: cleanName };
  }

  window.PageLensWorkspace = {
    mountContextFolder,
    readMountedContext,
    clearHandle,
    appendToMemory,
    createStarterTemplates,
    saveRuleFile,
    addAgentRole
  };
})();
