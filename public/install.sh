#!/bin/sh
# AIM Skills Hub installer.
# Usage:
#   curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- previz claude
#   sh install.sh previz claude --dry-run
#   sh install.sh previz all --yes
#   sh install.sh add owner/repo claude
#   sh install.sh add hf:org/repo claude
#   sh install.sh add pypi:pkg claude
#   sh install.sh add npm:pkg claude
#   sh install.sh add cargo:crate claude
#   sh install.sh blender-addon owner/repo [--dry-run]
# Desktop apps (type app): prints/runs the stated brew, winget, or flatpak
# command for this OS, or opens the official download URL. Never invents one.
# Never writes credentials. Never overwrites without a backup.

set -eu

HUB="${AIM_HUB_URL:-https://pakkoideas.github.io/aim-skills-hub}"
DRY=0
YES=0
PACK=""
TARGET=""
MODE="pack"
ADD_REPO=""
ADD_REGISTRY="github"
ADD_SPEC=""

usage() {
  echo "Usage: install.sh <pack> <codex|claude|gemini> [--dry-run]"
  echo "       install.sh <pack> all [--dry-run] [--yes]"
  echo "       install.sh add <owner/repo> <codex|claude|gemini> [--dry-run]"
  echo "       install.sh add hf:<org/repo> | pypi:<pkg> | npm:<pkg> | cargo:<crate> <codex|claude|gemini>"
  echo "       install.sh add comfyui:<owner/repo> | blender:<owner/repo> | mcp:<owner/repo> <codex|claude|gemini>"
  echo "       install.sh blender-addon <owner/repo> [--dry-run]"
  exit 2
}

for arg in "$@"; do
  case "$arg" in
    --dry-run) DRY=1 ;;
    --yes) YES=1 ;;
    add) MODE="add" ;;
    blender-addon) MODE="blender-addon" ;;
    all|codex|claude|gemini)
      if [ "$MODE" = "add" ] && [ -n "$ADD_REPO" ]; then
        TARGET="$arg"
      elif [ -z "$TARGET" ]; then
        TARGET="$arg"
      else
        usage
      fi
      ;;
    *)
      if [ "$MODE" = "add" ] && [ -z "$ADD_REPO" ]; then
        ADD_REPO="$arg"
      elif [ "$MODE" = "blender-addon" ] && [ -z "$ADD_REPO" ]; then
        ADD_REPO="$arg"
      elif [ -z "$PACK" ]; then
        PACK="$arg"
      else
        usage
      fi
      ;;
  esac
done

if [ "$MODE" = "pack" ]; then
  [ -n "$PACK" ] && [ -n "$TARGET" ] || usage
elif [ "$MODE" = "blender-addon" ]; then
  [ -n "$ADD_REPO" ] || usage
else
  [ -n "$ADD_REPO" ] && [ -n "$TARGET" ] || usage
  case "$TARGET" in
    codex|claude|gemini) ;;
    *) usage ;;
  esac
  case "$ADD_REPO" in
    hf-space:*) ADD_REGISTRY="hf-space"; ADD_SPEC="${ADD_REPO#hf-space:}" ;;
    hf-dataset:*) ADD_REGISTRY="hf-dataset"; ADD_SPEC="${ADD_REPO#hf-dataset:}" ;;
    hf:*|huggingface:*) ADD_REGISTRY="huggingface"; ADD_SPEC="${ADD_REPO#*:}" ;;
    gitlab:*) ADD_REGISTRY="gitlab"; ADD_SPEC="${ADD_REPO#gitlab:}" ;;
    codeberg:*) ADD_REGISTRY="codeberg"; ADD_SPEC="${ADD_REPO#codeberg:}" ;;
    pypi:*) ADD_REGISTRY="pypi"; ADD_SPEC="${ADD_REPO#pypi:}" ;;
    npm:*) ADD_REGISTRY="npm"; ADD_SPEC="${ADD_REPO#npm:}" ;;
    cargo:*) ADD_REGISTRY="cargo"; ADD_SPEC="${ADD_REPO#cargo:}" ;;
    comfyui:*|comfy:*) ADD_REGISTRY="comfyui"; ADD_SPEC="${ADD_REPO#*:}" ;;
    blender-ext:*) ADD_REGISTRY="blender-ext"; ADD_SPEC="${ADD_REPO#blender-ext:}" ;;
    blender:*) ADD_REGISTRY="blender"; ADD_SPEC="${ADD_REPO#blender:}" ;;
    godot-asset:*) ADD_REGISTRY="godot-asset"; ADD_SPEC="${ADD_REPO#godot-asset:}" ;;
    mcp:*) ADD_REGISTRY="mcp"; ADD_SPEC="${ADD_REPO#mcp:}" ;;
    github:*) ADD_REGISTRY="github"; ADD_SPEC="${ADD_REPO#github:}" ;;
    *) ADD_REGISTRY="github"; ADD_SPEC="$ADD_REPO" ;;
  esac
  [ -n "$ADD_SPEC" ] || usage
