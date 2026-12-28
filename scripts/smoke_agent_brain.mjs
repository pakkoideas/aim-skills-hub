#!/usr/bin/env node
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";
import { existsSync } from "node:fs";

const PW_CANDIDATES = [
  "/home/ubuntu/.npm/_npx/e41f203b7505f1fb/node_modules/playwright/index.mjs",
  new URL("../node_modules/playwright/index.mjs", import.meta.url).pathname,
];
let chromium;
for (const candidate of PW_CANDIDATES) {
  if (existsSync(candidate)) {
    ({ chromium } = await import(pathToFileURL(candidate).href));
    break;
  }
}
if (!chromium) {
  try {
    ({ chromium } = await import("playwright"));
  } catch {
    const require = createRequire(import.meta.url);
    ({ chromium } = require("playwright"));
  }
}

const BASE = process.env.AIM_HUB_URL || "http://127.0.0.1:4173";
const FAIL = [];
const ok = (label, cond, extra = "") => {
  if (!cond) FAIL.push(`${label}${extra ? ` — ${extra}` : ""}`);
  else console.log(`PASS ${label}`);
};

async function mcp(cmd) {
  const { spawnSync } = await import("node:child_process");
  const result = spawnSync(
    "node",
    ["/workspace/public/aim-skills-mcp.mjs", ...cmd.split(" ").filter(Boolean), "--json"],
    {
      encoding: "utf8",
      env: { ...process.env, AIM_HUB_URL: BASE, AIM_CACHE_DIR: "/tmp/aim-mcp-smoke" },
      maxBuffer: 20 * 1024 * 1024,
    },
  );
  if (result.status !== 0) {
    FAIL.push(`mcp ${cmd} exit ${result.status}: ${result.stderr || result.stdout}`);
    return {};
  }
  try {
    return JSON.parse(result.stdout);
  } catch {
    FAIL.push(`mcp ${cmd} not json: ${result.stdout.slice(0, 400)}`);
    return {};
  }
}

async function runUi(viewport, label) {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport });
  const hits = [];
  page.on("request", (req) => {
    const u = req.url();
    if (u.includes("/skills.json")) hits.push(u);
  });
  await page.goto(BASE + "/", { waitUntil: "networkidle", timeout: 60000 });
  const robots = await page.locator('meta[name="robots"]').getAttribute("content");
  ok(`${label} noindex`, (robots || "").includes("noindex"));
  ok(`${label} AIM wordmark`, (await page.locator(".brand-lockup svg, .brand-lockup img, .brand-kicker").count()) > 0);
  const stats = await page.locator(".stat b").allTextContents();
  ok(`${label} skills 15384`, stats[0] === "15384", stats.join("|"));
  ok(`${label} commercial-safe 11328`, stats[1] === "11328", stats.join("|"));
  ok(`${label} study 4024`, stats[2] === "4024", stats.join("|"));
  ok(`${label} runtime pills`, (await page.locator('[aria-label="Runtime filter"] .tab').count()) >= 12);
  await page.fill("#search", "wave-realtime-design-20");
  await page.waitForTimeout(400);
  const waveCards = await page.locator("main#catalog article.card").count();
  ok(`${label} wave search 11`, waveCards === 11, `got ${waveCards}`);
  await page.fill("#search", "");
  await page.locator('[data-category="Agent Brain"]').click();
  await page.waitForTimeout(300);
  const recipes = await page.locator("main#catalog article.card").count();
  ok(`${label} Agent Brain recipes 16`, recipes === 16, `got ${recipes}`);
  ok(`${label} Agent Brain heading`, (await page.locator("main#catalog h2").innerText()) === "Agent Brain");
  await page.locator('[data-runtime="unreal"]').click();
  await page.waitForTimeout(200);
  const unrealRecipes = await page.locator("main#catalog article.card").count();
  ok(`${label} unreal runtime recipes > 0`, unrealRecipes > 0 && unrealRecipes < 16, `got ${unrealRecipes}`);
  ok(`${label} did not boot skills.json`, hits.length === 0, hits.join(", "));
  await browser.close();
}

async function endpoints() {
  const paths = [
    "/catalog/manifest.json",
    "/catalog/recipes.json",
    "/catalog/playbooks.json",
    "/catalog/field-notes.json",
    "/catalog/shaders-luts-workflows.json",
    "/catalog/index/by-runtime.json",
    "/playbooks/opencities.md",
    "/packs/index.json",
    "/packs/real-3d-cities.json",
    "/AGENTS.md",
    "/llms.txt",
    "/robots.txt",
    "/aim-skills-mcp.mjs",
    "/router.sh",
    "/install.sh",
    "/install.ps1",
    "/favicon.svg",
  ];
  for (const p of paths) {
    const res = await fetch(BASE + p);
    ok(`GET ${p}`, res.ok, `status ${res.status}`);
  }
  const recipes = await (await fetch(BASE + "/catalog/recipes.json")).json();
  ok("16 recipes", recipes.recipes.length === 16, String(recipes.recipes.length));
  const playbooks = await (await fetch(BASE + "/catalog/playbooks.json")).json();
  ok("31 playbooks", playbooks.playbooks.length === 31, String(playbooks.playbooks.length));
  const packs = await (await fetch(BASE + "/packs/index.json")).json();
  ok("18 packs", packs.packs.length === 18, String(packs.packs.length));
  ok("vendored 565", (packs.vendoredEntryIds || []).length === 565, String((packs.vendoredEntryIds || []).length));
  const robots = await (await fetch(BASE + "/robots.txt")).text();
  ok("robots Disallow /", robots.includes("Disallow: /"));
  const agents = await (await fetch(BASE + "/AGENTS.md")).text();
  ok("AGENTS MCP v2", agents.includes("find_stack") && agents.includes("Agent Brain v2"));
}

async function mcpSmoke() {
  const recipes = await mcp("recipes");
  ok("mcp recipes count 16", recipes.count === 16, JSON.stringify(recipes.count));
  const stack = await mcp('find-stack real city --commercial-only');
  ok("mcp find-stack recipes", Array.isArray(stack.recipes) && stack.recipes.length > 0, JSON.stringify(stack.recipes?.map((r) => r.id)));
  const pb = await mcp("playbook opencities");
  ok("mcp playbook opencities", Boolean(pb.playbook?.slug === "opencities" && pb.markdown), JSON.stringify({ slug: pb.playbook?.slug, md: (pb.markdown || "").slice(0, 40) }));
  const chk = await mcp("check mediabunny/mediabunny onlook-dev/onlook --commercial-only");
  ok("mcp check flags", Array.isArray(chk.flags) && chk.flags.length > 0, JSON.stringify(chk.flags?.slice(0, 3)));
  const pack = await mcp("install-pack real-3d-cities");
  ok("mcp install-pack real-3d-cities", pack.id === "real-3d-cities" && pack.install?.claude, JSON.stringify(pack));
}

const wait = async () => {
  for (let i = 0; i < 40; i += 1) {
    try {
      const res = await fetch(BASE + "/catalog/manifest.json");
      if (res.ok) return;
    } catch {}
    await new Promise((r) => setTimeout(r, 500));
  }
  throw new Error("preview never came up");
};

await wait();
await endpoints();
await mcpSmoke();
await runUi({ width: 1440, height: 900 }, "desktop");
await runUi({ width: 390, height: 844 }, "mobile");
if (FAIL.length) {
  console.error("FAIL\n" + FAIL.join("\n"));
  process.exit(1);
}
console.log("ALL SMOKE PASSED");
