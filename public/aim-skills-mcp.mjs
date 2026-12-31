#!/usr/bin/env node
/**
 * AIM Skills Hub — On-Demand Skill Router + stdio MCP server
 *
 * Pure Node.js 18+. Zero npm dependencies.
 * Works as a saved .mjs file and as `curl | node -` (dynamic import, no static ESM).
 *
 * CLI:
 *   curl -fsSL https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs | node - search "unreal volumetric clouds" --limit 8 --commercial-only
 *   node ~/.cache/aim-skills-hub/aim-skills-mcp.mjs search "godot navigation" --json --limit 10
 *   node ~/.cache/aim-skills-hub/aim-skills-mcp.mjs packs
 *   node ~/.cache/aim-skills-hub/aim-skills-mcp.mjs get owner/repo
 *
 * MCP:
 *   node ~/.cache/aim-skills-hub/aim-skills-mcp.mjs --mcp
 *
 * Cache: ~/.cache/aim-skills-hub/search-index.json (sharded catalog; falls back to skills.json)
 */
(async () => {
const fs = await import("node:fs/promises");
const os = await import("node:os");
const path = await import("node:path");
const zlib = await import("node:zlib");
const { promisify } = await import("node:util");
const gunzip = promisify(zlib.gunzip);
const { mkdir, readFile, stat, writeFile } = fs;
const { homedir } = os;
const { dirname, join } = path;
process.stdout.on("error", (error) => {
  if (error.code === "EPIPE") process.exit(0);
});

const HUB = (process.env.AIM_HUB_URL || "https://pakkoideas.github.io/aim-skills-hub").replace(/\/$/, "");
const CACHE_DIR = process.env.AIM_CACHE_DIR || join(homedir(), ".cache", "aim-skills-hub");
const SKILLS_CACHE = join(CACHE_DIR, "skills.json");
const INDEX_CACHE = join(CACHE_DIR, "search-index.json");
const PACKS_CACHE = join(CACHE_DIR, "packs.json");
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
const MAX_AGE_MS = 60 * 60 * 1000;
const DEFAULT_LIMIT = 8;
const MAX_LIMIT = 25;
const PROTOCOL = "2024-11-05";
const VERSION = "2.0.0";
const RECIPES_CACHE = join(CACHE_DIR, "recipes.json");
const PLAYBOOKS_CACHE = join(CACHE_DIR, "playbooks.json");
const FIELD_NOTES_CACHE = join(CACHE_DIR, "field-notes.json");

const FIELD_WEIGHTS = {
  name: 5,
  repo: 4,
  pack: 3,
  group: 3,
  tags: 3,
  summary: 2,
  bestFor: 2,
  license: 1,
};

const STOP = new Set([
  "a",
  "an",
  "the",
  "of",
  "for",
  "and",
  "or",
  "to",
  "in",
  "on",
  "with",
  "from",
  "by",
  "at",
  "as",
  "is",
  "it",
]);

function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[^a-z0-9+]+/i)
    .filter((token) => token && !STOP.has(token) && (token.length > 1 || /^(c|r|go|ui|3d|ae|c4d)$/i.test(token)));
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
  if (match) return match[1].replace(/\.git$/i, "");
  return "";
}

function installSpecOf(skill) {
  if (skill?.installSpec) return String(skill.installSpec);
  const repo = githubRepo(skill);
  const registry = String(skill?.registry || "github");
  const prefix = REGISTRY_PREFIX[registry] || "";
  return repo ? `${prefix}${repo}` : "";
}

function starsOf(skill) {
  const value = Number(String(skill?.stars ?? "").replace(/,/g, ""));
  return Number.isFinite(value) ? value : 0;
}

function packIdsFromIndex(packsDoc) {
  return (packsDoc?.packs || []).map((pack) => String(pack.id || "").toLowerCase()).filter(Boolean);
}

function inferPack(skill, packIds) {
  const tags = (skill.tags || []).map((tag) => String(tag).toLowerCase());
  const compactTags = tags.map((tag) => tag.replace(/-/g, ""));
  for (const id of packIds) {
    const compact = id.replace(/-/g, "");
    if (tags.includes(id) || compactTags.includes(compact)) return id;
  }
  return "";
}

function groupOf(skill) {
  const tag = (skill.tags || []).find((item) => /^wave[-_]/.test(String(item)));
  if (tag) return String(tag);
  return String(skill.source || skill.category || "");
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
  if (restricted && spec) {
    return `curl -fsSL ${HUB}/install.sh | sh -s -- add ${spec} ${agent}`;
  }
  const compactLine =
    agent === "codex" ? skill.installCodex : agent === "gemini" ? skill.installGemini : skill.installClaude;
  if (compactLine) return String(compactLine);
  const recipe = skill.install || {};
  const pick =
    agent === "codex" ? recipe.codex : agent === "gemini" ? recipe.gemini : recipe.claudeCode || recipe.claude;
  const first = String(pick || recipe.codex || recipe.gemini || "")
    .split("\n")
    .map((line) => line.trim())
    .find(Boolean);
  return first || (spec ? `curl -fsSL ${HUB}/install.sh | sh -s -- add ${spec} ${agent}` : "");
}

function compactSkill(skill, packIds, score = null) {
  const repo = githubRepo(skill);
  const restricted = !skill.commercialSafe || skill.studyOnly;
  const hit = {
    name: skill.name,
    repo,
    stars: starsOf(skill) || null,
    license: skill.license || "Not stated",
    commercial_safe: Boolean(skill.commercialSafe) && !skill.studyOnly,
    pack: inferPack(skill, packIds),
    group: groupOf(skill),
    summary: skill.summary || skill.bestFor || "",
    install: installCommand(skill, "claude"),
  };
  if (restricted && skill.registry === "asset") {
    hit.install_note = "Download directly from source. " + (skill.usageNote || skill.licenseNote || "Check the source license before use.");
  } else if (restricted && repo) {
    hit.install_note = `Restricted license — fetch from source: install.sh add ${repo}`;
  }
  if (score != null) hit.score = Number(score.toFixed(4));
  return hit;
}

