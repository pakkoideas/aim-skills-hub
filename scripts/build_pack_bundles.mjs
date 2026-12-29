#!/usr/bin/env node
// Build one-step pack bundles: public/packs/<pack>.zip, public/packs/<pack>.html and public/packs/index.html.
// Each zip holds hub-authored SKILL.md cards (one folder per pack entry) plus PACK.json and README.md.
// No third-party source files are bundled; restricted entries are cards that point at the upstream repo (fetch-from-source).
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deflateRawSync } from "node:zlib";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..");
const PUBLIC = join(ROOT, "public");
const PACKS = join(PUBLIC, "packs");
const HUB = "https://pakkoideas.github.io/aim-skills-hub";

// ---- minimal ZIP writer (deflate) ----
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
export function makeZip(files) {
  const locals = [];
  const centrals = [];
  let offset = 0;
  const dosTime = 0;
  const dosDate = ((2026 - 1980) << 9) | (1 << 5) | 1;
  for (const f of files) {
    const name = Buffer.from(f.name, "utf8");
    const data = Buffer.isBuffer(f.data) ? f.data : Buffer.from(String(f.data), "utf8");
    const comp = deflateRawSync(data, { level: 9 });
    const crc = crc32(data);
    const lh = Buffer.alloc(30);
    lh.writeUInt32LE(0x04034b50, 0);
    lh.writeUInt16LE(20, 4);
    lh.writeUInt16LE(0x0800, 6); // UTF-8 names
    lh.writeUInt16LE(8, 8);
    lh.writeUInt16LE(dosTime, 10);
    lh.writeUInt16LE(dosDate, 12);
    lh.writeUInt32LE(crc, 14);
    lh.writeUInt32LE(comp.length, 18);
    lh.writeUInt32LE(data.length, 22);
    lh.writeUInt16LE(name.length, 26);
    lh.writeUInt16LE(0, 28);
    locals.push(lh, name, comp);
    const ch = Buffer.alloc(46);
    ch.writeUInt32LE(0x02014b50, 0);
    ch.writeUInt16LE(20, 4);
    ch.writeUInt16LE(20, 6);
    ch.writeUInt16LE(0x0800, 8);
    ch.writeUInt16LE(8, 10);
    ch.writeUInt16LE(dosTime, 12);
    ch.writeUInt16LE(dosDate, 14);
    ch.writeUInt32LE(crc, 16);
    ch.writeUInt32LE(comp.length, 20);
    ch.writeUInt32LE(data.length, 24);
    ch.writeUInt16LE(name.length, 28);
    ch.writeUInt32LE(offset, 42);
    centrals.push(ch, name);
    offset += lh.length + name.length + comp.length;
  }
  const cd = Buffer.concat(centrals);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(cd.length, 12);
  end.writeUInt32LE(offset, 16);
  return Buffer.concat([...locals, cd, end]);
}

