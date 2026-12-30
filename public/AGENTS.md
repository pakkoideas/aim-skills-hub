# AIM Skills Hub: how to pick up skills

You're working for AIM World / AIM Previz **and every other AIM domain**: Unreal realistic worlds, Godot/Unity/C++/Rust games, 3D modeling/rigging/cloth/animal animation, procedural VFX and color science, audio/foley/music, real 3D cities, Previz (Web / Desktop GPU / iOS Pocket), and general coding. **Do not dump `/skills.json` into context.** The hub is 15,000+ skills and growing toward **777,777**. Prefer Agent Brain MCP v2.

## On-Demand Skill Router (use this first)

Zero-dependency Node.js 18+ CLI and stdio MCP server. No npm install.

One-line setup:
```
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/router.sh | sh
```

That installs `~/.cache/aim-skills-hub/aim-skills-mcp.mjs` and `~/.local/bin/aim-skills-router`, then prints the 3-line MCP config for Claude Code, Codex, and Gemini/Neon.

CLI (pipe, no install):
```
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs | node - find-stack "real city in metres" --commercial-only
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs | node - playbook opencities
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs | node - search "unreal volumetric clouds" --limit 8 --commercial-only
```

MCP stdio:
```
node ~/.cache/aim-skills-hub/aim-skills-mcp.mjs --mcp
```

Agent Brain v2 tools: `find_stack({ goal, runtime?, domain?, commercial_only? })`, `get_playbook({ slug_or_repo })`, `list_recipes({ domain? })`, `check_compatibility({ repos, target_runtime?, commercial_only? })`, `install_pack({ pack })`, plus `search_skills`, `list_packs`, `get_skill`. Recipes: `/catalog/recipes.json`. Playbooks: `/catalog/playbooks.json` and `/playbooks/<slug>.md`. Field notes: `/catalog/field-notes.json`. Cache lives at `~/.cache/aim-skills-hub/` and refreshes hourly (or `--refresh`).

3-line MCP config:
```
Claude Code (.mcp.json): "aim-skills-hub": { "command": "node", "args": ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"] }
Codex (~/.codex/config.toml): [mcp_servers.aim-skills-hub] command = "node" args = ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"]
Gemini/Neon (~/.gemini/settings.json): "aim-skills-hub": { "command": "node", "args": ["~/.cache/aim-skills-hub/aim-skills-mcp.mjs", "--mcp"] }
```

Restricted licenses: use `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- add <owner/repo> claude` (or `codex` / `gemini`). Registry prefixes stay 1-command install-ready: `add hf:<org/repo>`, `add pypi:<pkg>`, `add npm:<pkg>`, `add cargo:<crate>`, `add comfyui:<owner/repo>`, `add blender:<owner/repo>`, `add mcp:<owner/repo>`. The hub never vendors those files.

## Where the skills are
- Router / MCP: https://pakkoideas.github.io/aim-skills-hub/aim-skills-mcp.mjs
- Router installer: https://pakkoideas.github.io/aim-skills-hub/router.sh
- Catalog manifest (start here): https://pakkoideas.github.io/aim-skills-hub/catalog/manifest.json
- Compact search index: https://pakkoideas.github.io/aim-skills-hub/catalog/search-index.json
- Task-to-stack recipes: https://pakkoideas.github.io/aim-skills-hub/catalog/recipes.json
- Cornerstone playbooks: https://pakkoideas.github.io/aim-skills-hub/catalog/playbooks.json
- Field notes: https://pakkoideas.github.io/aim-skills-hub/catalog/field-notes.json
- Shaders / LUTs / workflows: https://pakkoideas.github.io/aim-skills-hub/catalog/shaders-luts-workflows.json
- Runtime index: https://pakkoideas.github.io/aim-skills-hub/catalog/index/by-runtime.json
- Sim Studio library: https://pakkoideas.github.io/aim-skills-hub/catalog/sim-library.json holds 353 sim types with presets and controls (guide: https://pakkoideas.github.io/aim-skills-hub/catalog/sim-library-README.md). Custom sim types follow https://pakkoideas.github.io/aim-skills-hub/catalog/sim-type.schema.json. Router tool: get_sim_preset({ query, preset? }). These files are not counted as skills.
- Film look library: https://pakkoideas.github.io/aim-skills-hub/catalog/film-looks.json holds 166 looks with prompt words, palettes and grade recipes (guide: https://pakkoideas.github.io/aim-skills-hub/catalog/film-looks-README.md). Router tool: get_film_look({ query }). These files are not counted as skills.
- Shards: https://pakkoideas.github.io/aim-skills-hub/catalog/shards/shard-000.json
- Full list (JSON, do not load wholesale): https://pakkoideas.github.io/aim-skills-hub/skills.json
- Short text index: https://pakkoideas.github.io/aim-skills-hub/llms.txt
- Starter packs: https://pakkoideas.github.io/aim-skills-hub/packs/index.json
- One-command installer: https://pakkoideas.github.io/aim-skills-hub/install.sh
- Windows installer: https://pakkoideas.github.io/aim-skills-hub/install.ps1
- Website for people: https://pakkoideas.github.io/aim-skills-hub

The hub is blocked from search engines. Don't post the link anywhere public.