fi

need() {
  command -v "$1" >/dev/null 2>&1 || {
    echo "Missing required command: $1" >&2
    exit 1
  }
}

need curl
need mktemp
if [ "$MODE" = "add" ]; then
  case "$ADD_REGISTRY" in
    pypi|npm|cargo|blender-ext|godot-asset) ;;
    *) need git ;;
  esac
elif [ "$TARGET" = "all" ]; then
  need git
fi
if [ "$MODE" = "blender-addon" ]; then
  need python3
fi

WORKDIR=$(mktemp -d)
trap 'rm -rf "$WORKDIR"' EXIT

stamp() {
  date +%Y%m%d%H%M%S
}

dest_dirs() {
  harness="$1"
  case "$harness" in
    codex)
      echo "$HOME/.codex/skills"
      echo "$HOME/.agents/skills"
      ;;
    claude)
      echo "$HOME/.claude/skills"
      ;;
    gemini)
      echo "$HOME/.gemini/skills"
      echo "$HOME/.agents/skills"
      ;;
  esac
}

backup_if_needed() {
  path="$1"
  if [ -e "$path" ]; then
    bak="${path}.bak.$(stamp)"
    echo "Backup: $path -> $bak"
    if [ "$DRY" -eq 0 ]; then
      mv "$path" "$bak"
    fi
  fi
}

copy_skill() {
  src="$1"
  name="$2"
  harness="$3"
  dest_dirs "$harness" | while IFS= read -r root; do
    dest="$root/$name"
    echo "Write skill: $dest"
    if [ "$DRY" -eq 0 ]; then
      mkdir -p "$root"
      backup_if_needed "$dest"
      mkdir -p "$dest"
      cp -R "$src"/. "$dest"/
    else
      if [ -e "$dest" ]; then
        echo "Would back up existing $dest before writing"
      fi
    fi
  done
}

install_bundle() {
  pack="$1"
  harness="$2"
  zip="$WORKDIR/$pack.zip"
  echo "Download pack bundle: $HUB/packs/$pack.zip"
  curl -fsSL "$HUB/packs/$pack.zip" -o "$zip"
  mkdir -p "$WORKDIR/unpack"
  # zip may contain a top-level pack folder
  if command -v unzip >/dev/null 2>&1; then
    unzip -qo "$zip" -d "$WORKDIR/unpack"
  else
    need python3
    python3 - "$zip" "$WORKDIR/unpack" <<'PY'
import sys, zipfile
zipfile.ZipFile(sys.argv[1]).extractall(sys.argv[2])
PY
  fi
  skills_root=$(find "$WORKDIR/unpack" -type d -name skills | head -n 1)
  if [ -z "$skills_root" ]; then
    echo "Pack bundle has no skills folder" >&2
    exit 1
  fi
  echo "Plan for pack $pack -> $harness"
  find "$skills_root" -mindepth 1 -maxdepth 1 -type d | sort | while IFS= read -r skill; do
    name=$(basename "$skill")
    if [ ! -f "$skill/SKILL.md" ]; then
      echo "Skip $name: no SKILL.md"
      continue
    fi
    copy_skill "$skill" "$name" "$harness"
  done
}

