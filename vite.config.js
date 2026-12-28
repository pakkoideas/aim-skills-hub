import { defineConfig } from "vite";
import { execSync } from "node:child_process";
import { gunzipSync } from "node:zlib";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";

function expandGzFile(src, dest) {
  if (!existsSync(src)) return;
  mkdirSync(dirname(dest), { recursive: true });
  writeFileSync(dest, gunzipSync(readFileSync(src)));
}

function expandCatalogArtifacts() {
  return {
    name: "expand-catalog-artifacts",
    buildStart() {
      execSync("node scripts/build_catalog.mjs", { stdio: "inherit" });
    },
    closeBundle() {
      expandGzFile(join("public", "skills.json.gz"), join("dist", "skills.json"));
      expandGzFile(join("public", "catalog", "search-index.json.gz"), join("dist", "catalog", "search-index.json"));
      expandGzFile(join("public", "catalog", "index", "inverted.json.gz"), join("dist", "catalog", "index", "inverted.json"));
      const shardDir = join("public", "catalog", "shards");
      if (existsSync(shardDir)) {
        mkdirSync(join("dist", "catalog", "shards"), { recursive: true });
        for (const name of readdirSync(shardDir)) {
          if (!name.endsWith(".json.gz")) continue;
          expandGzFile(join(shardDir, name), join("dist", "catalog", "shards", name.slice(0, -3)));
          const copiedGz = join("dist", "catalog", "shards", name);
          if (existsSync(copiedGz)) rmSync(copiedGz);
        }
      }
      const skillsGz = join("dist", "skills.json.gz");
      if (existsSync(skillsGz)) rmSync(skillsGz);
    },
  };
}

export default defineConfig({
  base: "./",
  publicDir: "public",
  plugins: [expandCatalogArtifacts()],
  build: {
    outDir: "dist",
    emptyOutDir: true,
  },
});
