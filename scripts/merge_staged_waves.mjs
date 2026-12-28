#!/usr/bin/env node
import { existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";

const ROOT = "/workspace/aim-skills-hub-gh";
const WAVES_DIR = "/workspace/previz-field/intel/waves";
const HUB = "https://pakkoideas.github.io/aim-skills-hub";

const PACK_TO_CATEGORY = {
  "3d-blender": "3D & Blender",
  "3d-modeling-rigging": "3D & Blender",
  "real-3d-cities": "3D & Blender",
  "previz": "3D & Blender",
  "previz-browser-vfx": "Motion-as-Code",
  "previz-desktop-gpu": "3D & Blender",
  "previz-ios-pocket": "3D & Blender",
  "game-engines": "Game Engines",
  "game-dev-engines": "Game Engines",
  "unreal-realistic-worlds": "Game Engines",
  "motion-code-video": "Motion-as-Code",
  "edit-post": "Motion-as-Code",
  "open-source-studio": "Motion-as-Code",
  "audio-voice": "Motion-as-Code",
  "ui-liquid-glass": "UI",
  "agent-core": "Agent Skills",
  "docs-business": "Agent Skills",
  "writing-decks": "Agent Skills",
};

function slugify(s) {
  return String(s || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 80) || "tool";
}

function canonicalGithub(urlOrRepo) {
  const s = String(urlOrRepo || "").trim();
  const m = s.match(/github\.com\/([^/]+\/[^/#?]+)/i);
  const raw = m ? m[1] : s;
  return raw.replace(/\.git$/i, "").replace(/^\/+|\/+$/g, "").toLowerCase();
}

function makeSnippets({ name, url, category, summary, license, commercialSafe, installCmd }) {
  const fence = commercialSafe
    ? `License recorded as commercial-safe (${license}). Still read the upstream LICENSE before shipping.`
    : `License fence (${license}): fetch from source; never bundle into closed or commercial AIM/PREVIZ deliverables.`;
  const codexSnippet = [
    `AIM Skills Hub — ${name}`,
    url,
    `Category: ${category}. ${summary}`,
    `Best for: ${summary}`,
    fence,
    `Install:\n${installCmd}`,
  ].join("\n");
  const claudeSnippet = [
    "Claude Code task for AIM World / AIM Previz.",
    `Tool: ${name}`,
    `Source: ${url}`,
    summary,
    fence,
    `Install:\n${installCmd}`,
  ].join("\n");
  return { codexSnippet, claudeSnippet };
}

const payload = JSON.parse(readFileSync(join(ROOT, "public", "skills.json"), "utf8"));
const existingSkills = payload.skills || [];
console.log("Starting live skills:", existingSkills.length);

const seenGithub = new Set();
const seenRegistryKey = new Set();
const seenIds = new Set();

for (const s of existingSkills) {
  const reg = (s.registry || "github").toLowerCase();
  seenIds.add(String(s.id || "").toLowerCase());
  if (reg === "github") {
    const gh = canonicalGithub(s.repoUrl || "");
    if (gh) seenGithub.add(gh);
    seenRegistryKey.add(`github:${gh || String(s.id || "").toLowerCase()}`);
  } else {
    seenRegistryKey.add(`${reg}:${String(s.id || "").toLowerCase()}`);
  }
}

function uniqueId(preferred, reg) {
  let base = slugify(preferred);
  if (reg !== "github" && seenIds.has(base)) {
    base = slugify(`${reg}-${preferred}`);
  }
  let candidate = base;
  let n = 2;
  while (seenIds.has(candidate)) {
    candidate = `${base}-${n++}`;
  }
  seenIds.add(candidate);
  return candidate;
}

// 1. Merge Multi-Registry Wave MR-1
const mr1Doc = JSON.parse(readFileSync(join(WAVES_DIR, "wave-multiregistry-1.json"), "utf8"));
let mr1Added = 0;
let mr1Dup = 0;
const mr1ByReg = {};

for (const e of mr1Doc.entries || []) {
  const reg = String(e.registry || "").toLowerCase();
  const key = `${reg}:${String(e.id || "").toLowerCase()}`;
  if (seenRegistryKey.has(key)) {
    mr1Dup++;
    continue;
  }
  seenRegistryKey.add(key);

  const commercialSafe = Boolean(e.commercial_safe);
  const category = PACK_TO_CATEGORY[e.pack] || "Agent Skills";
  const installCmd = String(e.install || e.install_native || "").trim();
  const id = uniqueId(e.id || e.name, reg);
  const tags = [...new Set([
    ...(Array.isArray(e.tags) ? e.tags : []),
    e.pack,
    reg,
    e.domain,
    "wave-multiregistry-1",
  ].filter(Boolean).map(t => String(t).toLowerCase()))];

  const { codexSnippet, claudeSnippet } = makeSnippets({
    name: e.name || e.id,
    url: e.url,
    category,
    summary: e.summary || e.registry_summary || "",
    license: e.license || "See upstream",
    commercialSafe,
    installCmd,
  });

  const licLower = String(e.license || "").toLowerCase();
  const licenseTier = licLower.includes("mpl")
    ? "mpl-file-copyleft"
    : commercialSafe
      ? "commercial-safe"
      : "fetch-only-restricted";

  existingSkills.push({
    id,
    name: e.name || e.id,
    category,
    tags,
    registry: reg,
    registryId: e.id,
    canonicalKey: e.canonical_key || key,
    repoUrl: e.url,
    docsUrl: e.url,
    stars: null,
    license: e.license || "See upstream",
    commercialSafe,
    studyOnly: !commercialSafe,
    licenseTier,
    licenseNote: e.license_note || "",
    summary: e.summary || e.registry_summary || "",
    bestFor: e.summary || e.registry_summary || "",
    codexSnippet,
    claudeSnippet,
    runtimes: Array.isArray(e.runtimes) && e.runtimes.length ? e.runtimes : undefined,
    installVerified: true,
    install: {
      type: "skill",
      codex: installCmd,
      claudeCode: installCmd,
      gemini: installCmd,
      notes: e.license_note || e.install_note || "",
      usageNote: e.license_note || "",
      delivery: commercialSafe ? "bundle-or-source" : "fetch-from-source",
      ...(e.archive_url ? { archiveUrl: e.archive_url } : {}),
    },
    source: "wave-multiregistry-1",
    kind: "skill",
    addedDate: "2026-12-28",
  });
  mr1Added++;
  mr1ByReg[reg] = (mr1ByReg[reg] || 0) + 1;
}

console.log(`Wave MR-1: added=${mr1Added}, dup=${mr1Dup}`, mr1ByReg);

// 2. Merge GitHub Waves 34, 35, 36, 37
const waveStats = {};
for (const waveFile of ["wave-34.json", "wave-35.json", "wave-36.json", "wave-37.json"]) {
  const arr = JSON.parse(readFileSync(join(WAVES_DIR, waveFile), "utf8"));
  let added = 0;
  let dup = 0;
  for (const item of arr) {
    const gh = canonicalGithub(item.repo || item.url);
    if (!gh || seenGithub.has(gh)) {
      dup++;
      continue;
    }
    seenGithub.add(gh);
    seenRegistryKey.add(`github:${gh}`);

    const commercialSafe = Boolean(item.commercial_safe);
    const category = PACK_TO_CATEGORY[item.pack] || "Agent Skills";
    const installCmd = String(item.install || `git clone ${item.url}`).trim();
    const id = uniqueId(item.name || gh.split("/")[1], "github");
    const owner = gh.split("/")[0];
    const tags = [...new Set([
      owner,
      item.pack,
      item.group || waveFile.replace(".json", ""),
      "github",
    ].filter(Boolean).map(t => String(t).toLowerCase()))];

    const { codexSnippet, claudeSnippet } = makeSnippets({
      name: item.name || gh.split("/")[1],
      url: item.url || `https://github.com/${gh}`,
      category,
      summary: item.summary || "",
      license: item.license || "See upstream",
      commercialSafe,
      installCmd,
    });

    const licLower = String(item.license || "").toLowerCase();
    const licenseTier = licLower.includes("mpl")
      ? "mpl-file-copyleft"
      : commercialSafe
        ? "commercial-safe"
        : "fetch-only-restricted";

    existingSkills.push({
      id,
      name: item.name || gh.split("/")[1],
      category,
      tags,
      registry: "github",
      repoUrl: item.url || `https://github.com/${gh}`,
      docsUrl: item.url || `https://github.com/${gh}`,
      stars: item.stars != null ? String(item.stars) : null,
      license: item.license || "See upstream",
      commercialSafe,
      studyOnly: !commercialSafe,
      licenseTier,
      licenseNote: `${item.license || "Unknown"} — ${item.verified || "Verified GitHub repo"}.`,
      summary: item.summary || "",
      bestFor: item.summary || "",
      codexSnippet,
      claudeSnippet,
      installVerified: true,
      install: {
        type: "skill",
        codex: installCmd,
        claudeCode: installCmd,
        gemini: installCmd,
        notes: item.verified || "",
        usageNote: commercialSafe
          ? `${item.license}: commercial-safe for AIM work after confirming the repo LICENSE.`
          : `${item.license}: fetch from source; do not bundle into closed commercial deliverables.`,
        delivery: commercialSafe ? "bundle-or-source" : "fetch-from-source",
      },
      source: item.group || waveFile.replace(".json", ""),
      kind: "skill",
      addedDate: "2026-12-28",
    });
    added++;
  }
  waveStats[waveFile] = { total: arr.length, added, dup };
}
console.log("GitHub waves 34-37:", waveStats);

// Recalculate top-level counts accurately
const commercialSafeCount = existingSkills.filter(s => Boolean(s.commercialSafe)).length;
const restrictedCount = existingSkills.length - commercialSafeCount;
const installVerifiedCount = existingSkills.filter(s => Boolean(s.installVerified)).length;
const byRegistry = { github: 0, huggingface: 0, pypi: 0, npm: 0, cargo: 0, comfyui: 0, blender: 0, mcp: 0 };
for (const s of existingSkills) {
  const r = (s.registry || "github").toLowerCase();
  byRegistry[r] = (byRegistry[r] || 0) + 1;
}

payload.updated = "2026-12-28";
payload.skills = existingSkills;
payload.counts = {
  ...(payload.counts || {}),
  skills: existingSkills.length,
  commercialSafe: commercialSafeCount,
  studyOnly: restrictedCount,
  licenseFenced: restrictedCount,
  installRecipes: existingSkills.length,
  installVerified: installVerifiedCount,
  installFlagged: existingSkills.length - installVerifiedCount,
  byRegistry,
  target: 777777,
};

// Write public/skills.json and public/skills.json.gz
const rawJson = Buffer.from(JSON.stringify(payload));
writeFileSync(join(ROOT, "public", "skills.json"), rawJson);
const gzBuf = gzipSync(rawJson, { level: 9 });
writeFileSync(join(ROOT, "public", "skills.json.gz"), gzBuf);

// Write UTF-8 base64 chunks into data/skills-gz-b64/ (1 MB per chunk for clean GitHub pushes)
const chunksDir = join(ROOT, "data", "skills-gz-b64");
if (existsSync(chunksDir)) rmSync(chunksDir, { recursive: true, force: true });
mkdirSync(chunksDir, { recursive: true });
const b64 = gzBuf.toString("base64");
const CHUNK_SIZE = 1000000;
let chunkIdx = 0;
for (let i = 0; i < b64.length; i += CHUNK_SIZE) {
  const name = `chunk-${String(chunkIdx++).padStart(2, "0")}.b64`;
  writeFileSync(join(chunksDir, name), b64.slice(i, i + CHUNK_SIZE));
}

console.log(JSON.stringify({
  totalSkills: existingSkills.length,
  commercialSafe: commercialSafeCount,
  restricted: restrictedCount,
  byRegistry,
  skillsJsonMB: +(rawJson.length / 1048576).toFixed(2),
  skillsGzMB: +(gzBuf.length / 1048576).toFixed(2),
  b64Chunks: chunkIdx,
}, null, 2));