lookup_license() {
  repo="$1"
  curl -fsSL "$HUB/skills.json" -o "$WORKDIR/skills.json" || true
  if [ -f "$WORKDIR/skills.json" ] && command -v python3 >/dev/null 2>&1; then
    python3 - "$WORKDIR/skills.json" "$repo" <<'PY'
import json, sys
data = json.load(open(sys.argv[1]))
needle = sys.argv[2].lower()
for skill in data.get("skills", []):
    url = (skill.get("repoUrl") or "").lower()
    if needle in url:
        print(skill.get("license") or "Not stated")
        print(skill.get("usageNote") or skill.get("licenseNote") or "")
        print(skill.get("id") or "")
        inst = skill.get("install") or {}
        print(inst.get("type") or "")
        os_cmds = inst.get("os") or {}
        print(os_cmds.get("brew") or "")
        print(os_cmds.get("winget") or "")
        print(os_cmds.get("flatpak") or "")
        print(os_cmds.get("apt") or "")
        print(os_cmds.get("snap") or "")
        print(os_cmds.get("url") or "")
        print(skill.get("name") or "")
        raise SystemExit
print("Not stated")
print("Confirm the LICENSE in the cloned repo before use.")
print("")
print("")
print("")
print("")
print("")
print("")
print("")
print("")
print("")
PY
  else
    echo "Not stated"
    echo "Confirm the LICENSE in the cloned repo before use."
    echo ""
    echo ""
    echo ""
    echo ""
    echo ""
    echo ""
    echo ""
    echo ""
    echo ""
  fi
}

run_stated() {
  cmd="$1"
  if [ "$DRY" -eq 1 ]; then
    echo "DRY: $cmd"
  else
    echo "+ $cmd"
    sh -c "$cmd"
  fi
}

open_url() {
  url="$1"
  echo "Official download: $url"
  if [ "$DRY" -eq 1 ]; then
    echo "DRY: open $url"
    return 0
  fi
  if command -v open >/dev/null 2>&1; then
    open "$url"
  elif command -v xdg-open >/dev/null 2>&1; then
    xdg-open "$url"
  else
    echo "Open this URL in a browser: $url"
  fi
}

install_app_os() {
  name="$1"
  brew="$2"
  winget="$3"
  flatpak="$4"
  apt="$5"
  snap="$6"
  url="$7"
  echo "Desktop app: $name"
  os=$(uname -s 2>/dev/null || echo unknown)
  if [ "$os" = Darwin ] && [ -n "$brew" ]; then
    run_stated "$brew"
    return 0
  fi
  if [ "$os" = Linux ] && [ -n "$flatpak" ]; then
    run_stated "$flatpak"
    return 0
  fi
  if [ "$os" = Linux ] && [ -n "$apt" ]; then
    run_stated "$apt"
    return 0
  fi
  if [ "$os" = Linux ] && [ -n "$snap" ]; then
    run_stated "$snap"
    return 0
  fi
  if [ -n "$url" ]; then
    open_url "$url"
    return 0
  fi
  if [ -n "$brew" ]; then
    echo "Stated command (this OS may not have Homebrew): $brew"
    return 0
  fi
  if [ -n "$winget" ]; then
    echo "Stated Windows command: $winget"
    return 0
  fi
  echo "No package-manager command stated for $name. See the official README or download page."
}