function fullSkill(skill, packIds) {
  return {
    ...compactSkill(skill, packIds),
    id: skill.id,
    category: skill.category,
    tags: skill.tags || [],
    registry: skill.registry || "github",
    repoUrl: skill.repoUrl || "",
    docsUrl: skill.docsUrl || "",
    bestFor: skill.bestFor || "",
    usageNote: skill.usageNote || skill.licenseNote || "",
    studyOnly: Boolean(skill.studyOnly),
    install: {
      claude: installCommand(skill, "claude"),
      codex: installCommand(skill, "codex"),
      gemini: installCommand(skill, "gemini"),
      notes: skill.install?.notes || "",
    },
    installSource: skill.installSource || "",
  };
}

function fieldText(skill, packIds) {
  return {
    name: skill.name || "",
    repo: `${githubRepo(skill)} ${skill.repoUrl || ""} ${skill.id || ""}`,
    pack: inferPack(skill, packIds),
    group: groupOf(skill),
    tags: (skill.tags || []).join(" "),
    summary: `${skill.summary || ""} ${skill.bestFor || ""} ${skill.replaces || ""}`,
    bestFor: skill.bestFor || "",
    license: `${skill.license || ""} ${skill.licenseNote || ""}`,
  };
}

function termFreq(tokens) {
  const map = new Map();
  for (const token of tokens) map.set(token, (map.get(token) || 0) + 1);
  return map;
}

function idfMap(queryTerms, docs) {
  const n = docs.length || 1;
  const map = new Map();
  for (const term of queryTerms) {
    let df = 0;
    for (const doc of docs) {
      if (doc.has(term)) df += 1;
    }
    map.set(term, Math.log(1 + (n - df + 0.5) / (df + 0.5)));
  }
  return map;
}

function bm25Field(tf, fieldLen, avgLen, idf, k1 = 1.5, b = 0.75) {
  if (!tf) return 0;
  return (idf * (tf * (k1 + 1))) / (tf + k1 * (1 - b + b * (fieldLen / Math.max(avgLen, 1))));
}

function scoreSkills(skills, query, packIds) {
  const queryTerms = [...new Set(tokenize(query))];
  if (!queryTerms.length) return skills.map((skill) => ({ skill, score: 0 }));
  const queryText = String(query).toLowerCase().trim();
  const fields = skills.map((skill) => fieldText(skill, packIds));
  const tokenized = fields.map((field) => {
    const byField = {};
    const all = new Set();
    for (const [name, text] of Object.entries(field)) {
      const tokens = tokenize(text);
      byField[name] = { tokens, tf: termFreq(tokens), len: tokens.length || 1 };
      for (const token of tokens) all.add(token);
    }
    return { byField, all };
  });
  const idf = idfMap(queryTerms, tokenized.map((row) => row.all));
  const avgLen = {};
  for (const name of Object.keys(FIELD_WEIGHTS)) {
    avgLen[name] = tokenized.reduce((sum, row) => sum + row.byField[name].len, 0) / Math.max(tokenized.length, 1);
  }
  return skills.map((skill, index) => {
    const row = tokenized[index];
    const field = fields[index];
    let score = 0;
    let matched = 0;
    for (const term of queryTerms) {
      if (row.all.has(term)) matched += 1;
    }
    for (const [name, weight] of Object.entries(FIELD_WEIGHTS)) {
      const bag = row.byField[name];
      let fieldScore = 0;
      for (const term of queryTerms) {
        fieldScore += bm25Field(bag.tf.get(term) || 0, bag.len, avgLen[name], idf.get(term) || 0);
      }
      score += weight * fieldScore;
    }
    if (queryText && String(field.name).toLowerCase().includes(queryText)) score += 12;
    else if (queryText && String(field.summary).toLowerCase().includes(queryText)) score += 4;
    const hay = Object.values(field).join(" ").toLowerCase();
    for (let i = 0; i < queryTerms.length - 1; i += 1) {
      if (hay.includes(`${queryTerms[i]} ${queryTerms[i + 1]}`)) score += 8;
    }
    if (queryTerms.length) score *= 0.25 + 0.75 * (matched / queryTerms.length);
    const starBoost = 1 + Math.log10(starsOf(skill) + 1) / 6;
    score *= starBoost;
    return { skill, score };
  });
}

function searchSkills(catalog, packsDoc, { query, pack, commercialOnly, limit }) {
  const packIds = packIdsFromIndex(packsDoc);
  const packFilter = String(pack || "").trim().toLowerCase();
  const cap = Math.min(Math.max(Number(limit) || DEFAULT_LIMIT, 1), MAX_LIMIT);
  let pool = catalog.skills || [];
  if (commercialOnly) pool = pool.filter((skill) => skill.commercialSafe && !skill.studyOnly);
  if (packFilter) {
    pool = pool.filter((skill) => {
      const inferred = inferPack(skill, packIds);
      return inferred === packFilter || inferred.replace(/-/g, "") === packFilter.replace(/-/g, "");
    });
  }
  const ranked = scoreSkills(pool, query, packIds)
    .filter((row) => row.score > 0)
    .sort((a, b) => b.score - a.score || starsOf(b.skill) - starsOf(a.skill))
    .slice(0, cap);
  return {
    query,
    pack: packFilter || null,
    commercial_only: Boolean(commercialOnly),
    limit: cap,
    count: ranked.length,
    catalog: catalog.counts || { skills: (catalog.skills || []).length },
    hits: ranked.map((row) => compactSkill(row.skill, packIds, row.score)),
  };
}

