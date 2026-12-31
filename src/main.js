import "./styles.css";

const CATEGORIES = [
  "All",
  "Game Engines",
  "3D & Blender",
  "Motion-as-Code",
  "Agent Skills",
  "UI",
  "Rust",
  "Glass",
  "Packs",
  "Agent Brain",
  "Editing Styles",
  "References",
  "Competitor Intel",
];

const RUNTIMES = [
  "browser-webgpu",
  "browser-wasm",
  "tauri-rust",
  "unreal",
  "godot",
  "blender",
  "python-cuda",
  "ios-arkit",
  "node",
  "cpp",
  "audio-dsp",
];

const REGISTRIES = ["github", "huggingface", "pypi", "npm", "cargo", "comfyui", "blender", "mcp", "asset", "gitlab", "codeberg"];
const REGISTRY_PREFIX = {
  github: "",
  huggingface: "hf:",
  pypi: "pypi:",
  npm: "npm:",
  cargo: "cargo:",
  comfyui: "comfyui:",
  blender: "blender:",
  mcp: "mcp:",
  asset: "asset:",
  gitlab: "gitlab:",
  codeberg: "codeberg:",
};

const HUB = "https://pakkoideas.github.io/aim-skills-hub";
const MCP_SETUP = `# AIM Skills Hub — Agent Brain v2
curl -fsSL ${HUB}/router.sh | sh

Claude Code (.mcp.json): "aim-skills-hub": { "command": "node", "args": ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"] }
Codex (~/.codex/config.toml): [mcp_servers.aim-skills-hub] command = "node" args = ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"]
Gemini/Neon (~/.gemini/settings.json): "aim-skills-hub": { "command": "node", "args": ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"] }

# MCP tools: find_stack, get_playbook, list_recipes, check_compatibility, install_pack, search_skills, list_packs, get_skill
curl -fsSL ${HUB}/aim-skills-mcp.mjs | node - find-stack "real city in metres" --commercial-only
curl -fsSL ${HUB}/aim-skills-mcp.mjs | node - playbook opencities
curl -fsSL ${HUB}/install.sh | sh -s -- real-3d-cities claude`;

const ROUTER_STOP = new Set(["a", "an", "the", "of", "for", "and", "or", "to", "in", "on", "with", "from", "by", "at", "as", "is", "it"]);
const ROUTER_WEIGHTS = { name: 5, repo: 4, pack: 3, group: 3, tags: 3, summary: 2, bestFor: 2, license: 1 };

const state = {
  data: null,
  skills: [],
  query: "",
  category: "All",
  commercialOnly: false,
  licenseFilter: "all",
  registry: "all",
  runtime: "all",
  page: 0,
  pageSize: 48,
  openId: null,
  snippet: "codex",
  agentsPrompt: "",
  packs: null,
  recipes: null,
  playbooks: null,
  routerQuery: "",
  routerPack: "all",
  routerSafe: false,
  routerLimit: 8,
  shardCache: Object.create(null),
  fullById: Object.create(null),
  bound: false,
};

const app = document.querySelector("#app");

const AIM_LOGO = `<svg class="aim-logo" viewBox="0 0 220 80" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="AIM" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="square" stroke-linejoin="miter" vector-effect="non-scaling-stroke"><path d="M2 78 L78 78 L78 2 Z"></path><line x1="106" y1="2" x2="106" y2="78"></line><path d="M134 78 L134 2 L172 50 L210 2 L210 78"></path></svg>`;

