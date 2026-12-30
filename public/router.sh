#!/bin/sh
# AIM Skills Hub — On-Demand Skill Router installer
# curl -fsSL https://pakkoideas.github.io/aim-skills-hub/router.sh | sh
set -eu

HUB="${AIM_HUB_URL:-https://pakkoideas.github.io/aim-skills-hub}"
HUB="${HUB%/}"
CACHE="${AIM_CACHE_DIR:-${HOME}/.cache/aim-skills-hub}"
BIN="${HOME}/.local/bin"
SRC="${HUB}/aim-skills-mcp.mjs"

mkdir -p "$CACHE" "$BIN"

if command -v curl >/dev/null 2>&1; then
  curl -fsSL "$SRC" -o "$CACHE/aim-skills-mcp.mjs"
elif command -v wget >/dev/null 2>&1; then
  wget -qO "$CACHE/aim-skills-mcp.mjs" "$SRC"
else
  echo "router.sh: need curl or wget" >&2
  exit 1
fi

chmod +x "$CACHE/aim-skills-mcp.mjs"
cp "$CACHE/aim-skills-mcp.mjs" "$BIN/aim-skills-router"
chmod +x "$BIN/aim-skills-router"

if ! command -v node >/dev/null 2>&1; then
  echo "Installed the router script, but Node.js 18+ was not found on PATH." >&2
  echo "Install Node, then re-run: node $CACHE/aim-skills-mcp.mjs search \"your task\" --limit 8" >&2
fi

echo "AIM Skills Hub router installed:"
echo "  $CACHE/aim-skills-mcp.mjs"
echo "  $BIN/aim-skills-router"
echo
echo "CLI:"
echo "  node $CACHE/aim-skills-mcp.mjs search \"unreal volumetric clouds\" --limit 8 --commercial-only"
echo "  curl -fsSL $HUB/aim-skills-mcp.mjs | node - search \"your task\" --limit 8 --commercial-only"
echo
echo "MCP stdio:"
echo "  node $CACHE/aim-skills-mcp.mjs --mcp"
echo
echo "Add this 3-line MCP config:"
echo "Claude Code (.mcp.json): \"aim-skills-hub\": { \"command\": \"node\", \"args\": [\"$CACHE/aim-skills-mcp.mjs\", \"--mcp\"] }"
echo "Codex (~/.codex/config.toml): [mcp_servers.aim-skills-hub] command = \"node\" args = [\"$CACHE/aim-skills-mcp.mjs\", \"--mcp\"]"
echo "Gemini/Neon (~/.gemini/settings.json): \"aim-skills-hub\": { \"command\": \"node\", \"args\": [\"$CACHE/aim-skills-mcp.mjs\", \"--mcp\"] }"
echo
echo "Do not dump $HUB/skills.json into context. Query top 5–10 skills per task."

echo
echo "Creative Studio Playbook & Loadouts ($HUB/playbooks/creative-studio.md):"
echo "  Sizzle / Trailer:  curl -fsSL $HUB/install.sh | sh -s -- sizzle-trailer claude"
echo "  Editing / NLEs:    curl -fsSL $HUB/install.sh | sh -s -- editing-nle claude"
echo "  Filmmaking:        curl -fsSL $HUB/install.sh | sh -s -- filmmaking-preprod claude"
echo "  Music Video:       curl -fsSL $HUB/install.sh | sh -s -- music-video claude"
echo "  Color & VFX:       curl -fsSL $HUB/install.sh | sh -s -- color-vfx-post claude"
echo "  Motion & Titles:   curl -fsSL $HUB/install.sh | sh -s -- motion-titles claude"
echo "  Captions & Dub:    curl -fsSL $HUB/install.sh | sh -s -- captions-localization claude"
echo "  Delivery & QC:     curl -fsSL $HUB/install.sh | sh -s -- delivery-qc claude"
echo "  Audio Post:        curl -fsSL $HUB/install.sh | sh -s -- audio-post claude"
echo "  Music / DAWs:      curl -fsSL $HUB/install.sh | sh -s -- music-production claude"
echo "  Photo & Design:    curl -fsSL $HUB/install.sh | sh -s -- photo-design claude"

echo
echo "Speed & Architecture Playbook ($HUB/playbooks/speed-architecture.md), load before touching Previz code:"
echo "  Speed & Architecture:  curl -fsSL $HUB/install.sh | sh -s -- speed-architecture claude"