function findSkill(catalog, repo) {
  const needle = String(repo || "")
    .trim()
    .replace(/^https?:\/\/(www\.)?github\.com\//i, "")
    .replace(/\.git$/i, "")
    .toLowerCase();
  if (!needle) return null;
  return (catalog.skills || []).find((skill) => {
    const id = String(skill.id || "").toLowerCase();
    const handle = githubRepo(skill).toLowerCase();
    return handle === needle || id === needle || handle.endsWith(`/${needle}`);
  });
}

function listPacksPayload(packsDoc) {
  const packs = (packsDoc?.packs || []).map((pack) => ({
    id: pack.id,
    name: pack.name,
    summary: pack.summary,
    entryCount: pack.entryCount,
    addonCount: pack.addonCount,
    vendoredSkillCount: pack.vendoredSkillCount,
    install: pack.install,
  }));
  return { updated: packsDoc?.updated || null, count: packs.length, packs };
}

function cacheFresh(file, force) {
  if (force) return false;
  return stat(file)
    .then((info) => Date.now() - info.mtimeMs < MAX_AGE_MS)
    .catch(() => false);
}

async function parseFetchedJson(url, response) {
  const ctype = response.headers.get("content-type") || "";
  if (!response.ok || ctype.includes("text/html")) return null;
  if (url.endsWith(".gz")) {
    const buf = Buffer.from(await response.arrayBuffer());
    try {
      return JSON.parse(buf.toString("utf8"));
    } catch {
      return JSON.parse((await gunzip(buf)).toString("utf8"));
    }
  }
  try {
    return await response.json();
  } catch {
    return null;
  }
}

async function fetchJson(url) {
  const headers = { accept: "application/json, application/gzip" };
  const first = await fetch(url, { headers });
  const parsed = await parseFetchedJson(url, first);
  if (parsed) return parsed;
  if (!url.endsWith(".gz")) {
    const gzUrl = `${url}.gz`;
    const gz = await fetch(gzUrl, { headers });
    const fromGz = await parseFetchedJson(gzUrl, gz);
    if (fromGz) return fromGz;
  }
  throw new Error(`Failed to fetch ${url}: HTTP ${first.status}`);
}

async function loadCachedOrFetch(file, url, force) {
  if (process.env.AIM_SKILLS_JSON && file === SKILLS_CACHE) {
    return JSON.parse(await readFile(process.env.AIM_SKILLS_JSON, "utf8"));
  }
  if (process.env.AIM_PACKS_JSON && file === PACKS_CACHE) {
    return JSON.parse(await readFile(process.env.AIM_PACKS_JSON, "utf8"));
  }
  if (await cacheFresh(file, force)) {
    return JSON.parse(await readFile(file, "utf8"));
  }
  const data = await fetchJson(url);
  await mkdir(dirname(file), { recursive: true });
  await writeFile(file, JSON.stringify(data));
  return data;
}

async function loadShardSkill(compact, forceRefresh) {
  if (compact?.install && (compact.codexSnippet || compact.install.codex)) return compact;
  const shardId = compact?.shard;
  if (!shardId) return compact;
  const shard = await loadCachedOrFetch(
    join(CACHE_DIR, "shards", `${shardId}.json`),
    `${HUB}/catalog/shards/${shardId}.json`,
    forceRefresh,
  );
  const full = (shard.skills || []).find((item) => item.id === compact.id);
  return full || compact;
}

async function loadCatalog(forceRefresh) {
  const packsDoc = await loadCachedOrFetch(PACKS_CACHE, `${HUB}/packs/index.json`, forceRefresh).catch(() => ({ packs: [] }));
  try {
    const index = await loadCachedOrFetch(INDEX_CACHE, `${HUB}/catalog/search-index.json`, forceRefresh);
    const skills = index.skills || [];
    if (!skills.length) throw new Error("empty search index");
    return { catalog: { skills, counts: index.counts || {}, name: index.name, updated: index.updated }, packsDoc };
  } catch {
    const catalog = await loadCachedOrFetch(SKILLS_CACHE, `${HUB}/skills.json`, forceRefresh);
    return { catalog, packsDoc };
  }
}

async function loadBrain(forceRefresh) {
  const [recipes, playbooks, fieldNotes] = await Promise.all([
    loadCachedOrFetch(RECIPES_CACHE, `${HUB}/catalog/recipes.json`, forceRefresh).catch(() => ({ recipes: [] })),
    loadCachedOrFetch(PLAYBOOKS_CACHE, `${HUB}/catalog/playbooks.json`, forceRefresh).catch(() => ({ playbooks: [] })),
    loadCachedOrFetch(FIELD_NOTES_CACHE, `${HUB}/catalog/field-notes.json`, forceRefresh).catch(() => ({ notes: [] })),
  ]);
  return { recipes: recipes.recipes || [], playbooks: playbooks.playbooks || [], fieldNotes: fieldNotes.notes || [] };
}

function recipeScore(recipe, terms) {
  const hay = `${recipe.id} ${recipe.domain} ${recipe.title} ${recipe.goal} ${(recipe.stack || []).map((item) => item.name || item.id).join(" ")}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (hay.includes(term)) score += 3;
  }
  if (recipe.title && terms.some((term) => String(recipe.title).toLowerCase().includes(term))) score += 8;
  return score;
}

function findStack(catalog, packsDoc, brain, args) {
  const goal = String(args.goal || args.query || "").trim();
  const terms = tokenize(goal);
  const runtime = String(args.runtime || "").trim();
  const domain = String(args.domain || "").trim().toLowerCase();
  const commercialOnly = Boolean(args.commercial_only ?? args.commercialOnly);
  let recipes = brain.recipes || [];
  if (domain) recipes = recipes.filter((recipe) => String(recipe.domain || "").toLowerCase().includes(domain));
  if (runtime) recipes = recipes.filter((recipe) => (recipe.runtimes || []).includes(runtime));
  if (commercialOnly) recipes = recipes.filter((recipe) => recipe.commercialSafeOnly);
  const ranked = recipes
    .map((recipe) => ({ recipe, score: recipeScore(recipe, terms) }))
    .filter((row) => !terms.length || row.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, 3)
    .map((row) => row.recipe);
  const search = searchSkills(catalog, packsDoc, {
    query: goal,
    commercialOnly,
    limit: 8,
  });
  return {
    goal,
    runtime: runtime || null,
    domain: domain || null,
    commercial_only: commercialOnly,
    recipes: ranked,
    fallback_skills: search.hits,
    note: ranked.length
      ? "Matched Task-to-Stack recipes first. Install with oneCommandInstall or per-stack install lines. Read gotchas before vendoring."
      : "No recipe matched; returning ranked catalog skills. Prefer find_stack with a shorter goal or list_recipes.",
  };
}

async function getPlaybook(slug, forceRefresh) {
  const brain = await loadBrain(forceRefresh);
  const needle = String(slug || "").trim().toLowerCase();
  const row =
    brain.playbooks.find((item) => item.slug === needle || item.skillId === needle) ||
    brain.playbooks.find((item) => String(item.repoUrl || "").toLowerCase().includes(needle)) ||
    brain.playbooks.find((item) => String(item.name || "").toLowerCase() === needle);
  if (!row) return { error: `No playbook for ${slug}` };
  let markdown = "";
  try {
    const res = await fetch(`${HUB}${row.path}`);
    if (res.ok) markdown = await res.text();
  } catch {
    markdown = "";
  }
  const notes = brain.fieldNotes.filter((note) => (note.skills || []).includes(row.skillId) || (note.skills || []).includes(row.slug));
  return { playbook: row, markdown, fieldNotes: notes };
}

function listRecipes(brain, domain) {
  let recipes = brain.recipes || [];
  const d = String(domain || "").trim().toLowerCase();
  if (d) recipes = recipes.filter((recipe) => String(recipe.domain || "").toLowerCase().includes(d));
  return {
    count: recipes.length,
    recipes: recipes.map((recipe) => ({
      id: recipe.id,
      domain: recipe.domain,
      title: recipe.title,
      goal: recipe.goal,
      runtimes: recipe.runtimes,
      commercialSafeOnly: recipe.commercialSafeOnly,
      loadout: recipe.loadout,
      oneCommandInstall: recipe.oneCommandInstall,
      stackIds: (recipe.stack || []).map((item) => item.id),
    })),
  };
}

function checkCompatibility(catalog, brain, args) {
  const repos = Array.isArray(args.repos) ? args.repos : String(args.repos || "").split(/[\s,]+/).filter(Boolean);
  const target = String(args.target_runtime || args.runtime || "").trim();
  const commercialOnly = Boolean(args.commercial_only ?? args.commercialOnly);
  const flags = [];
  const skills = [];
  for (const repo of repos) {
    const skill = findSkill(catalog, repo);
    if (!skill) {
      flags.push({ repo, severity: "stop", issue: "not in catalog" });
      continue;
    }
    const lic = String(skill.license || "").toLowerCase();
    const tier = skill.licenseTier || (lic.includes("mpl") ? "mpl-file-copyleft" : skill.commercialSafe && !skill.studyOnly ? "commercial-safe" : "fetch-only-restricted");
    const runtimes = skill.runtimes || [];
    if (commercialOnly && (!skill.commercialSafe || skill.studyOnly)) {
      flags.push({ repo, id: skill.id, severity: "stop", issue: `not commercial-safe (${skill.license || "unlicensed"})`, licenseTier: tier });
    } else if (tier === "mpl-file-copyleft") {
      flags.push({ repo, id: skill.id, severity: "warn", issue: "MPL-2.0 file-level reciprocity — do not vendor", licenseTier: tier });
    } else if (tier === "fetch-only-restricted") {
      flags.push({ repo, id: skill.id, severity: "warn", issue: `fetch-from-source: ${skill.license || "restricted"}`, licenseTier: tier });
    }
    if (target && runtimes.length && !runtimes.includes(target)) {
      flags.push({ repo, id: skill.id, severity: "warn", issue: `runtime mismatch: have [${runtimes.join(", ")}], want ${target}` });
    }
    const notes = brain.fieldNotes.filter((note) => (note.skills || []).includes(skill.id));
    for (const note of notes) flags.push({ repo, id: skill.id, severity: note.severity || "info", issue: note.summary, noteId: note.id });
    skills.push({
      id: skill.id,
      repo: githubRepo(skill),
      license: skill.license,
      licenseTier: tier,
      runtimes,
      commercial_safe: Boolean(skill.commercialSafe) && !skill.studyOnly,
      install: installCommand(skill, "claude"),
    });
  }
  return { ok: !flags.some((flag) => flag.severity === "stop"), flags, skills };
}

function installPackPayload(packsDoc, packId) {
  const pack = (packsDoc.packs || []).find((item) => item.id === packId);
  if (!pack) return { error: `Unknown pack ${packId}. Use list_packs.` };
  return {
    id: pack.id,
    name: pack.name,
    summary: pack.summary,
    kind: pack.kind || "starter",
    entryCount: pack.entryCount,
    addonCount: pack.addonCount,
    vendoredSkillCount: pack.vendoredSkillCount,
    install: pack.install,
  };
}

function formatMarkdown(result) {
  const lines = [
    `# AIM Skills Hub — top ${result.count} for "${result.query}"`,
    "",
    result.commercial_only ? "Filter: commercial-safe only." : "Filter: all licenses (restricted skills use `install.sh add <owner/repo>`).",
    result.pack ? `Pack: ${result.pack}` : "",
    "",
  ].filter((line, index, all) => line !== "" || all[index - 1] !== "");
  if (!result.hits.length) {
    lines.push("No matching skills. Try a shorter query or drop `--commercial-only`.");
    return lines.join("\n");
  }
  result.hits.forEach((hit, index) => {
    const stars = hit.stars ? ` ★ ${hit.stars}` : "";
    const safe = hit.commercial_safe ? "commercial-safe" : "restricted";
    const pack = hit.pack ? ` · ${hit.pack}` : "";
    lines.push(`${index + 1}. **${hit.name}** (\`${hit.repo || "n/a"}\`)${stars} · ${hit.license} · ${safe}${pack}`);
    if (hit.summary) lines.push(`   ${hit.summary}`);
    if (hit.install_note) lines.push(`   ${hit.install_note}`);
    lines.push("   ```");
    lines.push(`   ${hit.install}`);
    lines.push("   ```");
    lines.push("");
  });
  lines.push("Do not dump /skills.json into context. Re-run search for the next task.");
  return lines.join("\n");
}