clone_source() {
  repo="$1"
  dest="$2"
  host="${3:-github.com}"
  case "$repo" in
    */*) ;;
    *) echo "Repo must look like owner/repo" >&2; exit 2 ;;
  esac
  if [ -d "$dest/.git" ] || [ -d "$dest" ]; then
    backup_if_needed "$dest"
  fi
  echo "Clone from source: https://$host/$repo.git -> $dest"
  if [ "$DRY" -eq 0 ]; then
    if git clone --depth 1 "https://$host/$repo.git" "$dest"; then
      return 0
    fi
    if [ "$host" = "github.com" ]; then
      echo "GitHub clone failed, trying projects.blender.org"
      git clone --depth 1 "https://projects.blender.org/$repo.git" "$dest"
    fi
  fi
}

run_or_echo() {
  cmd="$1"
  echo "+ $cmd"
  if [ "$DRY" -eq 1 ]; then
    echo "Dry run: would run: $cmd"
    return 0
  fi
  # shellcheck disable=SC2086
  eval "$cmd"
}

install_pypi() {
  pkg="$1"
  echo "PyPI install: $pkg"
  echo "The AIM hub does not host these files."
  if command -v uv >/dev/null 2>&1; then
    run_or_echo "uv tool install $pkg" || run_or_echo "uv pip install $pkg"
    return 0
  fi
  if command -v pipx >/dev/null 2>&1; then
    run_or_echo "pipx install $pkg"
    return 0
  fi
  if command -v pip >/dev/null 2>&1; then
    run_or_echo "pip install $pkg"
    return 0
  fi
  echo "Install with: pip install $pkg   or   uv tool install $pkg"
}

install_npm() {
  pkg="$1"
  echo "npm install: $pkg"
  echo "The AIM hub does not host these files."
  if command -v npm >/dev/null 2>&1; then
    run_or_echo "npm install -g $pkg"
    echo "Or one-shot: npx $pkg"
    return 0
  fi
  echo "Install with: npm install -g $pkg   or   npx $pkg"
}

install_cargo() {
  crate="$1"
  echo "crates.io install: $crate"
  echo "The AIM hub does not host these files."
  if command -v cargo >/dev/null 2>&1; then
    run_or_echo "cargo install $crate"
    return 0
  fi
  echo "Install with: cargo install $crate"
}

install_huggingface() {
  repo="$1"
  harness="$2"
  echo "Hugging Face fetch: $repo -> $harness"
  echo "The AIM hub does not host these files."
  src="$WORKDIR/src-$(echo "$repo" | tr '/' '-')"
  if command -v huggingface-cli >/dev/null 2>&1 && [ "$DRY" -eq 0 ]; then
    echo "+ huggingface-cli download $repo --local-dir $src"
    huggingface-cli download "$repo" --local-dir "$src" || clone_source "$repo" "$src" "huggingface.co"
  else
    clone_source "$repo" "$src" "huggingface.co"
  fi
  tools="$HOME/.aim-skills/hf-$(echo "$repo" | tr '/' '-')"
  echo "Keep source checkout: $tools"
  if [ "$DRY" -eq 0 ]; then
    backup_if_needed "$tools"
    mkdir -p "$HOME/.aim-skills"
    cp -R "$src" "$tools"
  fi
}

install_hf_space() {
  hf_space_repo="$1"
  harness="$2"
  echo "Hugging Face Space fetch: $hf_space_repo -> $harness"
  echo "The AIM hub does not host these files."
  src="$WORKDIR/src-hf-space-$(echo "$hf_space_repo" | tr '/' '-')"
  clone_source "spaces/$hf_space_repo" "$src" "huggingface.co"
  tools="$HOME/.aim-skills/hf-space-$(echo "$hf_space_repo" | tr '/' '-')"
  echo "Keep source checkout: $tools"
  if [ "$DRY" -eq 0 ]; then
    backup_if_needed "$tools"
    mkdir -p "$HOME/.aim-skills"
    cp -R "$src" "$tools"
  fi
}

install_hf_dataset() {
  hf_ds_repo="$1"
  harness="$2"
  echo "Hugging Face Dataset fetch: $hf_ds_repo -> $harness"
  echo "The AIM hub does not host these files."
  src="$WORKDIR/src-hf-dataset-$(echo "$hf_ds_repo" | tr '/' '-')"
  if command -v huggingface-cli >/dev/null 2>&1 && [ "$DRY" -eq 0 ]; then
    echo "+ huggingface-cli download --repo-type dataset $hf_ds_repo --local-dir $src"
    huggingface-cli download --repo-type dataset "$hf_ds_repo" --local-dir "$src" || clone_source "datasets/$hf_ds_repo" "$src" "huggingface.co"
  else
    clone_source "datasets/$hf_ds_repo" "$src" "huggingface.co"
  fi
  tools="$HOME/.aim-skills/hf-dataset-$(echo "$hf_ds_repo" | tr '/' '-')"
  echo "Keep source checkout: $tools"
  if [ "$DRY" -eq 0 ]; then
    backup_if_needed "$tools"
    mkdir -p "$HOME/.aim-skills"
    cp -R "$src" "$tools"
  fi
}

install_git_host() {
  repo="$1"
  harness="$2"
  host="$3"
  tag="$4"
  echo "$tag fetch: $repo -> $harness"
  echo "The AIM hub does not host these files."
  src="$WORKDIR/src-$tag-$(echo "$repo" | tr '/' '-')"
  clone_source "$repo" "$src" "$host"
  tools="$HOME/.aim-skills/$tag-$(echo "$repo" | tr '/' '-')"
  echo "Keep source checkout: $tools"
  if [ "$DRY" -eq 0 ]; then
    backup_if_needed "$tools"
    mkdir -p "$HOME/.aim-skills"
    cp -R "$src" "$tools"
  fi
}

install_blender_ext() {
  slug="$1"
  echo "Blender Extension: $slug"
  echo "The AIM hub does not host these files."
  echo "Official page: https://extensions.blender.org/add-ons/$slug/"
  if command -v blender >/dev/null 2>&1; then
    run_or_echo "blender --command extension install $slug"
    return 0
  fi
  echo "Install with Blender 4.2+: blender --command extension install $slug"
}

install_godot_asset() {
  asset_id="$1"
  echo "Godot Asset Library entry: $asset_id"
  echo "The AIM hub does not host these files."
  echo "Official page: https://godotengine.org/asset-library/asset/$asset_id"
  echo "Install via the Godot Editor AssetLib tab or download from the official page."
}

install_comfyui() {
  repo="$1"
  echo "ComfyUI custom node: $repo"
  echo "The AIM hub does not host these files."
  case "$repo" in
    */*)
      dest_root="${COMFYUI_PATH:-$HOME/ComfyUI}/custom_nodes"
      name=$(echo "$repo" | tr '/' '-')
      dest="$dest_root/$name"
      echo "Clone into $dest (set COMFYUI_PATH to override)"
      clone_source "$repo" "$dest"
      ;;
    *)
      if command -v comfy >/dev/null 2>&1; then
        run_or_echo "comfy node registry-install $repo"
      else
        echo "Install with Comfy CLI: comfy node registry-install $repo"
        echo "Registry page: https://registry.comfy.org/nodes/$repo"
      fi
      ;;
  esac
}