// ---- content ----
const esc = (s) => String(s ?? "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const oneLine = (s) => String(s ?? "").replace(/\s+/g, " ").trim();
function folderName(id, used) {
  let base = String(id || "skill").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[.-]+/, "").replace(/-+$/, "") || "skill";
  let name = base;
  let n = 2;
  while (used.has(name)) name = `${base}-${n++}`;
  used.add(name);
  return name;
}
function yamlStr(s) {
  return JSON.stringify(oneLine(s));
}
function installSpec(skill, entry) {
  const reg = entry.registry || skill?.registry || "github";
  const url = entry.repoUrl || skill?.repoUrl || "";
  const m = String(url).match(/github\.com\/([^/]+\/[^/#?]+)/i);
  const gh = m ? m[1].replace(/\.git$/i, "") : "";
  if (skill?.canonicalKey) return skill.canonicalKey;
  if (reg === "github" && gh) return gh;
  if (reg === "huggingface") return "hf:" + (skill?.registryId || entry.id);
  return gh || entry.id;
}
function cardFor(pack, entry, skill) {
  const safe = Boolean(entry.commercialSafe);
  const spec = installSpec(skill, entry);
  const summary = oneLine(skill?.summary || entry.usageNote || entry.name);
  const hubAdd = `curl -fsSL ${HUB}/install.sh | sh -s -- add ${spec} claude`;
  const upstream = oneLine(entry.install?.claudeCode || entry.install?.codex || skill?.install?.claudeCode || "");
  const desc = `${oneLine(entry.name)} (${entry.license || "license not stated"}, ${safe ? "commercial-safe" : "fetch-from-source"}). ${summary}`.slice(0, 900);
  const lines = [
    "---",
    `name: ${folderSafeFront(entry)}`,
    `description: ${yamlStr(desc)}`,
    `license: ${yamlStr(entry.license || "not stated")}`,
    "---",
    "",
    `# ${oneLine(entry.name)}`,
    "",
    summary,
    "",
    `- Source: ${entry.repoUrl || "not stated"}`,
    `- Registry: ${entry.registry || "github"}`,
    `- License: ${entry.license || "not stated"} (${safe ? "commercial-safe" : "restricted: fetch from source, do not bundle into closed or commercial deliverables"})`,
    `- Pack: ${pack.name} (${pack.id})`,
    "",
    "## Install",
    "",
    "One step from the AIM Skills Hub:",
    "",
    "```bash",
    hubAdd,
    "```",
  ];
  if (upstream && upstream !== hubAdd) {
    lines.push("", "Upstream recipe recorded on the hub:", "", "```bash", upstream, "```");
  }
  if (entry.usageNote) lines.push("", "## License note", "", oneLine(entry.usageNote));
  lines.push("", "This card was written by the AIM Skills Hub. It does not contain the upstream project's files; install those from the source above.", "");
  return lines.join("\n");
}
function folderSafeFront(entry) {
  return String(entry.id || "skill").toLowerCase().replace(/[^a-z0-9._-]+/g, "-").replace(/^[.-]+/, "") || "skill";
}

const PAGE_STYLE = `
      body { margin: 0; background: #101114; color: #ece7dc; font: 16px/1.5 "IBM Plex Sans", sans-serif; }
      main { max-width: 860px; margin: 0 auto; padding: 32px 20px 64px; }
      a { color: #d7c4a3; }
      code, pre { font-family: "IBM Plex Mono", monospace; font-size: 13px; }
      pre { background: #1a1c22; padding: 12px; overflow: auto; }
      .muted { color: #a39b8d; }
      li { margin: 6px 0; }`;
const ROBOTS = `<meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
    <meta name="googlebot" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />`;

function packPage(pack, entries) {
  const safeCount = entries.filter((e) => e.commercialSafe).length;
  const rows = entries.map((e) => `<li><a href="${esc(e.repoUrl || "#")}"><strong>${esc(e.name)}</strong></a> — ${esc(e.license || "license not stated")} — ${e.commercialSafe ? "commercial-safe" : "fetch-from-source"}</li>`).join("");
  const cmd = `curl -fsSL ${HUB}/install.sh | sh -s -- ${pack.id} claude`;
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${ROBOTS}
    <title>${esc(pack.name)} pack · AIM Skills Hub</title>
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <style>${PAGE_STYLE}
    </style>
  </head>
  <body>
    <main>
      <p class="muted"><a href="../"><img src="../aim-logo.svg" alt="AIM" height="28" /></a> · <a href="./">Packs</a></p>
      <h1>${esc(pack.name)}</h1>
      <p>${esc(pack.summary || "")}</p>
      <p>${entries.length} entries · ${safeCount} commercial-safe · ${entries.length - safeCount} fetch-from-source</p>
      <p>Install the whole pack in one step (use codex, claude, gemini or all as the last word):</p>
      <pre>${esc(cmd)}</pre>
      <p><a href="${esc(pack.id)}.zip">Download ${esc(pack.id)}.zip</a> · <a href="${esc(pack.id)}.json">Manifest</a></p>
      <p class="muted">The zip holds one hub-written SKILL.md card per entry, with its source, license and install command. Restricted entries are fetched from their original repo and are never bundled.</p>
      <h2>Pack entries</h2>
      <ul>${rows || "<li>None</li>"}</ul>
    </main>
  </body>
</html>
`;
}
function indexPage(packs) {
  const items = packs.map((p) => `<li><a href="${esc(p.id)}.html"><strong>${esc(p.name)}</strong></a> — ${p.entryCount} entries, ${p.vendoredSkillCount} commercial-safe. <code>curl -fsSL ${HUB}/install.sh | sh -s -- ${esc(p.id)} claude</code> · <a href="${esc(p.id)}.zip">zip</a> · <a href="${esc(p.id)}.json">manifest</a></li>`).join("");
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    ${ROBOTS}
    <title>Starter packs · AIM Skills Hub</title>
    <link rel="icon" type="image/svg+xml" href="../favicon.svg" />
    <style>${PAGE_STYLE}
    </style>
  </head>
  <body>
    <main>
      <p><a href="../"><img src="../aim-logo.svg" alt="AIM" height="28" /></a> AIM Skills Hub</p>
      <h1>Starter packs</h1>
      <p>Each pack installs in one step with the command shown. Pack zips hold hub-written SKILL.md cards; restricted entries are fetched from the original repo.</p>
      <ul>${items}</ul>
    </main>
  </body>
</html>
`;
}

export function buildPackBundles() {
  const idxPath = join(PACKS, "index.json");
  if (!existsSync(idxPath)) throw new Error("packs/index.json missing");
  const idx = JSON.parse(readFileSync(idxPath, "utf8"));
  const skillsPath = join(PUBLIC, "skills.json");
  const byId = new Map();
  if (existsSync(skillsPath)) {
    for (const s of JSON.parse(readFileSync(skillsPath, "utf8")).skills || []) byId.set(s.id, s);
  }
  const report = [];
  for (const pack of idx.packs || []) {
    const manifest = JSON.parse(readFileSync(join(PACKS, `${pack.id}.json`), "utf8"));
    const entries = manifest.entries || [];
    const used = new Set();
    const files = [];
    let safe = 0;
    for (const e of entries) {
      const skill = byId.get(e.id);
      const folder = folderName(e.id, used);
      if (e.commercialSafe) safe++;
      files.push({ name: `${pack.id}/skills/${folder}/SKILL.md`, data: cardFor(pack, e, skill) });
      files.push({
        name: `${pack.id}/skills/${folder}/ATTRIBUTION.md`,
        data: `# Attribution\n\n- Source: ${e.repoUrl || "not stated"}\n- License: ${e.license || "not stated"}\n- Hub entry: ${e.id}\n- Card written by the AIM Skills Hub; upstream files are not bundled.\n`,
      });
    }
    const packDoc = { id: pack.id, name: pack.name, summary: pack.summary, entryCount: entries.length, commercialSafe: safe, fetchFromSource: entries.length - safe, install: pack.install, manifest: `${HUB}/packs/${pack.id}.json` };
    files.push({ name: `${pack.id}/PACK.json`, data: JSON.stringify(packDoc, null, 2) + "\n" });
    files.push({
      name: `${pack.id}/README.md`,
      data: `# ${pack.name}\n\n${pack.summary || ""}\n\n${entries.length} entries (${safe} commercial-safe, ${entries.length - safe} fetch-from-source).\n\nInstall in one step:\n\n\`\`\`bash\ncurl -fsSL ${HUB}/install.sh | sh -s -- ${pack.id} claude\n\`\`\`\n\nEach folder under skills/ is a hub-written SKILL.md card with the entry's source, license and install command. Upstream project files are not bundled; restricted entries are fetched from their original repo.\n`,
    });
    if (!entries.length) {
      // Keep the bundle installable even when a pack has no entries yet.
      files.push({
        name: `${pack.id}/skills/${pack.id}-pack/SKILL.md`,
        data: `---\nname: ${pack.id}-pack\ndescription: ${yamlStr(pack.name + " pack. " + (pack.summary || ""))}\n---\n\n# ${pack.name}\n\n${pack.summary || ""}\n\nThis pack has no entries yet. Manifest: ${HUB}/packs/${pack.id}.json\n`,
      });
    }
    const zip = makeZip(files);
    writeFileSync(join(PACKS, `${pack.id}.zip`), zip);
    writeFileSync(join(PACKS, `${pack.id}.html`), packPage(pack, entries));
    pack.page = `/packs/${pack.id}.html`;
    pack.zip = `/packs/${pack.id}.zip`;
    pack.manifest = `/packs/${pack.id}.json`;
    report.push({ pack: pack.id, entries: entries.length, zipBytes: zip.length });
  }
  writeFileSync(join(PACKS, "index.html"), indexPage(idx.packs || []));
  writeFileSync(idxPath, JSON.stringify(idx, null, 2) + "\n");
  return report;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  console.log(JSON.stringify(buildPackBundles(), null, 1));
}