function helpText() {
  return `AIM Skills Hub Agent Brain v2 — recipes, playbooks, and skills without loading skills.json.

Usage:
  node aim-skills-mcp.mjs search "<query>" [--limit 8] [--pack previz] [--commercial-only] [--json] [--refresh]
  node aim-skills-mcp.mjs find-stack "<goal>" [--runtime browser-webgpu] [--domain real-3d-cities] [--commercial-only] [--json]
  node aim-skills-mcp.mjs playbook <slug-or-repo> [--json]
  node aim-skills-mcp.mjs recipes [--domain game-dev] [--json]
  node aim-skills-mcp.mjs check <owner/repo> [owner/repo...] [--runtime unreal] [--commercial-only] [--json]
  node aim-skills-mcp.mjs install-pack <pack-id> [--json]
  node aim-skills-mcp.mjs packs [--json] [--refresh]
  node aim-skills-mcp.mjs get <owner/repo> [--json] [--refresh]
  node aim-skills-mcp.mjs --mcp

Pipe:
  curl -fsSL ${HUB}/aim-skills-mcp.mjs | node - find-stack "real city in metres" --commercial-only

Setup:
  curl -fsSL ${HUB}/router.sh | sh
`;
}

function parseArgs(argv) {
  const flags = {
    mcp: false,
    refresh: false,
    json: false,
    commercialOnly: false,
    help: false,
    limit: DEFAULT_LIMIT,
    pack: "",
    runtime: "",
    domain: "",
    cmd: "",
    rest: [],
  };
  for (let i = 0; i < argv.length; i += 1) {
    const arg = argv[i];
    if (arg === "--mcp") flags.mcp = true;
    else if (arg === "--refresh") flags.refresh = true;
    else if (arg === "--json") flags.json = true;
    else if (arg === "--commercial-only" || arg === "--commercial_only") flags.commercialOnly = true;
    else if (arg === "--help" || arg === "-h") flags.help = true;
    else if (arg === "--limit") flags.limit = Number(argv[(i += 1)]);
    else if (arg.startsWith("--limit=")) flags.limit = Number(arg.slice(8));
    else if (arg === "--pack") flags.pack = argv[(i += 1)] || "";
    else if (arg.startsWith("--pack=")) flags.pack = arg.slice(7);
    else if (arg === "--runtime") flags.runtime = argv[(i += 1)] || "";
    else if (arg.startsWith("--runtime=")) flags.runtime = arg.slice(10);
    else if (arg === "--domain") flags.domain = argv[(i += 1)] || "";
    else if (arg.startsWith("--domain=")) flags.domain = arg.slice(9);
    else if (!arg.startsWith("-")) flags.rest.push(arg);
  }
  flags.cmd = flags.rest[0] || (flags.mcp ? "mcp" : "help");
  flags.query = flags.rest.slice(1).join(" ").trim();
  flags.repo = flags.rest[1] || "";
  return flags;
}