install_mcp_repo() {
  repo="$1"
  harness="$2"
  echo "MCP server from source: $repo"
  echo "The AIM hub does not host these files."
  install_from_source "$repo" "$harness"
}

install_registry_add() {
  registry="$1"
  spec="$2"
  harness="$3"
  echo "Registry: $registry"
  echo "Spec: $spec"
  case "$registry" in
    github) install_from_source "$spec" "$harness" ;;
    huggingface) install_huggingface "$spec" "$harness" ;;
    hf-space) install_hf_space "$spec" "$harness" ;;
    hf-dataset) install_hf_dataset "$spec" "$harness" ;;
    gitlab) install_git_host "$spec" "$harness" "gitlab.com" "gitlab" ;;
    codeberg) install_git_host "$spec" "$harness" "codeberg.org" "codeberg" ;;
    pypi) install_pypi "$spec" ;;
    npm) install_npm "$spec" ;;
    cargo) install_cargo "$spec" ;;
    comfyui) install_comfyui "$spec" ;;
    blender) install_blender_addon "$spec" ;;
    blender-ext) install_blender_ext "$spec" ;;
    godot-asset) install_godot_asset "$spec" ;;
    mcp) install_mcp_repo "$spec" "$harness" ;;
    *) echo "Unknown registry: $registry" >&2; exit 2 ;;
  esac
}

install_from_source() {
  repo="$1"
  harness="$2"
  info=$(lookup_license "$repo")
  license=$(printf '%s\n' "$info" | sed -n '1p')
  note=$(printf '%s\n' "$info" | sed -n '2p')
  kind=$(printf '%s\n' "$info" | sed -n '4p')
  if [ "$kind" = "blender-addon" ]; then
    install_blender_addon "$repo"
    return 0
  fi
  if [ "$kind" = "app" ]; then
    brew=$(printf '%s\n' "$info" | sed -n '5p')
    winget=$(printf '%s\n' "$info" | sed -n '6p')
    flatpak=$(printf '%s\n' "$info" | sed -n '7p')
    apt=$(printf '%s\n' "$info" | sed -n '8p')
    snap=$(printf '%s\n' "$info" | sed -n '9p')
    url=$(printf '%s\n' "$info" | sed -n '10p')
    app_name=$(printf '%s\n' "$info" | sed -n '11p')
    echo "License: $license"
    echo "Usage: $note"
    echo "The AIM hub does not host these files."
    install_app_os "${app_name:-$repo}" "$brew" "$winget" "$flatpak" "$apt" "$snap" "$url"
    return 0
  fi
  echo "License: $license"
  echo "Usage: $note"
  echo "Fetch-from-source install for $repo -> $harness"
  echo "The AIM hub does not host these files."
  src="$WORKDIR/src-$(echo "$repo" | tr '/' '-')"
  clone_source "$repo" "$src"
  if [ "$DRY" -eq 1 ]; then
    echo "Dry run: would inspect the clone for SKILL.md folders and README steps"
    dest_dirs "$harness" | while IFS= read -r root; do
      echo "Would write discovered skills under $root"
    done
    echo "Would print README install steps and MCP config if present"
    return 0
  fi
  found=0
  # Discover SKILL.md one or two levels down, plus repo root.
  find "$src" -name SKILL.md -not -path '*/.git/*' | sort | while IFS= read -r skillmd; do
    dir=$(dirname "$skillmd")
    name=$(basename "$dir")
    if [ "$dir" = "$src" ]; then
      name=$(echo "$repo" | tr '/' '-')
    fi
    copy_skill "$dir" "$name" "$harness"
  done
  if find "$src" -name SKILL.md -not -path '*/.git/*' | grep -q .; then
    found=1
  else
    found=0
  fi
  tools="$HOME/.aim-skills/$(echo "$repo" | tr '/' '-')"
  echo "Keep source checkout: $tools"
  backup_if_needed "$tools"
  mkdir -p "$HOME/.aim-skills"
  cp -R "$src" "$tools"
  if [ -f "$tools/README.md" ]; then
    echo "README: $tools/README.md"
    echo "Follow the README install steps. Do not invent commands."
  fi
  if [ "$kind" = "mcp" ] || grep -qi 'mcp' "$tools/README.md" 2>/dev/null; then
    echo "MCP server: configure from the README. This installer does not write credentials or API keys."
    echo "Codex: ~/.codex/config.toml  Claude Code: .mcp.json or claude mcp add  Gemini: ~/.gemini/settings.json"
  fi
  if [ "$found" -eq 0 ]; then
    echo "No SKILL.md found. Source is in $tools for the README steps."
  fi
}