## How to use it
1. At the start of a task, run the Skill Router (`search_skills` or the CLI). Fetch `/catalog/manifest.json` for counts and shard paths. Fetch `/skills.json` only if you need the raw compatibility registry for a bulk job — never paste it into the prompt. The catalog changes daily; look at the `updated` field. New entries carry an `addedDate`. `registry` is the install source (`github`, `huggingface`, `pypi`, `npm`, `cargo`, `comfyui`, `blender`, `mcp`); `source` remains watchlist provenance.
2. Start with the right starter pack and install it in one step:
   - Previz: `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- previz claude`
   - Writing and decks: `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- writing-decks claude`
   - Loadouts (Agent Brain): `unreal-realistic-worlds`, `game-dev-engines`, `3d-modeling-rigging`, `real-3d-cities`, `previz-browser-vfx`, `previz-desktop-gpu`, `previz-ios-pocket`, `previz-open-models` — same installer, hub-authored SKILL.md cards, no extra vendored third-party trees.
   - Use `codex`, `claude`, or `gemini` as the last argument.
   - `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- previz all` installs the pack and offers the pack add-ons. Add `--yes` to skip prompts.
   - Pack pages and zips live under `/packs/`. `list_packs` returns live counts and the same one-liners.
3. For anything the pack does not cover, use that entry's `install` recipe from the router hit (or `/skills.json`). Each recipe has `type`, `codex`, `claudeCode`, `gemini`, and `notes`. `installSource` cites the README the command came from. If `installVerified` is false, the README did not state a command: clone the repo and read the README.
4. Pick tools by matching `category`, `tags` and `bestFor` against the task. Read each tool's `summary`, `license`, and `usageNote`.
5. Licenses:
   - For client work or anything that ships, use only entries where `commercialSafe` is `true` (`--commercial-only` / `commercial_only: true`).
   - Pack bundles vendor SKILL.md folders only from MIT, Apache-2.0, BSD, ISC, zlib, and CC0 repos, each with LICENSE and ATTRIBUTION.md.
   - Every other entry is still installable. Fetch it from the original repo with `install.sh add <owner/repo> <codex|claude|gemini>` (or `hf:`, `pypi:`, `npm:`, `cargo:` prefixes). The hub never hosts those files.
   - Blender extensions from GitHub Releases: `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- blender-addon <owner/repo>`. That downloads the latest release zip from GitHub (never hosted by the hub), prints the license, and runs Blender's documented `blender --command extension install-file -r user_default -e <zip>` when Blender 4.2+ is on PATH. Otherwise it prints the README drag-and-drop steps. Use `--dry-run` to preview.
   - Read `usageNote` before you use a restricted tool. Examples: "No license: author retains all rights; install for personal/internal evaluation", "GPL-3.0: copyleft if you distribute modified code", "Non-commercial: not for client work".
   - Anything listed under `licenseFences` stays off commercial client deliverables unless the recorded license allows that use.
6. Each entry still has `codexSnippet`, `claudeSnippet`, and `neonSnippet`. Use the one that matches you, then follow the `install` recipe and the repo README.
7. Before installing anything, open the source repo and check that its LICENSE file still matches what the hub says. If it doesn't, stop and flag it.
8. For edits, use the `editingStyles` entries as director references. They cover hook and drop timing, camera and cut grammar, and a director prompt.
9. `competitorIntel` lists what Higgsfield and others are shipping. It's background only, not tools to install.

## Rules
- Don't make up repos, star counts, licenses or install commands that aren't in the hub or the repo.
- Don't load the entire `/skills.json` into an agent context window. Use `/aim-skills-mcp.mjs`, `/router.sh`, or `/catalog/manifest.json`.
- Copying skills locally is fine (Codex `~/.codex/skills/` and `~/.agents/skills/`, Claude Code `.claude/skills/` or `~/.claude/skills/`, Gemini `~/.gemini/skills/` or `~/.agents/skills/`), but go back to the hub for the current version.
- The installer prints every path it will write, backs up an existing folder before replacing it, supports `--dry-run`, and never writes credentials.
- If you find a good tool that isn't in the hub, note its GitHub URL and license and send it to Pakko so the morning scout can check it.

Prompt version: Dec 28, 2026

## Creative Studio Playbook & Post-Production Loadouts

For post-production, NLE editing, sizzle reels, trailers, filmmaking, music videos, color/VFX, motion titles, captions/dubbing, delivery QC, audio post, music production, and photo/design automation (across Previz, Unreal/Godot game trailers, iFIT fitness content, VFX, and audio), read:
- **Creative Studio Playbook:** `/playbooks/creative-studio.md` (https://pakkoideas.github.io/aim-skills-hub/playbooks/creative-studio.md)

One-command creative packs (swap `claude` for `codex` or `gemini`):
- `editing-nle`, `sizzle-trailer`, `filmmaking-preprod`, `music-video`, `color-vfx-post`, `motion-titles`, `captions-localization`, `delivery-qc`, `audio-post`, `music-production`, `photo-design`
```
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- <pack> claude
```

## Speed & Architecture Playbook (load before touching Previz code)

Before changing AIM Previz code for any version (web, desktop, iOS, MCP, API), read:
- **Speed & Architecture Playbook:** `/playbooks/speed-architecture.md` (https://pakkoideas.github.io/aim-skills-hub/playbooks/speed-architecture.md)

It covers local-first data and sync, WebCodecs scrubbing, workers and WebGPU, virtualized storyboard grids, optimistic UI and prefetch, streaming previews, one shared core across platforms, and performance guardrails, with a run order and performance budget goals.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- speed-architecture claude
```
