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

    return {
      mounted: true,
      needsPermission: false,
      folderName: handle.name,
      hasAgentsMd: Boolean(agentsRaw),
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
    const prefix = existing ? `${existing.trimEnd()}\n\n` : "# PageLens Context Memory\n\n";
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

  async function createStarterTemplates() {
    const handle = await loadHandle();
    if (!handle) throw new Error("Mount a folder first.");

    let perm = await handle.queryPermission({ mode: "readwrite" });
    if (perm !== "granted") {
      perm = await handle.requestPermission({ mode: "readwrite" });
    }
    if (perm !== "granted") {
      throw new Error("Write permission denied for mounted folder.");
    }

    const starterAgents = `# PageLens AI Team (AGENTS.md)

Welcome! This file defines your custom AI helpers.
- Any heading starting with \`## @Name\` becomes a selectable role in PageLens.
- Choose **Run Team Pipeline** in PageLens to have them work one after another automatically.
- Feel free to edit these instructions in Notepad or VS Code and click **Reload Rules**.

## @Reader Plain-English Summarizer
Explain what this page is about in 5 short, easy-to-read bullet points using everyday language.

## @FactFinder Dates, Prices & Action Items
Pull out only concrete facts from the page: dollar amounts, dates, deadlines, contact info, and required next steps. If something is not on the page, say "Not listed."

## @SafetyCheck Fine Print & Red Flags
Check the page for hidden fees, auto-renewals, urgent pressure tactics, missing details, or claims that sound too good to be true.

## @Writer Clean Report Builder
Combine the findings into a clear, well-organized report with a title, key takeaways, and recommended next steps—ready to export to Word, PDF, or GitHub.
`;

    const starterRule = `# General Rules (rules/general.md)

Every file inside the \`rules/\` folder is automatically included as ground rules for PageLens.

- Be 100% honest: never invent facts, numbers, dates, or quotes that are not on the page.
- Write in plain, everyday English—avoid technical jargon unless asked.
- Clearly call out anything that involves money, a deadline, or sharing personal information.
`;

    const starterPrivacyRule = `# Privacy & Tone Rules (rules/privacy-and-tone.md)

- Keep your tone calm, objective, and helpful.
- Never repeat sensitive data like full account numbers, passwords, or SSNs in summaries—refer to them generically (e.g. "your checking account").
`;

    const starterMemory = `# PageLens Context Memory

When you click "Save to memory.md" after an AI answer, it gets saved here so PageLens can remember it across tabs.
`;

    let createdCount = 0;
    if (await writeFileIfMissing(handle, "AGENTS.md", starterAgents)) createdCount += 1;
    if (await writeFileIfMissing(handle, "memory.md", starterMemory)) createdCount += 1;

    const rulesDir = await handle.getDirectoryHandle("rules", { create: true });
    if (await writeFileIfMissing(rulesDir, "general.md", starterRule)) createdCount += 1;
    if (await writeFileIfMissing(rulesDir, "privacy-and-tone.md", starterPrivacyRule)) createdCount += 1;

    return { createdCount };
  }

  window.PageLensWorkspace = {
    mountContextFolder,
    readMountedContext,
    clearHandle,
    appendToMemory,
    createStarterTemplates
  };
})();