confirm_addon() {
  repo="$1"
  license="$2"
  note="$3"
  echo "Add-on $repo"
  echo "License: $license"
  echo "Usage: $note"
  if [ "$YES" -eq 1 ] || [ "$DRY" -eq 1 ]; then
    return 0
  fi
  if [ ! -t 0 ]; then
    echo "Skipping add-on $repo because stdin is not a terminal. Re-run with --yes to fetch it."
    return 1
  fi
  printf "Fetch %s from the original repo? [y/N] " "$repo"
  read -r answer
  case "$answer" in
    y|Y|yes|YES) return 0 ;;
    *) return 1 ;;
  esac
}

install_addons() {
  pack="$1"
  harness="$2"
  curl -fsSL "$HUB/packs/$pack.json" -o "$WORKDIR/pack.json"
  if ! command -v python3 >/dev/null 2>&1; then
    echo "python3 is required to read pack add-ons" >&2
    exit 1
  fi
  python3 - "$WORKDIR/pack.json" <<'PY' > "$WORKDIR/addons.txt"
import json, sys
pack = json.load(open(sys.argv[1]))
for item in pack.get("addons") or []:
    slug = item.get("sourceSlug") or ""
    inst = item.get("install") or {}
    kind = inst.get("type") if isinstance(inst, dict) else ""
    print("\t".join([
        slug,
        item.get("license") or "Not stated",
        (item.get("usageNote") or "").replace("\t", " "),
        item.get("name") or slug,
        kind or "",
    ]))
PY
  while IFS="$(printf '\t')" read -r slug license note name kind; do
    [ -n "$slug" ] || continue
    if confirm_addon "$slug" "$license" "$note"; then
      if [ "$kind" = "blender-addon" ]; then
        install_blender_addon "$slug"
        continue
      fi
      if [ "$kind" = "app" ]; then
        install_from_source "$slug" "$harness"
        continue
      fi
      target="$harness"
      if [ "$harness" = "all" ]; then
        for one in codex claude gemini; do
          install_from_source "$slug" "$one"
        done
      else
        install_from_source "$slug" "$target"
      fi
    fi
  done < "$WORKDIR/addons.txt"
}

find_blender() {
  if [ -n "${BLENDER:-}" ] && [ -x "$BLENDER" ]; then
    printf '%s\n' "$BLENDER"
    return 0
  fi
  if command -v blender >/dev/null 2>&1; then
    command -v blender
    return 0
  fi
  for p in \
    "/usr/bin/blender" \
    "/usr/local/bin/blender" \
    "/opt/blender/blender" \
    "/Applications/Blender.app/Contents/MacOS/Blender" \
    "$HOME/Applications/Blender.app/Contents/MacOS/Blender"; do
    if [ -x "$p" ]; then
      printf '%s\n' "$p"
      return 0
    fi
  done
  return 1
}

blender_version_line() {
  bin="$1"
  "$bin" --version 2>/dev/null | head -n 1 || true
}

blender_version_ge_42() {
  line="$1"
  python3 - "$line" <<'PY'
import re, sys
text = sys.argv[1]
match = re.search(r"(\d+)\.(\d+)", text)
if not match:
    sys.exit(1)
major, minor = int(match.group(1)), int(match.group(2))
sys.exit(0 if (major, minor) >= (4, 2) else 1)
PY
}