function escapeHtml(value) {
  return String(value ?? "")
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function licenseLabel(skill) {
  return skill.license || "Not stated";
}

function licenseTone(skill) {
  const license = (skill.license || "").toLowerCase();
  if (
    skill.studyOnly ||
    license.includes("agpl") ||
    license.includes("non-commercial") ||
    license === "no license" ||
    license.includes("competitor")
  ) {
    return "rose";
  }
  if (
    skill.commercialSafe &&
    (skill.license === "MIT" ||
      skill.license === "Apache-2.0" ||
      skill.license === "BSD" ||
      skill.license === "MIT OR Apache-2.0" ||
      skill.license === "Apache-2.0 / MIT" ||
      skill.license === "MIT / Apache-2.0" ||
      skill.license === "Apache-2.0 / MIT / ISC" ||
      skill.license === "zlib" ||
      skill.license === "CC0-1.0" ||
      skill.license === "No root LICENSE")
  ) {
    return "emerald";
  }
  return "amber";
}

function matchesQuery(haystack, query) {
  if (!query) return true;
  return haystack.toLowerCase().includes(query);
}

function skillHaystack(skill) {
  if (skill.q) return skill.q;
  return [skill.name, skill.summary, skill.bestFor, skill.replaces, skill.category, skill.license, skill.repoUrl, skill.docsUrl, skill.registry, ...(skill.tags || [])]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function githubRepo(skill) {
  if (skill?.installSpec) {
    return String(skill.installSpec).replace(/^(hf-space|hf-dataset|hf|huggingface|pypi|npm|cargo|comfyui|comfy|blender-ext|blender|godot-asset|mcp|github|gitlab|codeberg|asset):/i, "");
  }
  const url = String(skill?.repoUrl || "");
  const match =
    url.match(/github\.com\/([^/]+\/[^/#?]+)/i) ||
    url.match(/huggingface\.co\/(?:(?:spaces|datasets)\/)?([^/]+\/[^/#?]+)/i) ||
    url.match(/gitlab\.com\/([^/]+\/[^/#?]+)/i) ||
    url.match(/codeberg\.org\/([^/]+\/[^/#?]+)/i);
  return match ? match[1].replace(/\.git$/i, "") : "";
}

function installSpecOf(skill) {
  if (skill.installSpec) return String(skill.installSpec);
  const repo = githubRepo(skill);
  const prefix = REGISTRY_PREFIX[skill.registry] || "";
  return repo ? `${prefix}${repo}` : "";
}

function packIds() {
  return (state.packs?.packs || []).map((pack) => String(pack.id || "").toLowerCase()).filter(Boolean);
}

function inferPack(skill) {
  const ids = packIds();
  const tags = (skill.tags || []).map((tag) => String(tag).toLowerCase());
  const compactTags = tags.map((tag) => tag.replace(/-/g, ""));
  for (const id of ids) {
    if (tags.includes(id) || compactTags.includes(id.replace(/-/g, ""))) return id;
  }
  return "";
}

function installCommand(skill, agent = "claude") {
  if (skill.registry === "asset") {
    const recipe = skill.install || {};
    const direct = agent === "codex" ? (recipe.codex || skill.installCodex)
      : agent === "gemini" ? (recipe.gemini || skill.installGemini)
      : (recipe.claudeCode || recipe.claude || skill.installClaude);
    const fallback = direct || recipe.codex || skill.installCodex || skill.installClaude;
    if (fallback) return String(fallback);
  }
  const spec = installSpecOf(skill);
  const restricted = !skill.commercialSafe || skill.studyOnly;
  if (restricted && spec) return `curl -fsSL ${HUB}/install.sh | sh -s -- add ${spec} ${agent}`;
  const compact = agent === "codex" ? skill.installCodex : agent === "gemini" ? skill.installGemini : skill.installClaude;
  if (compact) return compact;
  const recipe = skill.install || {};
  const pick = agent === "codex" ? recipe.codex : agent === "gemini" ? recipe.gemini : recipe.claudeCode;
  const first = String(pick || "")
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  return first || (spec ? `curl -fsSL ${HUB}/install.sh | sh -s -- add ${spec} ${agent}` : "");
}

function buildSnippets(skill) {
  if (skill.codexSnippet && skill.claudeSnippet && skill.neonSnippet) return skill;
  const license = skill.license || "";
  const licenseNote = skill.licenseNote || "";
  const name = skill.name || skill.id;
  const summary = skill.summary || "";
  const bestFor = skill.bestFor || "";
  const replaces = skill.replaces ? `Replaces: ${skill.replaces}\n` : "";
  const target = skill.repoUrl || skill.docsUrl || name;
  const licenseLow = license.toLowerCase();
  let fence = "";
  if (skill.studyOnly && licenseLow.includes("agpl")) {
    fence = ` License fence: ${license || "license not recorded"}. ${licenseNote} Fine to run as a desktop app. Review before embedding in a web product. Install by fetching from the original repo. Do not vendor these files from the AIM hub.`;
  } else if (skill.studyOnly && /\bgpl/.test(licenseLow)) {
    fence = ` License fence: ${license || "license not recorded"}. ${licenseNote} Fine to use this app on client work. Copyleft applies if you redistribute modified code. Install by fetching from the original repo. Do not vendor these files from the AIM hub.`;
  } else if (skill.studyOnly) {
    fence = ` License fence: ${license || "license not recorded"}. ${licenseNote} Install by fetching from the original repo. Do not vendor these files from the AIM hub, and do not ship fenced files or assets into commercial AIM PREVIZ, AIM Games, or enterprise pilots.`;
  } else if (skill.commercialSafe) {
    fence = ` License recorded as commercial-safe (${license}). Still read the repo LICENSE before shipping.`;
  } else {
    fence = ` License recorded as ${license || "not stated in the watchlist"}. ${licenseNote} Confirm the current LICENSE before any commercial ship.`;
  }
  const installLine = " Use the install recipe on this entry, then follow the repository README.";
  return {
    ...skill,
    codexSnippet:
      skill.codexSnippet ||
      `AIM Skills Hub — ${name}\n${target}\nCategory: ${skill.category || ""}. ${summary}\nBest for: ${bestFor}\n${replaces}${fence}${installLine}\nCodex: inspect the source, confirm the license file, then use it only within that license. Prefer a commercial-safe MIT, Apache-2.0, or BSD alternative from /skills.json when the deliverable ships to a client.`,
    claudeSnippet:
      skill.claudeSnippet ||
      `Claude Code task for AIM World / AIM Previz.\nTool: ${name}\nSource: ${target}\n${summary}\nProducer takeaway: ${bestFor}\n${replaces}${fence}${installLine}\nRead CLAUDE.md or the README if present. Confirm the license before client work. Restricted licenses can still be installed by fetching from the original repo; do not copy those files out of the hub.`,
    neonSnippet:
      skill.neonSnippet ||
      `Gemini 4 Neon — evaluate ${name} for AIM agents.\nOpen ${target} and summarize capabilities, setup, and limits using only what the repo or docs state.\nRecorded license: ${license || "not stated in the AIM watchlist"}. ${licenseNote}\nBest for: ${bestFor}\n${replaces}${fence}${installLine}\nReturn: what it does, whether AIM may use it commercially, and the smallest safe next step.`,
  };
}

function routerTokens(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[^a-z0-9+]+/i)
    .filter((token) => token && !ROUTER_STOP.has(token) && (token.length > 1 || /^(c|r|go|ui|3d|ae)$/i.test(token)));
}

function routerScore(skill, queryTerms, queryText) {
  const pack = inferPack(skill);
  const repo = githubRepo(skill);
  const fields = {
    name: skill.name || "",
    repo: `${repo} ${skill.repoUrl || ""} ${skill.id || ""}`,
    pack,
    group: String(skill.source || ""),
    tags: (skill.tags || []).join(" "),
    summary: `${skill.summary || ""} ${skill.bestFor || ""}`,
    bestFor: skill.bestFor || "",
    license: skill.license || "",
  };
  let score = 0;
  const hay = Object.values(fields).join(" ").toLowerCase();
  const matched = new Set();
  for (const [name, weight] of Object.entries(ROUTER_WEIGHTS)) {
    const tokens = routerTokens(fields[name]);
    if (!tokens.length) continue;
    const bag = new Map();
    for (const token of tokens) bag.set(token, (bag.get(token) || 0) + 1);
    for (const term of queryTerms) {
      const tf = bag.get(term) || 0;
      if (!tf) continue;
      matched.add(term);
      score += weight * ((tf * 2.5) / (tf + 1.5));
    }
  }
  if (queryText && String(fields.name).toLowerCase().includes(queryText)) score += 12;
  else if (queryText && String(fields.summary).toLowerCase().includes(queryText)) score += 4;
  for (let i = 0; i < queryTerms.length - 1; i += 1) {
    if (hay.includes(`${queryTerms[i]} ${queryTerms[i + 1]}`)) score += 8;
  }
  if (queryTerms.length) score *= 0.25 + 0.75 * (matched.size / queryTerms.length);
  const stars = Number(String(skill.stars || "").replace(/,/g, "")) || 0;
  score *= 1 + Math.log10(stars + 1) / 6;
  return score;
}

function routerHits() {
  const query = state.routerQuery.trim();
  if (!query || !state.skills.length) return [];
  const queryTerms = [...new Set(routerTokens(query))];
  const queryText = query.toLowerCase();
  const packFilter = state.routerPack;
  let pool = state.skills;
  if (state.routerSafe) pool = pool.filter((skill) => skill.commercialSafe && !skill.studyOnly);
  if (packFilter && packFilter !== "all") {
    pool = pool.filter((skill) => inferPack(skill) === packFilter);
  }
  return pool
    .map((skill) => ({ skill, score: routerScore(skill, queryTerms, queryText) }))
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || (Number(b.skill.stars) || 0) - (Number(a.skill.stars) || 0))
    .slice(0, state.routerLimit);
}

function skillById(id) {
  return state.fullById[id] || state.skills.find((item) => item.id === id) || null;
}

function filteredSkills() {
  const query = state.query.trim().toLowerCase();
  const license = state.licenseFilter;
  const registry = state.registry;
  const category = state.category;
  return state.skills.filter((skill) => {
    if (registry !== "all" && skill.registry !== registry) return false;
    if (state.runtime !== "all") {
      const runtimes = skill.runtimes || [];
      if (!runtimes.includes(state.runtime)) return false;
    }
    if (license === "safe" || state.commercialOnly) {
      if (!skill.commercialSafe) return false;
    } else if (license === "fetch") {
      if (skill.commercialSafe && !skill.studyOnly) return false;
    }
    if (category !== "All" && category !== "Editing Styles" && category !== "References" && category !== "Competitor Intel" && category !== "Packs" && category !== "Agent Brain") {
      const tag = category.toLowerCase();
      const tagged = (skill.tags || []).map((item) => String(item).toLowerCase()).includes(tag);
      if (skill.category !== category && !tagged) return false;
    }
    return matchesQuery(skillHaystack(skill), query);
  });
}

function pagedSkills() {
  const all = filteredSkills();
  const size = state.pageSize || 48;
  const pages = Math.max(1, Math.ceil(all.length / size) || 1);
  if (state.page > pages - 1) state.page = pages - 1;
  if (state.page < 0) state.page = 0;
  const start = state.page * size;
  return { all, pageItems: all.slice(start, start + size), start, pages, total: all.length, size };
}

function filteredStyles() {
  const query = state.query.trim().toLowerCase();
  return (state.data.editingStyles || []).filter((style) =>
    matchesQuery(
      [style.name, style.creator, style.hookDropTiming, style.cameraCutGrammar, style.productionStack, style.bestFor].join(" "),
      query,
    ),
  );
}

function filteredReferences() {
  const query = state.query.trim().toLowerCase();
  return (state.data.references || []).filter((item) =>
    matchesQuery([item.name, item.summary, item.sourceUrl, ...(item.links || [])].join(" "), query),
  );
}

function linkLabel(url) {
  try {
    const parsed = new URL(url);
    const path = parsed.pathname === "/" ? "" : parsed.pathname;
    return `${parsed.hostname.replace(/^www\./, "")}${path}`;
  } catch {
    return url;
  }
}

function referenceCard(item) {
  const links = (item.links || []).map((url) => linkOrEmpty(url, linkLabel(url))).join("");
  return `
    <article class="intel-card">
      <div class="meta"><span class="badge">Reference</span>${item.addedDate ? `<span class="stars">Added ${escapeHtml(item.addedDate)}</span>` : ""}</div>
      <h3>${escapeHtml(item.name)}</h3>
      <p>${escapeHtml(item.summary)}</p>
      <div class="card-links" style="margin-top:10px">${links}</div>
    </article>
  `;
}

function filteredIntel() {
  const query = state.query.trim().toLowerCase();
  return (state.data.competitorIntel || []).filter((item) =>
    matchesQuery([item.name, item.summary, ...(item.tags || [])].join(" "), query),
  );
}

function toast(message) {
  const node = document.querySelector(".toast");
  node.textContent = message;
  node.classList.add("show");
  window.clearTimeout(toast.timer);
  toast.timer = window.setTimeout(() => node.classList.remove("show"), 1400);
}

async function copyText(text, label) {
  try {
    await navigator.clipboard.writeText(text);
    toast(label);
  } catch {
    toast("Copy failed");
  }
}

function absolute(path) {
  return resolveAsset(path);
}

function linkOrEmpty(url, label) {
  if (!url) return "";
  return `<a href="${escapeHtml(url)}" target="_blank" rel="noreferrer">${escapeHtml(label)}</a>`;
}

function repoLinkLabel(url, open) {
  if (!url) return open ? "Open repository" : "Repository";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "github.com") return open ? "Open GitHub" : "GitHub";
    if (host === "huggingface.co") return open ? "Open Hugging Face" : "Hugging Face";
  } catch {
    return open ? "Open repository" : "Repository";
  }
  return open ? "Open repository" : "Repository";
}

function docsLinkLabel(url, open) {
  if (!url) return open ? "Open docs" : "Docs";
  try {
    const host = new URL(url).hostname.replace(/^www\./, "");
    if (host === "x.com" || host === "twitter.com" || host === "instagram.com") {
      return open ? "Open source post" : "Source post";
    }
  } catch {
    return open ? "Open docs" : "Docs";
  }
  return open ? "Open docs" : "Docs";
}

function skillCard(skill) {
  const tone = licenseTone(skill);
  const stars = skill.stars ? `<span class="stars">${escapeHtml(skill.stars)} stars</span>` : "";
  const stale = skill.stale ? `<span class="stale">Stale</span>` : "";
  const registry = skill.registry || "github";
  return `
    <article class="card" tabindex="0" data-open="${escapeHtml(skill.id)}">
      <div class="card-top">
        <h3>${escapeHtml(skill.name)}</h3>
        ${stars}
      </div>
      <div class="meta">
        <span class="cat">${escapeHtml(skill.category)}</span>
        <span class="cat" data-registry="${escapeHtml(registry)}">${escapeHtml(registry)}</span>
        <span class="badge ${tone}">${escapeHtml(licenseLabel(skill))}</span>
        ${stale}
      </div>
      ${skill.replaces ? `<p class="replaces">Replaces ${escapeHtml(skill.replaces)}</p>` : ""}
      <p class="takeaway">${escapeHtml(skill.bestFor)}</p>
      <div class="copy-tabs">
        <button class="pill-btn" type="button" data-copy-card="${escapeHtml(skill.id)}" data-copy-kind="codex">Codex</button>
        <button class="pill-btn" type="button" data-copy-card="${escapeHtml(skill.id)}" data-copy-kind="claude">Claude Code</button>
        <button class="pill-btn" type="button" data-copy-card="${escapeHtml(skill.id)}" data-copy-kind="neon">Gemini Neon</button>
      </div>
      <div class="card-links">
        ${linkOrEmpty(skill.repoUrl, repoLinkLabel(skill.repoUrl, false))}
        ${linkOrEmpty(skill.docsUrl, docsLinkLabel(skill.docsUrl, false))}
      </div>
    </article>
  `;
}

function styleCard(style) {
  return `
    <article class="style-card">
      <p class="kicker">${escapeHtml(style.creator)}</p>
      <h3>${escapeHtml(style.name)}</h3>
      <p class="takeaway">${escapeHtml(style.specs || "")}</p>
      <div class="block"><strong>Hook / drop timing</strong><p>${escapeHtml(style.hookDropTiming)}</p></div>
      <div class="block"><strong>Camera and cut grammar</strong><p>${escapeHtml(style.cameraCutGrammar)}</p></div>
      <div class="block"><strong>Production stack</strong><p>${escapeHtml(style.productionStack)}</p></div>
      <div class="block"><strong>Best for</strong><p>${escapeHtml(style.bestFor)}</p></div>
      <div class="card-links" style="margin-top:14px">
        ${linkOrEmpty(style.sourceUrl, "Source reel")}
        <button class="ghost" type="button" data-copy-style="${escapeHtml(style.id)}">Copy Director Prompt</button>
      </div>
    </article>
  `;
}

function intelCard(item) {
  return `
    <article class="intel-card">
      <p class="kicker">${escapeHtml(item.date || "Date not recorded")}</p>
      <h3>${escapeHtml(item.name)}</h3>
      <p>${escapeHtml(item.summary)}</p>
      <div class="card-links" style="margin-top:12px">
        ${linkOrEmpty(item.sourceUrl, "Source")}
        ${linkOrEmpty(item.repoUrl, "Repo")}
      </div>
    </article>
  `;
}

function pagerHtml(paged) {
  if (paged.total === 0) return "";
  const from = paged.start + 1;
  const to = Math.min(paged.start + paged.size, paged.total);
  return `
    <nav class="pager" aria-label="Catalog pages">
      <button class="ghost" type="button" data-page-prev ${state.page <= 0 ? "disabled" : ""}>Prev</button>
      <span class="pager-status">Page ${state.page + 1} of ${paged.pages} · ${from}–${to} of ${paged.total}</span>
      <button class="ghost" type="button" data-page-next ${state.page >= paged.pages - 1 ? "disabled" : ""}>Next</button>
    </nav>
  `;
}

async function parseJsonResponse(response) {
  const ctype = response.headers.get("content-type") || "";
  if (ctype.includes("text/html")) return null;
  const clone = response.clone();
  try {
    return await response.json();
  } catch {
    if (typeof DecompressionStream !== "function" || !clone.body) return null;
    try {
      const stream = clone.body.pipeThrough(new DecompressionStream("gzip"));
      return await new Response(stream).json();
    } catch {
      return null;
    }
  }
}

function resolveAsset(path) {
  if (/^https?:\/\//i.test(path)) return path;
  return new URL(String(path).replace(/^\/+/, ""), document.baseURI).toString();
}

async function fetchJson(url) {
  const resolved = resolveAsset(url);
  const candidates = resolved.endsWith(".gz") ? [resolved] : [resolved, `${resolved}.gz`];
  for (const candidate of candidates) {
    const response = await fetch(candidate);
    if (!response.ok) continue;
    const data = await parseJsonResponse(response);
    if (data) return data;
  }
  throw new Error(`Failed to fetch ${url}`);
}

async function loadShard(shardId) {
  if (!shardId) return null;
  if (state.shardCache[shardId]) return state.shardCache[shardId];
  try {
    const shard = await fetchJson(`/catalog/shards/${shardId}.json`);
    state.shardCache[shardId] = shard;
    for (const skill of shard.skills || []) {
      state.fullById[skill.id] = buildSnippets(skill);
    }
    return shard;
  } catch {
    return null;
  }
}

async function hydrateSkill(id) {
  if (state.fullById[id]) return state.fullById[id];
  const compact = state.skills.find((item) => item.id === id);
  if (!compact) return null;
  await loadShard(compact.shard);
  if (state.fullById[id]) return state.fullById[id];
  const generated = buildSnippets(compact);
  state.fullById[id] = generated;
  return generated;
}

function drawerHtml() {
  const skill = skillById(state.openId);
  if (!skill) return "";
  const ready = buildSnippets(skill);
  const snippetKey = { codex: "codexSnippet", claude: "claudeSnippet", neon: "neonSnippet" }[state.snippet];
  const tone = licenseTone(ready);
  const recipe = ready.install || {};
  const recipeText =
    state.snippet === "claude" ? recipe.claudeCode : state.snippet === "neon" ? recipe.gemini : recipe.codex;
  const installLine = installCommand(ready, state.snippet === "neon" ? "gemini" : state.snippet === "claude" ? "claude" : "codex");
  const registry = ready.registry || "github";
  return `
    <button class="ghost drawer-close" type="button" data-close>Close</button>
    <p class="kicker">${escapeHtml(ready.category || "")}</p>
    <h2>${escapeHtml(ready.name)}</h2>
    <div class="meta">
      <span class="badge ${tone}">${escapeHtml(licenseLabel(ready))}</span>
      <span class="cat" data-registry="${escapeHtml(registry)}">${escapeHtml(registry)}</span>
      ${ready.stale ? `<span class="stale">Stale</span>` : ""}
      ${ready.stars ? `<span class="stars">${escapeHtml(ready.stars)} stars</span>` : ""}
      ${ready.addedDate ? `<span class="stars">Added ${escapeHtml(ready.addedDate)}</span>` : ""}
    </div>
    <div class="block"><strong>Summary</strong><p>${escapeHtml(ready.summary || "")}</p></div>
    ${ready.replaces ? `<div class="block"><strong>Replaces</strong><p>${escapeHtml(ready.replaces)}</p></div>` : ""}
    <div class="block"><strong>Producer takeaway</strong><p>${escapeHtml(ready.bestFor || "")}</p></div>
    <div class="block"><strong>License note</strong><p>${escapeHtml(ready.licenseNote || "")}</p></div>
    ${ready.usageNote ? `<div class="block"><strong>Usage</strong><p>${escapeHtml(ready.usageNote)}${ready.commercialSafe && !ready.studyOnly ? "" : `${/[.!?]$/.test(ready.usageNote || "") ? "" : "."} This entry stays installable. Restricted files are fetched from the original repo, not from the hub.`}</p></div>` : ""}
    <div class="block"><strong>Install command</strong><pre>${escapeHtml(installLine)}</pre></div>
    ${
      recipeText
        ? `<div class="block"><strong>Install recipe</strong><p>${escapeHtml(recipe.notes || ready.installNotes || "")}</p><pre>${escapeHtml(recipeText)}</pre>${ready.installSource ? `<p class="takeaway">Source: <a href="${escapeHtml(ready.installSource)}" target="_blank" rel="noreferrer">${escapeHtml(ready.installSource)}</a></p>` : ""}</div>`
        : ""
    }
    <div class="card-links" style="margin-top:14px">
      ${linkOrEmpty(ready.repoUrl, repoLinkLabel(ready.repoUrl, true))}
      ${linkOrEmpty(ready.docsUrl, docsLinkLabel(ready.docsUrl, true))}
    </div>
    <div class="snippet-tabs" role="tablist">
      <button class="pill-btn" type="button" data-snippet="codex" aria-selected="${state.snippet === "codex"}">Codex</button>
      <button class="pill-btn" type="button" data-snippet="claude" aria-selected="${state.snippet === "claude"}">Claude Code</button>
      <button class="pill-btn" type="button" data-snippet="neon" aria-selected="${state.snippet === "neon"}">Gemini Neon</button>
    </div>
    <pre>${escapeHtml(ready[snippetKey])}</pre>
    <div style="margin-top:10px">
      <button class="solid" type="button" data-copy-snippet>Copy ${state.snippet === "codex" ? "Codex" : state.snippet === "claude" ? "Claude Code" : "Gemini Neon"} snippet</button>
    </div>
  `;
}

function routerHitCard(row) {
  const skill = row.skill;
  const tone = licenseTone(skill);
  const repo = githubRepo(skill);
  const pack = inferPack(skill);
  const stars = skill.stars ? `${escapeHtml(skill.stars)} ★` : "";
  const restricted = !skill.commercialSafe || skill.studyOnly;
  return `
    <article class="router-hit" tabindex="0" data-open="${escapeHtml(skill.id)}">
      <div class="card-top">
        <h3>${escapeHtml(skill.name)}</h3>
        <span class="stars">${stars}</span>
      </div>
      <div class="meta">
        ${repo ? `<span class="cat">${escapeHtml(repo)}</span>` : ""}
        ${pack ? `<span class="cat">${escapeHtml(pack)}</span>` : ""}
        <span class="cat">${escapeHtml(skill.registry || "github")}</span>
        <span class="badge ${tone}">${escapeHtml(licenseLabel(skill))}</span>
        ${restricted ? `<span class="badge rose">fetch-from-source</span>` : `<span class="badge emerald">commercial-safe</span>`}
      </div>
      <p class="takeaway">${escapeHtml(skill.summary || skill.bestFor || "")}</p>
      <pre>${escapeHtml(installCommand(skill))}</pre>
      <div class="card-links">
        <button class="pill-btn" type="button" data-copy-install="${escapeHtml(skill.id)}">Copy install</button>
        ${linkOrEmpty(skill.repoUrl, repoLinkLabel(skill.repoUrl, false))}
      </div>
    </article>
  `;
}

function routerResultsHtml() {
  const query = state.routerQuery.trim();
  if (!query) {
    return `<p class="router-hint">Type a shot, game, or build task — volumetric clouds, godot navmesh, davinci color, lip sync — and grab the top ${state.routerLimit} install commands. Agents should use this instead of loading the full catalog.</p>`;
  }
  const hits = routerHits();
  if (!hits.length) return `<div class="empty">No skills match this router query. Drop the pack filter or commercial-safe toggle.</div>`;
  return `<div class="router-hits">${hits.map(routerHitCard).join("")}</div>`;
}

function routerHtml() {
  const packs = state.packs?.packs || [];
  const packOptions = [`<option value="all">All packs</option>`]
    .concat(packs.map((pack) => `<option value="${escapeHtml(pack.id)}" ${state.routerPack === pack.id ? "selected" : ""}>${escapeHtml(pack.name)}</option>`))
    .join("");
  const packStrip = packs
    .map(
      (pack) => `
        <button class="ghost router-pack-btn" type="button" data-copy-pack="${escapeHtml(pack.install?.claude || "")}" title="${escapeHtml(pack.summary || "")}">
          ${escapeHtml(pack.name)} · ${pack.entryCount}
        </button>`,
    )
    .join("");
  return `
    <section class="router" id="router">
      <div class="section-label">
        <h2>Find top skills for any task</h2>
        <p>On-demand router · top ${state.routerLimit} · do not dump skills.json</p>
      </div>
      <div class="router-bar">
        <input class="search" id="router-query" type="search" placeholder="unreal volumetric clouds, blender geometry nodes, foley to picture…" value="${escapeHtml(state.routerQuery)}" autocomplete="off" />
        <select id="router-pack" aria-label="Pack filter">${packOptions}</select>
        <select id="router-limit" aria-label="Result limit">
          ${[5, 8, 10].map((n) => `<option value="${n}" ${state.routerLimit === n ? "selected" : ""}>${n}</option>`).join("")}
        </select>
        <label class="toggle">
          <input id="router-safe" type="checkbox" ${state.routerSafe ? "checked" : ""} />
          Commercial-safe
        </label>
        <button class="solid" type="button" data-copy-mcp>Copy MCP / Router Setup</button>
      </div>
      <div class="router-packs" aria-label="Pack installers">
        ${packStrip}
      </div>
      <div id="router-results">${routerResultsHtml()}</div>
    </section>
  `;
}

function catalogHtml() {
  if (state.category === "Agent Brain") {
    const recipes = state.recipes?.recipes || [];
    const playbooks = state.playbooks?.playbooks || [];
    const q = state.query.trim().toLowerCase();
    const shown = recipes.filter((recipe) => {
      if (state.runtime !== "all" && !(recipe.runtimes || []).includes(state.runtime)) return false;
      if (!q) return true;
      return JSON.stringify(recipe).toLowerCase().includes(q);
    });
    return `
      <div class="section-label"><h2>Agent Brain</h2><p>${shown.length} task-to-stack recipes · ${playbooks.length} cornerstone playbooks · MCP v2 find_stack / get_playbook / check_compatibility</p></div>
      ${
        shown.length
          ? `<div class="grid">${shown
              .map(
                (recipe) => `
            <article class="card">
              <div class="card-top"><h3>${escapeHtml(recipe.title)}</h3><span class="stars">${escapeHtml(recipe.domain || "")}</span></div>
              <p class="takeaway">${escapeHtml(recipe.goal || "")}</p>
              <p class="takeaway">${(recipe.runtimes || []).join(" · ")} · ${(recipe.stack || []).length} tools</p>
              <pre>${escapeHtml(recipe.oneCommandInstall || "")}</pre>
              <ul class="takeaway">${(recipe.stack || [])
                .slice(0, 8)
                .map((item) => `<li><strong>${escapeHtml(item.name || item.id)}</strong> — ${escapeHtml(item.role || "")} · ${escapeHtml(item.licenseClass || "")}</li>`)
                .join("")}</ul>
            </article>`,
              )
              .join("")}</div>`
          : `<div class="empty">No recipes match this runtime/search. Drop the filter or query find_stack over MCP.</div>`
      }
    `;
  }
  if (state.category === "Packs") {
    const packs = state.packs?.packs || [];
    return `
      <div class="section-label"><h2>Starter packs</h2><p>${packs.length} installable packs · <button class="ghost" type="button" data-copy-mcp>Copy MCP / Router Setup</button></p></div>
      ${
        packs.length
          ? `<div class="grid">${packs
              .map(
                (pack) => `
            <article class="card">
              <div class="card-top"><h3>${escapeHtml(pack.name)}</h3></div>
              <p class="takeaway">${escapeHtml(pack.summary)}</p>
              <p class="takeaway">${pack.entryCount} entries · ${pack.vendoredSkillCount} vendored skills · ${pack.addonCount} fetch-from-source add-ons</p>
              <pre>${escapeHtml(pack.install.claude)}</pre>
              <div class="card-links">
                <a href="${escapeHtml(resolveAsset(pack.page || "/packs/" + pack.id + ".html"))}">Pack page</a>
                <a href="${escapeHtml(resolveAsset(pack.zip || "/packs/" + pack.id + ".zip"))}">Download zip</a>
                <a href="${escapeHtml(resolveAsset(pack.manifest || "/packs/" + pack.id + ".json"))}">Manifest</a>
              </div>
            </article>`,
              )
              .join("")}</div>`
          : `<div class="empty">Packs are not loaded.</div>`
      }
    `;
  }
  if (state.category === "Editing Styles") {
    const styles = filteredStyles();
    return `
      <div class="section-label"><h2>Editing styles</h2><p>${styles.length} saved references</p></div>
      ${styles.length ? `<div class="grid">${styles.map(styleCard).join("")}</div>` : `<div class="empty">No editing styles match this search.</div>`}
    `;
  }
  if (state.category === "References") {
    const refs = filteredReferences();
    return `
      <div class="section-label"><h2>References</h2><p>${refs.length} link-only entries, no stars or licenses</p></div>
      ${refs.length ? `<div class="intel-grid">${refs.map(referenceCard).join("")}</div>` : `<div class="empty">No references match this search.</div>`}
    `;
  }
  if (state.category === "Competitor Intel") {
    const intel = filteredIntel();
    return `
      <div class="section-label"><h2>Competitor intel</h2><p>${intel.length} recorded sightings</p></div>
      ${intel.length ? `<div class="intel-grid">${intel.map(intelCard).join("")}</div>` : `<div class="empty">No competitor sightings match this search.</div>`}
    `;
  }
  const paged = pagedSkills();
  return `
    <div class="section-label"><h2>Verified tools</h2><p>${paged.total} match · page ${paged.total ? state.page + 1 : 0}/${paged.pages} · ${state.pageSize}/page</p></div>
    ${pagerHtml(paged)}
    ${paged.pageItems.length ? `<div class="grid" id="skill-grid">${paged.pageItems.map(skillCard).join("")}</div>` : `<div class="empty">No tools match this search and filter.</div>`}
    ${pagerHtml(paged)}
  `;
}

function progressHtml() {
  const counts = state.data.counts || {};
  const current = Number(counts.skills || state.skills.length || 0);
  const target = Number(counts.target || 777777);
  const pct = target ? Math.min(100, (current / target) * 100) : 0;
  return `
    <section class="scale-progress" data-current="${current}" data-target="${target}" aria-label="Catalog scale">
      <div class="scale-progress-label"><b>${current}</b> / <span>${target}</span> install-ready skills</div>
      <div class="scale-progress-track" role="progressbar" aria-valuemin="0" aria-valuemax="${target}" aria-valuenow="${current}">
        <div class="scale-progress-bar" style="width: ${pct.toFixed(3)}%"></div>
      </div>
    </section>
  `;
}

function registryFilterHtml() {
  const counts = (state.data.counts && state.data.counts.byRegistry) || {};
  const options = [`<option value="all">All registries</option>`]
    .concat(
      REGISTRIES.map((name) => {
        const n = counts[name] || 0;
        return `<option value="${escapeHtml(name)}" ${state.registry === name ? "selected" : ""}>${escapeHtml(name)} (${n})</option>`;
      }),
    )
    .join("");
  return `<select id="registry-filter" aria-label="Registry filter">${options}</select>`;
}

function runtimeFilterHtml() {
  const pills = [`<button class="tab" type="button" data-runtime="all" aria-selected="${state.runtime === "all"}">All runtimes</button>`]
    .concat(
      RUNTIMES.map(
        (name) =>
          `<button class="tab" type="button" data-runtime="${escapeHtml(name)}" aria-selected="${state.runtime === name}">${escapeHtml(name)}</button>`,
      ),
    )
    .join("");
  return `<div class="tabs runtime-tabs" role="tablist" aria-label="Runtime filter">${pills}</div>`;
}

function render() {
  const data = state.data;
  const counts = data.counts;
  app.innerHTML = `
    <div class="shell">
      <header class="top">
        <div>
          <div class="brand-lockup">
            ${AIM_LOGO}
            <div>
              <p class="brand-kicker">AIM World / AIM Previz</p>
              <h1>Skills Hub</h1>
            </div>
          </div>
          <p class="lede">Verified tools, license fences, and director references for Grok Bot teammates, Codex, Claude Code, and Gemini 4 Neon — Unreal worlds, games, 3D/VFX, real cities, previz, audio, and general coding. Query Agent Brain MCP v2 (<a href="./aim-skills-mcp.mjs">find_stack</a>, get_playbook, check_compatibility) — do not dump <a href="./skills.json">/skills.json</a>. Recipes: <a href="./catalog/recipes.json">/catalog/recipes.json</a>. Catalog: <a href="./catalog/manifest.json">/catalog/manifest.json</a>.</p>
        </div>
        <div class="agent-row">
          <span class="chip">Grok Bot</span>
          <span class="chip">Codex</span>
          <span class="chip">Claude Code</span>
          <span class="chip">Gemini 4 Neon</span>
        </div>
      </header>

      ${progressHtml()}

      <section class="stats" aria-label="Registry stats">
        <div class="stat"><b>${counts.skills}</b><span>Verified repos / tools</span></div>
        <div class="stat safe"><b>${counts.commercialSafe}</b><span>Commercial-safe entries</span></div>
        <div class="stat fence"><b>${counts.studyOnly}</b><span>License-restricted entries</span></div>
        <div class="stat"><b>${counts.editingStyles}</b><span>Editing styles</span></div>
        <div class="stat"><b>${escapeHtml(data.updated)}</b><span>Last updated</span></div>
      </section>

      ${routerHtml()}

      <div class="endpoints">
        <button class="copy-url" type="button" data-copy-url="/catalog/manifest.json">Copy /catalog/manifest.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/catalog/search-index.json">Copy /catalog/search-index.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/catalog/recipes.json">Copy /catalog/recipes.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/catalog/playbooks.json">Copy /catalog/playbooks.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/skills.json">Copy /skills.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/llms.txt">Copy /llms.txt URL</button>
        <button class="copy-url" type="button" data-copy-url="/AGENTS.md">Copy /AGENTS.md URL</button>
        <button class="copy-url" type="button" data-copy-url="/packs/index.json">Copy /packs/index.json URL</button>
        <button class="copy-url" type="button" data-copy-url="/install.sh">Copy /install.sh URL</button>
        <button class="copy-url" type="button" data-copy-url="/aim-skills-mcp.mjs">Copy /aim-skills-mcp.mjs URL</button>
        <button class="copy-url" type="button" data-copy-url="/router.sh">Copy /router.sh URL</button>
      </div>

      <section class="connect" id="connect">
        <div class="section-label">
          <h2>Connect your agent</h2>
          <p><a href="./AGENTS.md">/AGENTS.md</a></p>
        </div>
        <p class="takeaway">Onboarding prompt for Codex, Claude Code, and Gemini Neon. Copy it into the agent before a 3D, motion, or editing task. Prefer the on-demand router over pasting skills.json.</p>
        <pre class="agent-prompt">${escapeHtml(state.agentsPrompt)}</pre>
        <div style="margin-top:10px; display:flex; gap:8px; flex-wrap:wrap">
          <button class="solid" type="button" data-copy-agents>Copy agent prompt</button>
          <button class="ghost" type="button" data-copy-mcp>Copy MCP / Router Setup</button>
        </div>
      </section>

      <section class="toolbar">
        <div class="search-row">
          <input class="search" id="search" type="search" placeholder="Search name, summary, tags, or repo" value="${escapeHtml(state.query)}" />
          ${registryFilterHtml()}
          <label class="toggle">
            <input id="safe-only" type="checkbox" ${state.commercialOnly || state.licenseFilter === "safe" ? "checked" : ""} />
            Commercial-Safe Only
          </label>
        </div>
        ${runtimeFilterHtml()}
        <div class="tabs license-tabs" role="tablist" aria-label="License filter">
          <button class="tab" type="button" data-license-filter="all" aria-selected="${state.licenseFilter === "all"}">All licenses</button>
          <button class="tab" type="button" data-license-filter="safe" aria-selected="${state.licenseFilter === "safe"}">Commercial-safe</button>
          <button class="tab" type="button" data-license-filter="fetch" aria-selected="${state.licenseFilter === "fetch"}">Fetch-from-source</button>
        </div>
        <div class="tabs" role="tablist">
          ${CATEGORIES.map(
            (category) =>
              `<button class="tab" type="button" role="tab" data-category="${escapeHtml(category)}" aria-selected="${state.category === category}">${escapeHtml(category)}</button>`,
          ).join("")}
        </div>
      </section>

      <main id="catalog">${catalogHtml()}</main>

      <section class="panel" id="fences">
        <div class="section-label"><h2>License fences</h2><p>Hard stops for commercial AIM work · ${counts.studyOnly} fetch-from-source entries live in the catalog filter</p></div>
        <div class="fence-grid">
          ${(data.licenseFences || [])
            .map(
              (fence) => `
                <article class="fence">
                  <div class="meta">
                    <span class="badge rose">${escapeHtml(fence.license)}</span>
                    <span class="warn">${escapeHtml(fence.license)}</span>
                  </div>
                  <h3>${escapeHtml(fence.name)}</h3>
                  <p>${escapeHtml(fence.rule)}</p>
                  <div class="card-links" style="margin-top:10px">${linkOrEmpty(fence.repoUrl, "Repository")}</div>
                </article>
              `,
            )
            .join("")}
        </div>
      </section>

      ${
        state.category === "References" || state.category === "Competitor Intel"
          ? ""
          : `<section class="panel" id="references">
        <div class="section-label"><h2>References</h2><p>Link-only visual and method notes</p></div>
        <div class="intel-grid">${(data.references || []).map(referenceCard).join("")}</div>
      </section>`
      }

      ${
        state.category === "Competitor Intel"
          ? ""
          : `<section class="panel" id="intel">
        <div class="section-label"><h2>Competitor intel</h2><p>Higgsfield and distribution sightings</p></div>
        <div class="intel-grid">${(data.competitorIntel || []).map(intelCard).join("")}</div>
      </section>`
      }

      <footer>
        ${AIM_LOGO.replace('class="aim-logo"', 'class="aim-logo aim-logo-sm"')}
        <span>Registry values are taken only from the verified AIM watchlists. Missing stars, URLs, or licenses stay blank.</span>
      </footer>
    </div>
    <div class="drawer-backdrop ${state.openId ? "open" : ""}" data-close></div>
    <aside class="drawer ${state.openId ? "open" : ""}" aria-hidden="${state.openId ? "false" : "true"}">${drawerHtml()}</aside>
    <div class="toast" role="status"></div>
  `;

  bindLiveFilters();
}

function refreshCatalog() {
  const catalog = document.querySelector("#catalog");
  if (catalog) catalog.innerHTML = catalogHtml();
}

function refreshDrawer() {
  const drawer = document.querySelector("aside.drawer");
  const backdrop = document.querySelector(".drawer-backdrop");
  if (!drawer || !backdrop) return;
  const open = Boolean(state.openId);
  drawer.classList.toggle("open", open);
  backdrop.classList.toggle("open", open);
  drawer.setAttribute("aria-hidden", open ? "false" : "true");
  drawer.innerHTML = drawerHtml();
}

function bindLiveFilters() {
  const search = document.querySelector("#search");
  search?.addEventListener("input", (event) => {
    state.query = event.target.value;
    state.page = 0;
    refreshCatalog();
  });
  bindRouter();
}

function bindRouter() {
  const input = document.querySelector("#router-query");
  const pack = document.querySelector("#router-pack");
  const safe = document.querySelector("#router-safe");
  const limit = document.querySelector("#router-limit");
  const results = document.querySelector("#router-results");
  const refresh = () => {
    if (input) state.routerQuery = input.value;
    if (pack) state.routerPack = pack.value;
    if (safe) state.routerSafe = safe.checked;
    if (limit) state.routerLimit = Number(limit.value) || 8;
    if (results) results.innerHTML = routerResultsHtml();
  };
  input?.addEventListener("input", refresh);
  pack?.addEventListener("change", refresh);
  safe?.addEventListener("change", refresh);
  limit?.addEventListener("change", refresh);
}

function onClick(event) {
  const target = event.target.closest("button, article, a, [data-close]");
  if (!target) return;

  if (target.matches("[data-close]")) {
    state.openId = null;
    refreshDrawer();
    return;
  }
  if (target.dataset.category) {
    state.category = target.dataset.category;
    state.page = 0;
    render();
    return;
  }
  if (target.dataset.runtime) {
    state.runtime = target.dataset.runtime;
    state.page = 0;
    render();
    return;
  }
  if (target.dataset.licenseFilter) {
    state.licenseFilter = target.dataset.licenseFilter;
    state.commercialOnly = state.licenseFilter === "safe";
    state.page = 0;
    render();
    return;
  }
  if (target.dataset.pagePrev != null) {
    state.page -= 1;
    refreshCatalog();
    document.querySelector("#catalog")?.scrollIntoView({ block: "start" });
    return;
  }
  if (target.dataset.pageNext != null) {
    state.page += 1;
    refreshCatalog();
    document.querySelector("#catalog")?.scrollIntoView({ block: "start" });
    return;
  }
  if (target.matches("[data-copy-mcp]")) {
    copyText(MCP_SETUP, "MCP / router setup copied");
    return;
  }
  if (target.dataset.copyPack) {
    copyText(target.dataset.copyPack, "Pack install copied");
    return;
  }
  if (target.dataset.copyInstall) {
    const skill = skillById(target.dataset.copyInstall);
    if (skill) copyText(installCommand(skill), "Install copied");
    return;
  }
  if (target.dataset.copyUrl) {
    copyText(absolute(target.dataset.copyUrl), "URL copied");
    return;
  }
  if (target.matches("[data-copy-agents]")) {
    copyText(state.agentsPrompt, "Agent prompt copied");
    return;
  }
  if (target.dataset.copyStyle) {
    const style = (state.data.editingStyles || []).find((item) => item.id === target.dataset.copyStyle);
    if (style) copyText(style.directorPrompt, "Director prompt copied");
    return;
  }
  if (target.dataset.copyCard) {
    const id = target.dataset.copyCard;
    const kind = target.dataset.copyKind;
    const key = { codex: "codexSnippet", claude: "claudeSnippet", neon: "neonSnippet" }[kind];
    const label = { codex: "Codex snippet copied", claude: "Claude Code snippet copied", neon: "Gemini Neon snippet copied" }[kind];
    const current = skillById(id);
    if (current && current[key]) {
      copyText(current[key], label);
      return;
    }
    hydrateSkill(id).then((skill) => {
      if (skill && key) copyText(buildSnippets(skill)[key], label);
    });
    return;
  }
  if (target.dataset.snippet) {
    state.snippet = target.dataset.snippet;
    refreshDrawer();
    return;
  }
  if (target.matches("[data-copy-snippet]")) {
    const skill = skillById(state.openId);
    const ready = skill ? buildSnippets(skill) : null;
    const key = { codex: "codexSnippet", claude: "claudeSnippet", neon: "neonSnippet" }[state.snippet];
    if (ready) copyText(ready[key], "Snippet copied");
    return;
  }
  if (target.dataset.open && !event.target.closest("a")) {
    state.openId = target.dataset.open;
    state.snippet = "codex";
    refreshDrawer();
    hydrateSkill(state.openId).then(() => {
      if (state.openId) refreshDrawer();
    });
  }
}

function onKey(event) {
  if (event.key === "Escape" && state.openId) {
    state.openId = null;
    refreshDrawer();
  }
  if ((event.key === "Enter" || event.key === " ") && event.target.dataset?.open) {
    event.preventDefault();
    state.openId = event.target.dataset.open;
    state.snippet = "codex";
    refreshDrawer();
    hydrateSkill(state.openId).then(() => {
      if (state.openId) refreshDrawer();
    });
  }
}

async function boot() {
  let manifest;
  try {
    manifest = await fetchJson("/catalog/manifest.json");
  } catch {
    app.innerHTML = `<div class="shell"><p>Could not load /catalog/manifest.json.</p></div>`;
    return;
  }
  let index;
  try {
    index = await fetchJson(manifest.searchIndexGzip || manifest.searchIndex || "/catalog/search-index.json.gz");
  } catch {
    app.innerHTML = `<div class="shell"><p>Could not load /catalog/search-index.json.</p></div>`;
    return;
  }
  state.data = {
    name: manifest.name,
    updated: manifest.updated,
    counts: manifest.counts || index.counts || {},
    editingStyles: manifest.editingStyles || [],
    competitorIntel: manifest.competitorIntel || [],
    references: manifest.references || [],
    licenseFences: manifest.licenseFences || [],
    endpoints: manifest.endpoints || {},
    catalogManifest: manifest.catalogManifest,
    shards: manifest.shards || [],
  };
  state.skills = index.skills || [];
  state.pageSize = manifest.pageSize || index.pageSize || 48;
  const agents = await fetch(resolveAsset("/AGENTS.md"));
  state.agentsPrompt = agents.ok ? await agents.text() : "";
  const packs = await fetch(resolveAsset("/packs/index.json"));
  state.packs = packs.ok ? await packs.json() : { packs: [] };
  try {
    state.recipes = await fetchJson("/catalog/recipes.json");
  } catch {
    state.recipes = { recipes: [] };
  }
  try {
    state.playbooks = await fetchJson("/catalog/playbooks.json");
  } catch {
    state.playbooks = { playbooks: [] };
  }
  render();
  if (!state.bound) {
    document.body.addEventListener("click", onClick);
    document.body.addEventListener("keydown", onKey);
    document.body.addEventListener("change", (event) => {
      if (event.target.id === "safe-only") {
        state.commercialOnly = event.target.checked;
        state.licenseFilter = event.target.checked ? "safe" : "all";
        state.page = 0;
        render();
      }
      if (event.target.id === "registry-filter") {
        state.registry = event.target.value || "all";
        state.page = 0;
        refreshCatalog();
      }
    });
    state.bound = true;
  }
}

boot();