function encodeMcp(message, framing) {
  const json = JSON.stringify(message);
  if (framing === "line") return `${json}\n`;
  const payload = Buffer.from(json, "utf8");
  return `Content-Length: ${payload.length}\r\n\r\n${json}`;
}


async function loadSimLibrary(forceRefresh) {
  return loadCachedOrFetch(join(CACHE_DIR, "sim-library.json"), `${HUB}/catalog/sim-library.json`, forceRefresh);
}

function simScore(entry, terms) {
  const id = String(entry.id || "").toLowerCase();
  const name = String(entry.name || "").toLowerCase();
  const hay = `${id} ${name} ${entry.category || ""} ${entry.family || ""} ${entry.description || ""} ${(entry.presets || []).map((p) => p.name).join(" ")} ${(entry.linked_types || []).join(" ")}`.toLowerCase();
  let score = 0;
  for (const term of terms) {
    if (id === term || name === term) score += 20;
    else if (id.includes(term) || name.includes(term)) score += 6;
    else if (hay.includes(term)) score += 2;
  }
  return score;
}

async function getSimPreset(args, forceRefresh) {
  const lib = await loadSimLibrary(forceRefresh);
  const entries = lib.entries || [];
  const query = String(args.query || args.id || args.sim || args.q || "").trim();
  const presetName = String(args.preset || "").trim().toLowerCase();
  const solvers = new Map((lib.solvers || []).map((s) => [s.id, s]));
  const solverInfo = (id) => {
    const s = solvers.get(id);
    return s ? { id: s.id, name: s.name, repo: s.repo, license: s.license, hubLicenseTier: s.hub_license_tier } : id ? { id } : null;
  };
  if (!query) {
    return {
      library: lib.library,
      version: lib.version,
      total: entries.length,
      categories: lib.categories,
      usage: "Pass query as a sim type id (e.g. boiling-liquid) or search words (e.g. lava, dress in wind). Optional preset picks one named preset.",
      schema: `${HUB}/catalog/sim-type.schema.json`,
      readme: `${HUB}/catalog/sim-library-README.md`,
    };
  }
  const q = query.toLowerCase();
  const exact = entries.find((e) => String(e.id).toLowerCase() === q || String(e.name).toLowerCase() === q);
  const terms = q.split(/[^a-z0-9]+/).filter(Boolean);
  const ranked = entries.map((e) => ({ e, score: simScore(e, terms) })).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const best = exact || (ranked[0] && ranked[0].e);
  if (!best) return { error: `No sim type matches "${query}"`, categories: lib.categories };
  const out = { ...best };
  out.solver_preview_info = solverInfo(best.solver_preview);
  out.solver_bake_info = solverInfo(best.solver_bake);
  if (presetName) {
    const hit = (best.presets || []).find((x) => String(x.name).toLowerCase() === presetName) || (best.presets || []).find((x) => String(x.name).toLowerCase().includes(presetName));
    if (!hit) return { error: `No preset "${args.preset}" on ${best.id}`, presets: (best.presets || []).map((x) => x.name) };
    out.selected_preset = hit;
  }
  const others = ranked.filter((x) => x.e.id !== best.id).slice(0, 5).map((x) => ({ id: x.e.id, name: x.e.name, category: x.e.category }));
  return { match: out, other_matches: others, schema: `${HUB}/catalog/sim-type.schema.json` };
}