github_latest_zip() {
  repo="$1"
  json_file="$WORKDIR/release.json"
  if ! curl -fsSL -H "Accept: application/vnd.github+json" -H "User-Agent: AIM-Skills-Hub-installer" \
      "https://api.github.com/repos/$repo/releases/latest" -o "$json_file"; then
    echo "Could not read GitHub releases for $repo" >&2
    return 1
  fi
  python3 - "$json_file" <<'PY'
import json, sys
data = json.load(open(sys.argv[1], encoding="utf-8"))
assets = data.get("assets") or []
zips = [
    a for a in assets
    if str(a.get("name") or "").lower().endswith(".zip") and a.get("browser_download_url")
]
def score(asset):
    name = (asset.get("name") or "").lower()
    return (0 if "source" in name else 1, 1 if "nemo" in name else 0, name)
zips.sort(key=score, reverse=True)
if not zips:
    sys.exit(1)
asset = zips[0]
print(asset["browser_download_url"])
print(asset["name"])
print(data.get("tag_name") or "")
print(data.get("html_url") or "")
PY
}

install_pack_apps() {
  pack="$1"
  echo "Desktop apps for pack $pack"
  curl -fsSL "$HUB/packs/$pack.json" -o "$WORKDIR/pack.json"
  if ! command -v python3 >/dev/null 2>&1; then
    echo "python3 is required to read pack desktop-app entries" >&2
    exit 1
  fi
  python3 - "$WORKDIR/pack.json" <<'PY' > "$WORKDIR/apps.sh"
import json, shlex, sys

def q(value: str) -> str:
    return shlex.quote(value or "")

pack = json.load(open(sys.argv[1]))
for item in pack.get("entries") or []:
    inst = item.get("install") or {}
    kind = inst.get("type") if isinstance(inst, dict) else ""
    name = item.get("name") or item.get("id") or ""
    license = item.get("license") or ""
    note = item.get("usageNote") or ""
    replaces = item.get("replaces") or ""
    os_cmds = inst.get("os") or {}
    stated = (inst.get("claudeCode") or inst.get("codex") or "").replace("\n", " | ")
    if kind == "app":
        print(f"echo {q('Pack app ' + name)}")
        print(f"echo {q('License: ' + license)}")
        if note:
            print(f"echo {q('Usage: ' + note)}")
        if replaces:
            print(f"echo {q('Replaces: ' + replaces)}")
        args = [
            name,
            os_cmds.get("brew") or "",
            os_cmds.get("winget") or "",
            os_cmds.get("flatpak") or "",
            os_cmds.get("apt") or "",
            os_cmds.get("snap") or "",
            os_cmds.get("url") or "",
        ]
        print("install_app_os " + " ".join(q(arg) for arg in args))
        if not any(args[1:]) and stated:
            print(f"echo {q('Stated install: ' + stated)}")
        continue
    print(f"echo {q('Pack tool ' + name + ' (' + (kind or 'tool') + ')')}")
    print(f"echo {q('License: ' + license)}")
    if replaces:
        print(f"echo {q('Replaces: ' + replaces)}")
    if stated:
        print(f"echo {q('Stated install: ' + stated)}")
PY
  # shellcheck source=/dev/null
  . "$WORKDIR/apps.sh"
}

print_blender_manual_steps() {
  zip_url="$1"
  zip_name="$2"
  echo "Manual install (documented by the Nemo Kit README):"
  echo "  1. Download $zip_name from $zip_url"
  echo "     (or https://github.com/mysteropodes/nemo-for-blender/releases/latest)."
  echo "  2. Drag the zip onto the Blender window and click OK,"
  echo "     or Edit › Preferences › Get Extensions › Install from Disk."
  echo "  3. Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
  echo "  Needs Blender 5.2+ on Mac (Apple silicon), Windows, or Linux."
}

print_legacy_addon_command() {
  bin="$1"
  zip_path="$2"
  echo "Legacy add-on path (Blender Python API, pre-4.2):"
  echo "  $bin --background --python-expr \"import bpy; bpy.ops.preferences.addon_install(filepath=r'$zip_path'); bpy.ops.preferences.addon_enable(module='nemo_kit'); bpy.ops.wm.save_userpref()\""
}

