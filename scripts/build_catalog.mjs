#!/usr/bin/env node
/** Node catalog builder so `vite build` on the host does not need Python. */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { gunzipSync, gzipSync } from "node:zlib";
import { buildPackBundles } from "./build_pack_bundles.mjs";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");
const CATALOG = join(PUBLIC, "catalog");
const CATALOG_TARGET = 777777;
const SHARD_SIZE = 500;
const REGISTRIES = ["github", "huggingface", "pypi", "npm", "cargo", "comfyui", "blender", "mcp", "asset", "gitlab", "codeberg"];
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
const STOP = new Set(["a", "an", "the", "of", "for", "and", "or", "to", "in", "on", "with", "from", "by", "at", "as", "is", "it"]);
const SHORT_KEEP = new Set(["c", "r", "go", "ui", "3d", "ae", "c4d"]);
const PREFIX = {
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

function inferRegistry(skill) {
  const value = String(skill.registry || "").trim().toLowerCase();
  return REGISTRIES.includes(value) ? value : "github";
}

function githubRepo(skill) {
  const url = String(skill.repoUrl || "");
  const match = url.match(/github\.com\/([^/]+\/[^/#?]+)/i);
  return match ? match[1].replace(/\.git$/i, "") : "";
}

function installSpec(skill) {
  if (skill.installSpec && String(skill.installSpec).trim()) return String(skill.installSpec).trim();
  const registry = inferRegistry(skill);
  if (registry === "asset") return "asset:" + (skill.registryId || skill.id);
  if (registry !== "github" && skill.registryId) {
    const rid = String(skill.registryId).trim();
    if (/^(hf-space|hf-dataset|hf|huggingface|pypi|npm|cargo|comfyui|comfy|blender-ext|blender|godot-asset|mcp|github|gitlab|codeberg|asset):/i.test(rid)) {
      return rid;
    }
    return `${PREFIX[registry] || ""}${rid}`;
  }
  const slug = githubRepo(skill) || String(skill.registryId || skill.id || "");
  return `${PREFIX[registry] || ""}${slug}`;
}

function firstInstallLine(skill, key) {
  const recipe = skill.install || {};
  const text = String(recipe[key] || recipe.codex || "");
  for (const line of text.split("\n")) {
    const stripped = line.trim();
    if (stripped) return stripped.slice(0, 240);
  }
  return "";
}

function tokenize(value) {
  return String(value || "")
    .toLowerCase()
    .split(/[^a-z0-9+]+/)
    .filter((token) => token && !STOP.has(token) && (token.length > 1 || SHORT_KEEP.has(token)));
}

function haystack(skill) {
  return [
    skill.id,
    skill.name,
    skill.summary,
    skill.bestFor,
    skill.replaces,
    skill.category,
    skill.license,
    skill.repoUrl,
    skill.docsUrl,
    skill.registry || "github",
    skill.source,
    ...(skill.tags || []),
    ...(skill.runtimes || []),
    skill.licenseTier,
  ]
    .filter(Boolean)
    .join(" ")
    .toLowerCase();
}

function inferLicenseTier(skill) {
  const lic = String(skill.license || "").toLowerCase();
  if (lic.includes("mpl")) return "mpl-file-copyleft";
  if (skill.commercialSafe && !skill.studyOnly) return "commercial-safe";
  return "fetch-only-restricted";
}

function inferRuntimes(skill) {
  const blob = haystack(skill).replace(/\s+/g, " ");
  const out = [];
  const add = (name, hit) => {
    if (hit && !out.includes(name)) out.push(name);
  };
  add("unreal", /unreal|cesium-unreal/.test(blob));
  add("godot", /\bgodot\b/.test(blob));
  add("blender", /\bblender\b/.test(blob));
  add("ios-arkit", /arkit|lidar|\bios\b/.test(blob));
  add("audio-dsp", /steam-audio|chatterbox|ace-step|foley|spatial audio/.test(blob));
  add("python-cuda", /cuda|\bwarp\b|pytorch|grounded-sam|depth-anything|droid-slam/.test(blob));
  add("tauri-rust", /tauri|\bwgpu\b|\bvello\b|parley|\bbevy\b/.test(blob));
  add("browser-webgpu", /webgpu|wgsl|typegpu|gpucanvas|\bvgpu\b|\bspark\b|intertidal|three\.js|babylon/.test(blob));
  add("browser-wasm", /wasm|webassembly|harfbuzzjs|joltphysics\.js|\byoga\b|\byjs\b/.test(blob));
  add("cpp", /c\+\+|\bcpp\b|cmake|joltphysics|openvdb|\boidn\b|opencolorio|openmoonray|materialx/.test(blob));
  add("node", /npm |pnpm |npx |\bnode\b|typescript/.test(blob));
  if (!out.length) out.push("node");
  return out;
}

function copyAgentBrain() {
  const src = join(ROOT, "data", "agent-brain");
  mkdirSync(CATALOG, { recursive: true });
  for (const name of ["recipes.json", "playbooks.json", "field-notes.json", "shaders-luts-workflows.json"]) {
    const from = join(src, name);
    if (existsSync(from)) writeFileSync(join(CATALOG, name), readFileSync(from));
  }
}

function copyHubExtras() {
  // Extra catalog files that are not skills (e.g. the Previz Sim Studio library).
  const src = join(ROOT, "data", "hub-extras", "catalog");
  if (!existsSync(src)) return;
  mkdirSync(CATALOG, { recursive: true });
  for (const name of readdirSync(src)) {
    writeFileSync(join(CATALOG, name), readFileSync(join(src, name)));
  }
}

function compactRecord(skill, shardId, shardIndex) {
  const presetRuntimes = Array.isArray(skill.runtimes) ? skill.runtimes.filter((r) => RUNTIMES.includes(r)) : [];
  const runtimes = presetRuntimes.length ? [...new Set([...presetRuntimes, ...inferRuntimes(skill)])] : inferRuntimes(skill);
  const licenseTier = inferLicenseTier(skill);
  skill.runtimes = runtimes;
  skill.licenseTier = licenseTier;
  return {
    id: skill.id,
    name: skill.name,
    category: skill.category,
    tags: skill.tags || [],
    repoUrl: skill.repoUrl,
    docsUrl: skill.docsUrl,
    stars: skill.stars,
    license: skill.license,
    commercialSafe: Boolean(skill.commercialSafe),
    studyOnly: Boolean(skill.studyOnly),
    registry: inferRegistry(skill),
    summary: skill.summary,
    bestFor: skill.bestFor,
    replaces: skill.replaces,
    stale: Boolean(skill.stale),
    source: skill.source,
    kind: skill.kind,
    addedDate: skill.addedDate,
    installSpec: installSpec(skill),
    installCodex: inferRegistry(skill) === "asset" ? String(skill.install?.codex || "") : firstInstallLine(skill, "codex"),
    installClaude: inferRegistry(skill) === "asset" ? String(skill.install?.claudeCode || "") : firstInstallLine(skill, "claudeCode"),
    installGemini: inferRegistry(skill) === "asset" ? String(skill.install?.gemini || "") : firstInstallLine(skill, "gemini"),
    installVerified: Boolean(skill.installVerified),
    runtimes,
    licenseTier,
    shard: shardId,
    shardIndex,
  };
}

function writeJson(path, obj, { indent = null, gz = false } = {}) {
  mkdirSync(dirname(path), { recursive: true });
  const raw = Buffer.from(indent == null ? JSON.stringify(obj) : `${JSON.stringify(obj, null, indent)}\n`);
  writeFileSync(path, gz ? gzipSync(raw, { level: 9 }) : raw);
}

function packIdsFromIndex() {
  const path = join(PUBLIC, "packs", "index.json");
  if (!existsSync(path)) return [];
  const doc = JSON.parse(readFileSync(path, "utf8"));
  return (doc.packs || []).map((pack) => String(pack.id || "")).filter(Boolean);
}

function inferPack(skill, packIds) {
  const tags = (skill.tags || []).map((tag) => String(tag).toLowerCase());
  const compact = tags.map((tag) => tag.replace(/-/g, ""));
  for (const packId of packIds) {
    if (tags.includes(packId) || compact.includes(packId.replace(/-/g, ""))) return packId;
  }
  return "";
}

function ensureSkillsGzFromChunks() {
  const gzPath = join(PUBLIC, "skills.json.gz");
  if (existsSync(gzPath)) return gzPath;
  const chunkDir = join(ROOT, "data", "skills-gz-b64");
  if (!existsSync(chunkDir)) return null;
  const files = readdirSync(chunkDir).filter((f) => f.endsWith(".b64")).sort();
  if (!files.length) return null;
  const b64 = files.map((f) => readFileSync(join(chunkDir, f), "utf8")).join("");
  writeFileSync(gzPath, Buffer.from(b64, "base64"));
  return gzPath;
}

function loadPayload() {
  const jsonPath = join(PUBLIC, "skills.json");
  if (existsSync(jsonPath)) return JSON.parse(readFileSync(jsonPath, "utf8"));
  const gzPath = ensureSkillsGzFromChunks();
  if (gzPath && existsSync(gzPath)) return JSON.parse(gunzipSync(readFileSync(gzPath)).toString("utf8"));
  throw new Error("Run scripts/build_registry.py first (public/skills.json and chunks missing)");
}

export function writeCatalog(payload) {
  const skills = payload.skills || [];
  if (!skills.length) throw new Error("catalog build: no skills");
  for (const skill of skills) skill.registry = inferRegistry(skill);

  const byRegistry = Object.fromEntries(REGISTRIES.map((name) => [name, 0]));
  for (const skill of skills) byRegistry[skill.registry] = (byRegistry[skill.registry] || 0) + 1;

  const shardsMeta = [];
  const compactRows = [];
  const inverted = new Map();
  const packIds = packIdsFromIndex();
  const byPack = Object.fromEntries(packIds.map((id) => [id, []]));
  const byRegistryIndex = Object.fromEntries(REGISTRIES.map((name) => [name, []]));
  const byRuntimeIndex = Object.fromEntries(RUNTIMES.map((name) => [name, []]));
  copyAgentBrain();
  copyHubExtras();

  const shardDir = join(CATALOG, "shards");
  if (existsSync(shardDir)) {
    for (const name of readdirSync(shardDir)) {
      if (name.startsWith("shard-")) rmSync(join(shardDir, name));
    }
  }

  for (let offset = 0; offset < skills.length; offset += SHARD_SIZE) {
    const chunk = skills.slice(offset, offset + SHARD_SIZE);
    const shardNum = offset / SHARD_SIZE;
    const shardId = `shard-${String(shardNum).padStart(3, "0")}`;
    const shardPath = `/catalog/shards/${shardId}.json`;
    writeJson(
      join(CATALOG, "shards", `${shardId}.json.gz`),
      {
        id: shardId,
        offset,
        count: chunk.length,
        skills: chunk.map((skill, local) => compactRecord(skill, shardId, local)),
      },
      { gz: true },
    );
    shardsMeta.push({
      id: shardId,
      path: shardPath,
      gzip: `${shardPath}.gz`,
      offset,
      count: chunk.length,
      firstId: chunk[0].id,
      lastId: chunk[chunk.length - 1].id,
    });
    chunk.forEach((skill, localIndex) => {
      const rowIndex = offset + localIndex;
      compactRows.push(compactRecord(skill, shardId, localIndex));
      const packId = inferPack(skill, packIds);
      if (packId) byPack[packId].push(rowIndex);
      byRegistryIndex[skill.registry].push(rowIndex);
      for (const runtime of skill.runtimes || []) {
        if (byRuntimeIndex[runtime]) byRuntimeIndex[runtime].push(rowIndex);
      }
      const seen = new Set();
      for (const token of tokenize(haystack(skill))) {
        if (seen.has(token)) continue;
        seen.add(token);
        if (!inverted.has(token)) inverted.set(token, []);
        inverted.get(token).push(rowIndex);
      }
    });
  }

  const counts = { ...(payload.counts || {}) };
  counts.byRegistry = byRegistry;
  counts.target = CATALOG_TARGET;
  counts.shards = shardsMeta.length;
  counts.shardSize = SHARD_SIZE;

  writeJson(
    join(CATALOG, "search-index.json.gz"),
    {
      name: payload.name || "AIM Skills Hub",
      updated: payload.updated,
      target: CATALOG_TARGET,
      pageSize: 48,
      counts,
      skills: compactRows,
    },
    { gz: true },
  );

  const invertedTokens = {};
  for (const key of [...inverted.keys()].sort()) invertedTokens[key] = inverted.get(key);
  writeJson(join(CATALOG, "index", "inverted.json.gz"), { mode: "token", tokenCount: inverted.size, tokens: invertedTokens }, { gz: true });
  writeJson(join(CATALOG, "index", "by-pack.json"), { packs: byPack }, { indent: 2 });
  writeJson(join(CATALOG, "index", "by-registry.json"), { registries: byRegistryIndex, counts: byRegistry }, { indent: 2 });
  const runtimeCounts = Object.fromEntries(RUNTIMES.map((name) => [name, (byRuntimeIndex[name] || []).length]));
  counts.byRuntime = runtimeCounts;
  counts.skills = skills.length;
  counts.commercialSafe = skills.filter((s) => Boolean(s.commercialSafe)).length;
  counts.studyOnly = skills.length - counts.commercialSafe;
  counts.licenseFenced = counts.studyOnly;
  counts.packs = packIds.length;
  writeJson(join(CATALOG, "index", "by-runtime.json"), { runtimes: byRuntimeIndex, counts: runtimeCounts }, { indent: 2 });

  // Regenerate per-pack JSON manifests under public/packs/<pack>.json
  const packsIdxPath = join(PUBLIC, "packs", "index.json");
  if (existsSync(packsIdxPath)) {
    const packsIdx = JSON.parse(readFileSync(packsIdxPath, "utf8"));
    for (const packMeta of packsIdx.packs || []) {
      const idxs = byPack[packMeta.id] || [];
      const entries = idxs.map((i) => {
        const s = skills[i];
        return {
          id: s.id,
          name: s.name,
          registry: s.registry || "github",
          license: s.license,
          commercialSafe: Boolean(s.commercialSafe),
          repoUrl: s.repoUrl,
          role: "pack",
          usageNote: s.licenseNote || "",
          install: s.install || {},
          installVerified: Boolean(s.installVerified),
          runtimes: s.runtimes || [],
          kind: s.kind || "skill",
        };
      });
      packMeta.entryCount = entries.length;
      packMeta.vendoredSkillCount = entries.filter((e) => e.commercialSafe).length;
      writeJson(
        join(PUBLIC, "packs", `${packMeta.id}.json`),
        {
          id: packMeta.id,
          name: packMeta.name,
          summary: packMeta.summary,
          entryCount: entries.length,
          vendoredSkillCount: packMeta.vendoredSkillCount,
          install: packMeta.install,
          entries,
        },
      );
    }
    packsIdx.updated = payload.updated || "2026-12-28";
    writeJson(packsIdxPath, packsIdx, { indent: 2 });
  }

  const manifest = {
    name: payload.name || "AIM Skills Hub",
    updated: payload.updated,
    description:
      "Sharded AIM Skills Hub catalog. Load this manifest plus search-index / shards — do not dump /skills.json into the browser or an agent context.",
    target: CATALOG_TARGET,
    pageSize: 48,
    shardSize: SHARD_SIZE,
    catalogManifest: "/catalog/manifest.json",
    searchIndex: "/catalog/search-index.json",
    searchIndexGzip: "/catalog/search-index.json.gz",
    invertedIndex: "/catalog/index/inverted.json",
    invertedIndexGzip: "/catalog/index/inverted.json.gz",
    byPack: "/catalog/index/by-pack.json",
    byRegistry: "/catalog/index/by-registry.json",
    byRuntime: "/catalog/index/by-runtime.json",
    recipes: "/catalog/recipes.json",
    playbooks: "/catalog/playbooks.json",
    fieldNotes: "/catalog/field-notes.json",
    shadersLutsWorkflows: "/catalog/shaders-luts-workflows.json",
    shards: shardsMeta,
    registries: REGISTRIES,
    runtimes: RUNTIMES,
    counts,
    endpoints: {
      ...(payload.endpoints || {}),
      catalogManifest: "/catalog/manifest.json",
      searchIndex: "/catalog/search-index.json",
      shards: "/catalog/shards/",
      recipes: "/catalog/recipes.json",
      playbooks: "/catalog/playbooks.json",
      fieldNotes: "/catalog/field-notes.json",
      shadersLutsWorkflows: "/catalog/shaders-luts-workflows.json",
      byRuntime: "/catalog/index/by-runtime.json",
      simLibrary: "/catalog/sim-library.json",
      simTypeSchema: "/catalog/sim-type.schema.json",
      simLibraryReadme: "/catalog/sim-library-README.md",
      filmLooks: "/catalog/film-looks.json",
      filmLooksReadme: "/catalog/film-looks-README.md",
    },
    editingStyles: payload.editingStyles || [],
    competitorIntel: payload.competitorIntel || [],
    references: payload.references || [],
    licenseFences: (payload.licenseFences || []).slice(0, 12),
    search: {
      mode: "compact-index",
      note: "Clients filter /catalog/search-index.json in memory up to ~60k skills. Past that, intersect posting lists from /catalog/index/inverted.json then hydrate the page from shards.",
      inlineLimit: 60000,
    },
  };

  // Generate public/llms.txt from live merged catalog
  const llmsLines = [
    "# AIM Skills Hub",
    "",
    "Machine-readable skill registry for AIM World / AIM Previz agents:",
    "Grok Bot teammates, OpenAI Codex, Claude Code, and Google Gemini 4 Neon.",
    "",
    `Last updated: ${payload.updated || "2026-12-28"}`,
    `Total verified skills: ${skills.length} (${counts.commercialSafe} commercial-safe, ${counts.studyOnly} license-restricted)`,
    `Registries: ${Object.entries(byRegistry).map(([k, v]) => `${k}=${v}`).join(", ")}`,
    "Hub URL: https://pakkoideas.github.io/aim-skills-hub",
    "Registry: /skills.json",
    "Catalog manifest: /catalog/manifest.json",
    "Agent onboarding: /AGENTS.md",
    "Creative Studio Playbook: /playbooks/creative-studio.md",
    "Speed & Architecture Playbook (load before touching Previz code): /playbooks/speed-architecture.md",
    "On-demand router: /aim-skills-mcp.mjs",
    "Router installer: /router.sh",
    "",
    "Sim Studio library: /catalog/sim-library.json holds 353 sim types with presets and controls (guide: /catalog/sim-library-README.md). Custom sim types follow /catalog/sim-type.schema.json. MCP tool: get_sim_preset({ query, preset? }). Not counted as skills.",
    "",
    "Film look library: /catalog/film-looks.json holds 166 looks with prompt words, palettes and grade recipes (guide: /catalog/film-looks-README.md). MCP tool: get_film_look({ query }). Not counted as skills.",
    "",
    "Do not dump /skills.json into context. Prefer Agent Brain v2:",
    "- /catalog/recipes.json",
    "- /catalog/playbooks.json",
    "- /catalog/field-notes.json",
    "- /catalog/manifest.json",
    "Query on demand: curl -fsSL https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs | node - find-stack \"<task>\" --commercial-only",
    "Install MCP/CLI router: curl -fsSL https://pakkoideas.github.io/aim-skills-hub/router.sh | sh",
    "",
    "## Skills Index",
    "",
    ...skills.map((s) => `- [${s.registry || "github"}] ${s.name} (${s.license || "See upstream"}, ${s.commercialSafe ? "commercial-safe" : "fetch-from-source"}) — ${String(s.summary || "").replace(/\s+/g, " ").slice(0, 180)} — ${s.repoUrl || s.docsUrl || ""}`),
    "",
  ];
  writeFileSync(join(PUBLIC, "llms.txt"), llmsLines.join("\n"));

  writeJson(join(CATALOG, "manifest.json"), manifest, { indent: 2 });
  payload.catalogManifest = "/catalog/manifest.json";
  payload.shards = shardsMeta;
  payload.counts = payload.counts || {};
  payload.counts.byRegistry = byRegistry;
  payload.counts.target = CATALOG_TARGET;
  // One-step pack bundles: /packs/<pack>.zip, /packs/<pack>.html and /packs/index.html
  if (!existsSync(join(PUBLIC, "skills.json"))) writeFileSync(join(PUBLIC, "skills.json"), JSON.stringify(payload));
  const packReport = buildPackBundles();
  process.stdout.write("pack bundles: " + packReport.length + "\n");
  return manifest;
}

const payload = loadPayload();
const manifest = writeCatalog(payload);
process.stdout.write(
  `${JSON.stringify(
    {
      skills: manifest.counts.skills,
      shards: manifest.counts.shards,
      byRegistry: manifest.counts.byRegistry,
      target: manifest.target,
      catalogManifest: manifest.catalogManifest,
    },
    null,
    2,
  )}\n`,
);