async function getFilmLook(args, forceRefresh) {
  const lib = await loadCachedOrFetch(join(CACHE_DIR, "film-looks.json"), HUB + "/catalog/film-looks.json", forceRefresh);
  const entries = lib.entries || [];
  const query = String(args.query || args.id || args.look || args.q || "").trim();
  const readme = HUB + "/catalog/film-looks-README.md";
  if (!query) {
    return {
      library: lib.library,
      version: lib.version,
      total: entries.length,
      categories: lib.categories,
      usage: "Pass query as a film look id (e.g. v3-50d) or search words (e.g. Portra, bleach bypass, Super 8).",
      readme,
    };
  }
  const q = query.toLowerCase();
  const exact = entries.find((e) => String(e.id).toLowerCase() === q || String(e.name).toLowerCase() === q);
  const stop = new Set(["on", "the", "a", "an", "of", "in", "and"]);
  const terms = q.split(/[^a-z0-9]+/).filter((t) => t && !stop.has(t));
  const ranked = entries.map((e) => {
    const id = String(e.id || "").toLowerCase();
    const name = String(e.name || "").toLowerCase();
    const idName = (id + " " + name).replace(/[^a-z0-9]+/g, " ");
    const hay = [id, name, e.category, e.family, e.format, e.era, e.description, ...(e.best_uses || [])].join(" ").toLowerCase();
    let score = 0;
    for (const term of terms) {
      if (idName.split(" ").includes(term)) score += 8;
      else if (idName.includes(term)) score += 5;
      else if (hay.includes(term)) score += 2;
    }
    return { e, score };
  }).filter((x) => x.score > 0).sort((a, b) => b.score - a.score);
  const best = exact || (ranked[0] && ranked[0].e);
  if (!best) return { error: 'No film look matches "' + query + '"', categories: lib.categories };
  return {
    match: best,
    other_matches: ranked.filter((x) => x.e.id !== best.id).slice(0, 5).map((x) => ({ id: x.e.id, name: x.e.name, category: x.e.category })),
    palette_basis: lib.palette_basis,
    readme,
  };
}