install_blender_addon() {
  repo="$1"
  case "$repo" in
    */*) ;;
    *) echo "Repo must look like owner/repo" >&2; exit 2 ;;
  esac
  info=$(lookup_license "$repo")
  license=$(printf '%s\n' "$info" | sed -n '1p')
  note=$(printf '%s\n' "$info" | sed -n '2p')
  echo "Blender add-on install for $repo"
  echo "License: $license"
  echo "Usage: $note"
  echo "The AIM hub does not host these files. Zip comes from GitHub Releases."
  zip_info=$(github_latest_zip "$repo") || {
    echo "No .zip asset on the latest GitHub release for $repo" >&2
    exit 1
  }
  zip_url=$(printf '%s\n' "$zip_info" | sed -n '1p')
  zip_name=$(printf '%s\n' "$zip_info" | sed -n '2p')
  zip_tag=$(printf '%s\n' "$zip_info" | sed -n '3p')
  zip_page=$(printf '%s\n' "$zip_info" | sed -n '4p')
  echo "Latest release: ${zip_tag:-unknown} $zip_page"
  echo "Release zip: $zip_name"
  echo "Download URL: $zip_url"
  zip_path="$WORKDIR/$zip_name"
  blender_bin=""
  if blender_bin=$(find_blender); then
    echo "Found Blender: $blender_bin"
  else
    echo "Blender not found on PATH (set BLENDER to the blender binary to use the CLI)."
  fi
  ver_line=""
  if [ -n "$blender_bin" ]; then
    ver_line=$(blender_version_line "$blender_bin")
    if [ -n "$ver_line" ]; then
      echo "Blender version: $ver_line"
    fi
  fi
  if [ "$DRY" -eq 1 ]; then
    echo "Dry run: would download $zip_url -> $zip_path"
    if [ -n "$blender_bin" ] && blender_version_ge_42 "$ver_line"; then
      echo "Would run (Blender 4.2+ extensions CLI):"
      echo "  $blender_bin --command extension install-file -r user_default -e $zip_path"
    elif [ -n "$blender_bin" ]; then
      echo "This Blender build is older than 4.2, so --command extension is not available."
      print_legacy_addon_command "$blender_bin" "$zip_path"
      print_blender_manual_steps "$zip_url" "$zip_name"
    else
      print_blender_manual_steps "$zip_url" "$zip_name"
    fi
    echo "After install: Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
    echo "Nemo Kit README requires Blender 5.2+."
    return 0
  fi
  echo "Download $zip_url"
  curl -fsSL "$zip_url" -o "$zip_path"
  if [ -n "$blender_bin" ] && blender_version_ge_42 "$ver_line"; then
    echo "Install via Blender extensions CLI:"
    echo "  $blender_bin --command extension install-file -r user_default -e $zip_path"
    "$blender_bin" --command extension install-file -r user_default -e "$zip_path"
    echo "Then Edit › Preferences › Add-ons › Nemo Kit › Create the Motion workspace."
    echo "Nemo Kit README requires Blender 5.2+."
    return 0
  fi
  if [ -n "$blender_bin" ]; then
    echo "This Blender build is older than 4.2, so --command extension is not available."
    print_legacy_addon_command "$blender_bin" "$zip_path"
    echo "Running the documented Python API install."
    "$blender_bin" --background --python-expr "import bpy; bpy.ops.preferences.addon_install(filepath=r'$zip_path'); bpy.ops.preferences.addon_enable(module='nemo_kit'); bpy.ops.wm.save_userpref()"
  fi
  print_blender_manual_steps "$zip_url" "$zip_name"
}

echo "AIM Skills Hub installer"
echo "HOME=$HOME"
echo "Hub=$HUB"
if [ "$DRY" -eq 1 ]; then
  echo "Dry run: nothing will be written"
fi

if [ "$MODE" = "blender-addon" ]; then
  install_blender_addon "$ADD_REPO"
  echo "Done"
  exit 0
fi

if [ "$MODE" = "add" ]; then
  install_registry_add "$ADD_REGISTRY" "$ADD_SPEC" "$TARGET"
  echo "Done"
  exit 0
fi

case "$TARGET" in
  all)
    for one in codex claude gemini; do
      install_bundle "$PACK" "$one"
    done
    install_pack_apps "$PACK"
    install_addons "$PACK" all
    ;;
  codex|claude|gemini)
    install_bundle "$PACK" "$TARGET"
    install_pack_apps "$PACK"
    ;;
  *)
    usage
    ;;
esac

echo "Done"