const TOOLS = [
  {
    name: "search_skills",
    description:
      "Search the AIM Skills Hub and return the top matching install-ready skills. Use this instead of loading skills.json. Default 8 hits, max 25.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Task, shot, game, or tool query" },
        pack: {
          type: "string",
          description:
            "Optional pack id: previz, edit-post, 3d-blender, game-engines, motion-code-video, ui-liquid-glass, audio-voice, docs-business, agent-core, writing-decks, open-source-studio",
        },
        commercial_only: { type: "boolean", description: "Only MIT/Apache/BSD/ISC/zlib/CC0 commercial-safe skills" },
        limit: { type: "integer", minimum: 1, maximum: 25, description: "Hits to return (default 8, max 25)" },
      },
      required: ["query"],
    },
  },
  {
    name: "list_packs",
    description: "List AIM starter packs and Agent Brain loadout packs with live entry counts and install one-liners.",
    inputSchema: { type: "object", properties: {} },
  },
  {
    name: "get_skill",
    description: "Return full details and install commands for one exact GitHub owner/repo.",
    inputSchema: {
      type: "object",
      properties: { repo: { type: "string", description: "Exact owner/repo, e.g. EpicGames/UnrealEngine" } },
      required: ["repo"],
    },
  },
  {
    name: "find_stack",
    description:
      "Match a Task-to-Stack recipe first (Unreal worlds, Godot games, real cities, VFX, previz, audio, iOS scout), then fall back to catalog search. Returns ordered installs and license caveats.",
    inputSchema: {
      type: "object",
      properties: {
        goal: { type: "string", description: "What to build: real city in metres, Unreal foliage, browser NLE, …" },
        runtime: { type: "string", description: "Optional runtime: unreal, godot, blender, browser-webgpu, tauri-rust, ios-arkit, python-cuda, …" },
        domain: { type: "string", description: "Optional domain id: real-3d-cities, game-dev, previz-browser, …" },
        commercial_only: { type: "boolean" },
      },
      required: ["goal"],
    },
  },
  {
    name: "get_playbook",
    description: "Return a cornerstone engine playbook (markdown + field notes) by slug or repo.",
    inputSchema: {
      type: "object",
      properties: { slug_or_repo: { type: "string", description: "Playbook slug or owner/repo, e.g. opencities or william-wei-zhu/opencities" } },
      required: ["slug_or_repo"],
    },
  },
  {
    name: "list_recipes",
    description: "List Agent Brain Task-to-Stack recipes. Optional domain filter.",
    inputSchema: {
      type: "object",
      properties: { domain: { type: "string" } },
    },
  },
  {
    name: "check_compatibility",
    description: "Flag license risks (GPL/AGPL/MPL/CC/no-license), runtime mismatches, and field-note gotchas before install.",
    inputSchema: {
      type: "object",
      properties: {
        repos: { type: "array", items: { type: "string" }, description: "owner/repo list" },
        target_runtime: { type: "string" },
        commercial_only: { type: "boolean" },
      },
      required: ["repos"],
    },
  },
  {
    name: "install_pack",
    description: "Return the one-command installer for a starter pack or Agent Brain loadout (does not execute it).",
    inputSchema: {
      type: "object",
      properties: { pack: { type: "string", description: "Pack id, e.g. real-3d-cities or previz" } },
      required: ["pack"],
    },
  },
  {
    name: "get_sim_preset",
    description: "Previz Sim Studio library: look up one sim type by id or search words (e.g. lava, honey, dress in wind) and optionally a preset name. Returns its solvers, controls and presets without loading the whole library. No query lists the 14 categories.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Sim type id or search words" },
        preset: { type: "string", description: "Optional preset name on that sim type" },
      },
    },
  },
  {
    name: "get_film_look",
    description: "Previz film look library: look up one film stock or process look by id or search words (e.g. Portra, bleach bypass, Super 8). Returns its image and video prompts, palette and grade without loading the whole library. No query lists the categories.",
    inputSchema: {
      type: "object",
      properties: {
        query: { type: "string", description: "Film look id or search words" },
        id: { type: "string", description: "Optional film look id, e.g. v3-50d" },
      },
    },
  },
];

async function callTool(name, args, forceRefresh) {
  if (name === "get_film_look") return getFilmLook(args, forceRefresh);
  const { catalog, packsDoc } = await loadCatalog(forceRefresh);
  if (name === "search_skills") {
    return searchSkills(catalog, packsDoc, {
      query: args.query || args.q || "",
      pack: args.pack,
      commercialOnly: Boolean(args.commercial_only ?? args.commercialOnly),
      limit: args.limit,
    });
  }
  if (name === "list_packs") return listPacksPayload(packsDoc);
  if (name === "get_skill") {
    const skill = findSkill(catalog, args.repo);
    if (!skill) return { error: `No skill for repo ${args.repo}` };
    const full = await loadShardSkill(skill, forceRefresh);
    return fullSkill(full, packIdsFromIndex(packsDoc));
  }
  if (name === "find_stack") {
    const brain = await loadBrain(forceRefresh);
    return findStack(catalog, packsDoc, brain, args);
  }
  if (name === "get_playbook") {
    return getPlaybook(args.slug_or_repo || args.slug || args.repo, forceRefresh);
  }
  if (name === "list_recipes") {
    const brain = await loadBrain(forceRefresh);
    return listRecipes(brain, args.domain);
  }
  if (name === "check_compatibility") {
    const brain = await loadBrain(forceRefresh);
    return checkCompatibility(catalog, brain, args);
  }
  if (name === "install_pack") return installPackPayload(packsDoc, args.pack || args.id);
  if (name === "get_sim_preset") return getSimPreset(args, forceRefresh);
  throw new Error(`Unknown tool: ${name}`);
}

async function handleRpc(message, forceRefresh) {
  const { id, method, params } = message;
  if (method === "initialize") {
    const requested = params?.protocolVersion || PROTOCOL;
    return {
      jsonrpc: "2.0",
      id,
      result: {
        protocolVersion: requested || PROTOCOL,
        capabilities: { tools: {} },
        serverInfo: { name: "aim-skills-hub", version: VERSION },
        instructions:
          "AIM Skills Hub Agent Brain v2. Do not dump skills.json. Prefer find_stack for a multi-tool recipe, get_playbook for a cornerstone engine, check_compatibility before install, then search_skills. Restricted licenses use install.sh add <owner/repo>. Loadouts: unreal-realistic-worlds, game-dev-engines, 3d-modeling-rigging, real-3d-cities, previz-browser-vfx, previz-desktop-gpu, previz-ios-pocket, previz-open-models.",
      },
    };
  }
  if (method === "notifications/initialized" || method === "initialized") return null;
  if (method === "ping") return { jsonrpc: "2.0", id, result: {} };
  if (method === "tools/list") return { jsonrpc: "2.0", id, result: { tools: TOOLS } };
  if (method === "tools/call") {
    try {
      const data = await callTool(params?.name, params?.arguments || {}, forceRefresh);
      const isError = Boolean(data?.error);
      return {
        jsonrpc: "2.0",
        id,
        result: {
          content: [{ type: "text", text: JSON.stringify(data, null, 2) }],
          isError,
        },
      };
    } catch (error) {
      return {
        jsonrpc: "2.0",
        id,
        error: { code: -32000, message: error.message || String(error) },
      };
    }
  }
  if (id === undefined || id === null) return null;
  return { jsonrpc: "2.0", id, error: { code: -32601, message: `Method not found: ${method}` } };
}

function startMcp(forceRefresh) {
  let buffer = Buffer.alloc(0);
  let framing = "auto";
  const write = (message) => {
    if (!message) return;
    process.stdout.write(encodeMcp(message, framing === "line" ? "line" : "lsp"));
  };
  const consume = async () => {
    while (true) {
      if (framing !== "line") {
        const headerEnd = buffer.indexOf("\r\n\r\n");
        if (headerEnd !== -1) {
          const header = buffer.slice(0, headerEnd).toString("utf8");
          const lengthMatch = header.match(/Content-Length:\s*(\d+)/i);
          if (lengthMatch) {
            framing = "lsp";
            const length = Number(lengthMatch[1]);
            const start = headerEnd + 4;
            if (buffer.length < start + length) return;
            const body = buffer.slice(start, start + length).toString("utf8");
            buffer = buffer.slice(start + length);
            let parsed;
            try {
              parsed = JSON.parse(body);
            } catch {
              continue;
            }
            write(await handleRpc(parsed, forceRefresh));
            continue;
          }
        }
      }
      const newline = buffer.indexOf("\n");
      if (newline === -1) return;
      const line = buffer.slice(0, newline).toString("utf8").trim();
      buffer = buffer.slice(newline + 1);
      if (!line || line.startsWith("Content-Length")) continue;
      if (!line.startsWith("{")) continue;
      if (framing === "auto") framing = "line";
      let parsed;
      try {
        parsed = JSON.parse(line);
      } catch {
        continue;
      }
      write(await handleRpc(parsed, forceRefresh));
    }
  };
  process.stdin.on("data", (chunk) => {
    buffer = Buffer.concat([buffer, chunk]);
    consume().catch((error) => {
      process.stderr.write(`${error.message}\n`);
    });
  });
  process.stdin.on("end", () => consume().catch(() => process.exit(0)));
  process.stdin.resume();
}

async function runCli(flags) {
  if (flags.help || flags.cmd === "help") {
    process.stdout.write(helpText());
    return;
  }
  const { catalog, packsDoc } = await loadCatalog(flags.refresh);
  if (flags.cmd === "find-stack" || flags.cmd === "find_stack") {
    const brain = await loadBrain(flags.refresh);
    const payload = findStack(catalog, packsDoc, brain, {
      goal: flags.query,
      runtime: flags.runtime,
      domain: flags.domain,
      commercial_only: flags.commercialOnly,
    });
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd === "playbook" || flags.cmd === "get_playbook") {
    const payload = await getPlaybook(flags.repo || flags.query, flags.refresh);
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd === "recipes" || flags.cmd === "list_recipes") {
    const brain = await loadBrain(flags.refresh);
    const payload = listRecipes(brain, flags.domain || flags.query);
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd === "check" || flags.cmd === "check_compatibility") {
    const brain = await loadBrain(flags.refresh);
    const payload = checkCompatibility(catalog, brain, {
      repos: flags.rest.slice(1),
      target_runtime: flags.runtime,
      commercial_only: flags.commercialOnly,
    });
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd === "install-pack" || flags.cmd === "install_pack") {
    const payload = installPackPayload(packsDoc, flags.repo || flags.query || flags.pack);
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd === "packs" || flags.cmd === "list-packs" || flags.cmd === "list_packs") {
    const payload = listPacksPayload(packsDoc);
    process.stdout.write(flags.json ? `${JSON.stringify(payload, null, 2)}\n` : `${payload.packs.map((pack) => `${pack.id}\t${pack.entryCount} entries / ${pack.addonCount} add-ons\n  ${(pack.install && pack.install.claude) || ""}`).join("\n")}\n`);
    return;
  }
  if (flags.cmd === "get" || flags.cmd === "get_skill") {
    const skill = findSkill(catalog, flags.repo || flags.query);
    if (!skill) {
      process.stderr.write(`No skill for repo ${flags.repo || flags.query}\n`);
      process.exitCode = 2;
      return;
    }
    const full = await loadShardSkill(skill, flags.refresh);
    const payload = fullSkill(full, packIdsFromIndex(packsDoc));
    process.stdout.write(`${JSON.stringify(payload, null, 2)}\n`);
    return;
  }
  if (flags.cmd !== "search" && flags.cmd !== "search_skills") {
    process.stderr.write(helpText());
    process.exitCode = 1;
    return;
  }
  if (!flags.query) {
    process.stderr.write("search requires a query.\n");
    process.exitCode = 1;
    return;
  }
  const result = searchSkills(catalog, packsDoc, {
    query: flags.query,
    pack: flags.pack,
    commercialOnly: flags.commercialOnly,
    limit: flags.limit,
  });
  process.stdout.write(flags.json ? `${JSON.stringify(result, null, 2)}\n` : `${formatMarkdown(result)}\n`);
}

const flags = parseArgs(process.argv.slice(2));
if (flags.mcp) startMcp(flags.refresh);
else await runCli(flags);
})().catch((error) => {
  process.stderr.write(`${error.message || error}\n`);
  process.exit(1);
});
