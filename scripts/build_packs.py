#!/usr/bin/env python3
"""Build starter packs, vendored permissive skill folders, manifests, pages, and zips."""

from __future__ import annotations

import json
import os
import re
import shutil
import subprocess
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
PACKS = PUBLIC / "packs"
SRC = ROOT / "data" / "pack-src"
SKILLS = PUBLIC / "skills.json"
INSTALL = ROOT / "data" / "install.json"
HUB = "https://pakkoideas.github.io/aim-skills-hub"

PERMISSIVE = {
    "MIT",
    "Apache-2.0",
    "Apache-2.0 (Modified)",
    "BSD",
    "ISC",
    "zlib",
    "CC0-1.0",
    "0BSD",
    "BSD-0-Clause",
    "ISC",
    "Unlicense",
    "BSD-2-Clause",
    "BSD-2-Clause-Patent",
    "Zlib",
    "MIT OR Apache-2.0",
    "Apache-2.0 / MIT",
    "MIT / Apache-2.0",
    "Apache-2.0 / MIT / ISC",
    "Apache-2.0 OR MIT",
    "ImageMagick License",
    "MIT / Unlicense dual",
    "BSD/Tcl-style Permissive",
    "BSD-3-Clause",
    "Apache-2.0 WITH LLVM-exception",
    "MIT OR GPL-3.0-or-later",
    "MPL-2.0",
    "MPL-2.0 OR LGPL-2.1",
    "MIT OR public domain",
    "Public domain (Unlicense) OR MIT-0",
    "IJG License AND BSD-3-Clause",
    "FreeType License (FTL) OR GPL-2.0",
    "Public domain (SQLite blessing)",
    "curl license",
    "BSD-3-Clause OR GPL-2.0",
    "Apache-2.0 OR GPL-2.0-or-later",
    "BSD-1-Clause",
    "Zlib OR public domain",
    "MIT/Apache-2.0",
    "CC-BY-4.0",
    "CC BY 4.0",
    "BSL-1.0",
}

SKIP_DIR_NAMES = {
    ".git",
    "node_modules",
    "examples",
    "media",
    "dist",
    "build",
    "__pycache__",
    ".venv",
    "venv",
}
SKIP_SUFFIXES = {
    ".mp4", ".mov", ".wav", ".mp3", ".zip", ".glb", ".gltf", ".fbx", ".blend", ".psd", ".exr",
    ".png", ".jpg", ".jpeg", ".gif", ".webp", ".ico", ".pdf",
}
MAX_FILE = 250_000
MAX_SKILL = 1_500_000
MAX_PACK = 8_000_000

PACK_DEFS = [
    {
        "id": "previz",
        "name": "Previz",
        "summary": "Blender, worldbuilding, cinematic cameras, and CC0 asset search for AIM Previz.",
        "entries": [
            "blender-skills",
            "3d-worldbuilding-skill",
            "blender-anything",
            "el4cteo-blender-skills",
            "three-live",
            "sand3d",
            "model-viewer",
            "cinematic-skill",
            "cinematic-city-blender",
            "vork",
            "sage",
            "gem-x",
            "sozai-search-mcp",
            "dcc-asset-polyhaven",
            "peel",
            "bloodshot",
            "generative-media-skills",
            "comfyui-mcp",
            "banana-claude",
            "posewear",
            "claude-plugin",
            "freefield",
            "ainvfx-paintaplate",
            "openreality",
            "ic-light",
            "video-depth-anything",
            "mega-sam",
            "inpaint-anything",
            "neural-gaffer",
            "audio-separation-nodes-comfyui",
            "ayon-core",
        ],
        "addons": [
            "blender-mcp",
            "mcp-for-blender",
            "blender-procedural-animation-skill",
            "comfyui-llm-party",
            "nano-banana-pro-prompts-recommend-skill",
            "comfy-mcp",
            "vggt-omega",
            "spatrackerv2",
            "mvtracker",
            "comfyui-rmbg",
            "comfyui-supir",
            "lanpaint",
            "jarvisart",
            "comfyui-hunyuanvideofoley",
        ],
    },
    {
        "id": "edit-post",
        "name": "Edit & Post",
        "summary": "Resolve, Premiere, After Effects, FFmpeg skills, and programmatic edit tools.",
        "entries": [
            "davinci-resolve-mcp",
            "adobe-premiere-pro-mcp",
            "premiere-pro-mcp",
            "resolve-claude-mcp",
            "ae-mcp",
            "adobe-skills",
            "ffmpeg-skill",
            "moviepy",
            "video-use",
            "opencut",
            "hyperframes",
            "reverse-video",
            "ntsc-rs",
            "clipy",
            "filmcraft",
            "watch-skill",
            "xdarkzx-reaper-mcp",
            "audacity-mcp",
            "minutes",
            "photoshop-python-api-mcp-server",
            "inkscape-mcp",
            "creativeworkshop-for-agents",
            "mrv2",
            "freecut",
            "editly",
            "subtitleedit",
            "auto-subs",
            "fablecut",
            "weftcut",
            "ffmpeg.wasm",
            "orkas-videostudio",
            "recut",
            "clot",
            "yt-dlp",
            "claude-ffmpeg-skill",
            "nuke-mcp",
            "nukeserversocket",
            "diffueraser",
            "utility-dctls",
            "opencolorio-config-aces",
            "colour-nuke",
            "exrs",
            "openfilm",
            "makemyclip-editor",
            "cartcut",
            "hiteshk03-davinci-resolve-mcp",
            "davinci-resolve-ai-bridge-mcp",
            "adobe-mcp",
            "adobepremierepromcp",
            "velocut",
            "bmf",
            "ai-video-editor",
            "autoclip",
            "claude-video-vision",
            "ffmpeg-mcp",
            "antipaster-adobe-premiere-pro-mcp",
            "davinci-resolve-mcp-free",
            "lordhoell-davinci-resolve-mcp",
            "photoshop-mcp",
            "aravindev-inkscape-mcp",
            "sharp",
            "withoutbg-python",
            "oxipng",
            "rimage",
            "herk-edit-kit",
            "unofficial-davinci-mcp",
            "lutgen-rs",
            "emulsionpresets",
            "dctls",
            "apvlv-davinci-resolve-mcp",
        ],
        "addons": [
            "ffmpeg",
            "openmontage",
            "shotcut",
            "openshot-qt",
            "flowblade",
            "handbrake",
            "avidemux2",
            "obs-studio",
            "pyvideotrans",
            "videocaptioner",
            "openchatcut",
            "frei0r",
            "lumit",
            "propainter",
            "corridorkey2.0",
            "matanyone",
            "matanyone2",
            "videopainter",
            "videomama",
            "open-display-transform",
            "mlt",
            "orcah-studio",
            "pireel",
            "ffmpeg-webcli",
            "binkljinokef-hyperframes",
            "ffmate",
            "tscaps",
            "mcp-video-editor",
            "livecut-ai",
            "libvips",
            "pngquant",
            "inkmcp",
            "editmamei",
            "color-matcher",
            "baldavenger-dctls",
            "namicolor",
            "dwg-transforms",
            "shaderfuse",
        ],
    },
    {
        "id": "3d-blender",
        "name": "3D & Blender",
        "summary": "Modeling, lookdev, mesh tools, and Blender agent skills.",
        "entries": [
            "blender-skills",
            "blender-anything",
            "el4cteo-blender-skills",
            "bob",
            "material-maker",
            "materialx",
            "cadquery",
            "open3d",
            "pyvista",
            "manifold",
            "three.js",
            "polydown",
            "sozai-search-mcp",
            "dcc-asset-polyhaven",
            "peel",
            "unirig",
            "dust3d",
            "dcc-mcp-blender",
            "awesome-blender",
            "vfx-agent-toolkit",
            "houdini-mcp",
            "dcc-mcp-core",
            "quiltix",
            "blender-addon-photogrammetry-importer",
            "deep-image-matching",
            "positionbaseddynamics",
            "sidefxlabs",
            "mjurczyk-openvdb",
            "mcp-cinema4d",
            "cinema4d-mcp",
            "mayamcp",
            "univrm",
        ],
        "addons": [
            "blender",
            "blender-mcp",
            "meshlab",
            "nemo-for-blender",
            "openmvg",
            "blockbench",
            "goxel",
            "alicevision",
            "zeno",
            "ai-forge-mcp",
            "oculairmedia-houdini-mcp",
            "vibrante-node",
            "easy3d",
        ],
    },
    {
        "id": "game-engines",
        "name": "Game Engines",
        "summary": "Unreal, Unity, Godot, Bevy, and game-dev agent skills.",
        "entries": [
            "unreal-engine-skills-for-claude",
            "unity-mcp",
            "godot-ai",
            "godogen",
            "awesome-gamedev-agent-skills",
            "threejs-game-skills",
            "gamedev-craft",
            "bevy",
            "playwright",
            "pixelcore",
            "dsh-game-studio",
            "claude-code-game-studios",
            "coding-solo-godot-mcp",
            "unreal-mcp",
            "roblox-studio-agent-plugin",
            "salva",
            "opentimelineio-unreal-plugin",
            "stride",
        ],
        "addons": ["unreal-engine", "unity-technologies-skills", "game-dev-agentic-skills", "upbge"],
    },
    {
        "id": "motion-code-video",
        "name": "Motion & Code-to-Video",
        "summary": "Code-first motion, shaders, explainers, and video-as-code libraries.",
        "entries": [
            "animejs",
            "motion",
            "pixijs",
            "revideo",
            "moviepy",
            "fframes",
            "manim-community",
            "shaders",
            "three.quarks",
            "huashu-motion",
            "motion-skills",
            "explainer-video",
            "openmotion",
            "ffmpeg-skill",
            "lottie",
            "bloodshot",
            "gsap-skills",
            "motion-design-skill",
            "threejs-skills",
            "shader-skills",
            "wish-motion-skills",
            "video-podcast-maker",
            "oil-motion",
            "awesome-motion-design-agent-skills",
            "viral-hook-launch",
            "manim-mcp-server",
            "product-launch-motion",
            "motion-studio",
            "thorvg",
            "mcp-aftereffects",
            "open-fusion-mcp",
            "anidoodle",
            "vox-director",
            "mojs",
            "pixelfx",
            "claude-animation-skills",
            "animate",
            "rive-runtime",
            "arrow-over-black-sand",
        ],
        "addons": ["remotion", "gsap", "motion-canvas", "nemo-for-blender", "react-video-editor", "diffusionstudio-core", "twick", "raea", "anything2explainer"],
    },
    {
        "id": "ui-liquid-glass",
        "name": "UI & Liquid Glass",
        "summary": "UI skills, motion components, and Liquid Glass libraries.",
        "entries": [
            "magicui",
            "cult-ui",
            "motion-primitives",
            "liquid-dom",
            "bilalgursen-liquid-glass",
            "apple-skills",
            "ux-ui-agent-skills",
            "cosmic-ui",
            "ui-craft",
            "paper-design-shaders",
            "fancy",
            "uikit",
            "glisse",
            "superdesign-skill",
            "gsap-skills",
            "motion-design-skill",
            "boardui",
            "ui-components",
            "uiarc",
            "bencho",
            "evilcharts",
            "affectui",
            "design-extract",
            "figma-console-mcp",
            "figwright",
            "figma-context-mcp",
            "apple-design-skill",
            "stitch-skills",
            "vercel-labs-ui",
            "scroll-craft",
            "unslop-anything",
            "awesome-design-skills",
            "illustrate",
            "codesign",
            "vue-fabric-editor",
            "leafer-ui",
            "bg-remove",
        ],
        "addons": [
            "react-bits",
            "canvas-ui",
            "animate-ui",
            "libraries.dev",
            "gwevans-skills",
            "penpot-mcp",
            "design-os-studio",
            "solar-icons",
            "vercel-labs-agent-skills",
        ],
    },
    {
        "id": "audio-voice",
        "name": "Audio & Voice",
        "summary": "Music, voice, DAW MCP servers, and lip-sync tools.",
        "entries": [
            "ace-step-1-5",
            "voicebox",
            "ableton-mcp",
            "reaper-mcp",
            "rhubarb-lip-sync",
            "agent-video-toolkit",
            "huashu-motion",
            "scenario-labs-skills",
            "earshot",
            "elevenlabs-skills",
            "voicemode",
            "yovoice",
            "soundbox",
            "audio-studio-mcp",
            "music-skill",
            "claude-ai-music-skills",
            "sonilo-ai-skills",
            "superduper-dsp",
            "groovesheet-plugins",
            "twelvetake-studios-reaper-mcp",
            "xdarkzx-reaper-mcp",
            "ableton-live-mcp",
            "ableton-skills",
            "flstudio-mcp",
            "logic-pro-mcp",
            "audacity-mcp",
            "funasr",
            "minutes",
            "mcp-tts",
            "voice-studio",
            "kaikou",
            "dograh",
            "music-composition-skills",
            "mcp-musescore",
            "midi-mcp-server",
            "openwhisper",
            "spleeter",
            "python-audio-separator",
            "deepfilternet",
            "ultimatevocalremovergui",
            "sfx-skill",
            "ffmpeg-normalize",
            "monglong0214-logic-pro-mcp",
            "total-reaper-mcp",
            "ableton-live-mcp-server",
            "fl-native-bridge",
            "clearervoice-studio",
            "uvr5-ui",
            "airwin2rack",
            "waveform-playlist",
            "pyloudnorm",
            "libebur128",
            "rnnoise",
            "asteroid",
            "neuralampmodelerplugin",
            "nih-plug",
            "clap",
            "sfizz",
            "foley",
            "daw-mcp",
            "loophole",
        ],
        "addons": [
            "voicestudio",
            "mmaudio",
            "ace-music-v1-flash",
            "audacity",
            "ardour",
            "lmms",
            "mixxx",
            "hydrogen",
            "zrythm",
            "carla",
            "surge",
            "rack",
            "matchering",
            "bespokesynth",
            "dawdreamer",
            "noise-suppression-for-voice",
            "analogtapemodel",
            "dragonfly-reverb",
            "hunyuanvideo-foley",
            "tangoflux",
            "audioldm2",
            "livepilot",
            "grisey",
        ],
    },
    {
        "id": "docs-business",
        "name": "Docs & Business",
        "summary": "Writing, Obsidian, screenwriting, design docs, and presentation skills.",
        "entries": [
            "mattpocock-skills",
            "obsidian-skills",
            "screenwriting-skills",
            "adobe-skills",
            "impeccable",
            "taste-skill",
            "explainer-video",
            "claude-skill",
            "awesome-design-stack",
            "diagram-design",
            "awesome-design-md",
            "minutes",
            "vexa",
            "qiaomu-anything-to-notebooklm",
            "watch-skill",
            "stripe-ai",
            "claude-seo",
            "google-analytics-mcp",
            "mcp-gsc",
            "google-workspace-mcp",
            "notion-mcp-server",
            "mcp-atlassian",
            "quickbooks-online-mcp-server",
            "xero-mcp-server",
            "claude-legal-skill",
            "excel-mcp-server",
            "marimo",
            "ccpm",
            "paywall-expert",
        ],
        "addons": [
            "openai-skills",
            "marketing-engineering-skills",
            "ai-legal-claude",
            "anyquery",
            "keeper.sh",
            "openanalytics",
            "legal-skills",
            "wrenai",
            "visidata",
        ],
    },
    {
        "id": "agent-core",
        "name": "Agent Core",
        "summary": "Planning, verification-before-completion, review, and skill security scan.",
        "entries": [
            "superpowers",
            "mattpocock-skills",
            "skillspector",
            "skillevaluator",
            "ui-craft",
            "cook",
            "gamedev-craft",
            "impeccable",
            "playwright",
            "apm",
            "cli-anything",
            "google-skills",
            "graphify",
            "supabase-agent-skills",
            "supabase-mcp",
            "chrome-devtools-mcp",
            "playwright-mcp",
            "security-audit-skill",
            "github-mcp-server",
            "fastmcp",
            "getsentry-skills",
            "browser-use",
            "mcp-linear",
            "last30days-skill",
            "mempalace",
            "codebase-memory-mcp",
            "scientific-agent-skills",
            "oh-my-claudecode",
            "book-to-skill",
            "xerj",
            "bifrost",
            "agentic-awesome-skills",
            "awesome-mcp-servers",
            "1mcp-app-agent",
            "grok-skills",
            "agentskills",
            "awesome-remote-mcp-servers",
            "wong2-awesome-mcp-servers",
            "learn-claude-code",
            "claude-code-action",
            "osaurus",
            "claude-code-security-review",
            "unla",
            "cc-thinking-skills",
            "freefall",
            "context-engineering-intro",
            "rez",
            "flue",
        ],
        "addons": [
            "agent-skills",
            "browserbase-skills",
            "crw",
            "firecrawl-cli",
            "clerk-skills",
            "trendradar",
            "context-mode",
            "khoj",
            "wigolo",
            "andrej-karpathy-skills",
            "awesome-claude-code",
        ],
    },
    {
        "id": "writing-decks",
        "name": "Writing & Decks",
        "summary": "Humanizing, marketing copy, screenplays, slide decks, and document conversion.",
        "entries": [
            "humanizer",
            "marketingskills",
            "frontend-slides",
            "genoffice",
            "markitdown",
            "anymd",
            "docling-mcp",
            "pdfctx",
            "office-powerpoint-mcp-server",
            "office-word-mcp-server",
            "sceneflow",
            "dramatron",
            "bang-motion",
            "mcp-excalidraw",
            "paper-figure-to-figma",
            "claude-blog",
            "mcp-server-chart",
            "archify",
        ],
        "addons": [
            "guizang-ppt-skill",
            "dashi-ppt-skill",
            "mrnote",
            "boraoztunc-skills",
            "rea-toon",
            "excalidraw-mcp",
            "svgdiagram",
            "codebase-to-course",
        ],
    },
    {
        "id": "open-source-studio",
        "name": "Open-Source Studio: Adobe & Avid alternatives",
        "summary": "Desktop VFX, NLE, image, audio, and motion apps that replace Adobe, Avid, and adjacent paid suites. GPL apps are fine on client work; AGPL tools need review before a web product.",
        "entries": [
            "graphite",
            "invokeai",
            "pinta",
            "imagemagick",
            "subtitleedit",
            "auto-subs",
            "weftcut",
            "fablecut",
            "freecut",
            "editly",
            "spleeter",
            "deepfilternet",
            "dust3d",
            "tahoma2d",
            "gaffer",
            "mrv2",
            "kritapilot",
            "open-design",
            "kerno",
            "beutl",
            "djv",
            "xstudio",
            "hdrview",
            "appleseed",
            "openscreen",
            "openreel-video",
            "smartsub",
            "cutnora",
            "raven",
            "aegisub",
            "fastflix",
            "photocraft",
            "vectorcraft",
            "vtracer",
            "rawmakase",
            "compositor",
            "pixelorama",
            "minipaint",
            "photodemon",
            "svgedit",
            "godsvg",
            "autoshade",
            "qualityscaler",
            "squoosh",
            "lucentedit",
            "infinite",
            "tixl",
            "playcanvas-editor",
            "wings",
            "companion",
            "opendraft",
        ],
        "addons": [
            "shotcut",
            "openshot-qt",
            "gimp",
            "krita",
            "darktable",
            "rawtherapee",
            "audacity",
            "ardour",
            "lmms",
            "obs-studio",
            "handbrake",
            "upscayl",
            "smooth",
            "openfx-misc",
            "palmier-pro",
            "tdarr",
            "drift",
            "vidcutter",
            "editkin",
            "rescript",
            "flycut",
            "cueaxis",
            "comecut",
            "masterselects",
            "bananav",
            "transub",
            "subtitlecomposer",
            "wabcut",
            "penpot",
            "krita-ai-diffusion",
            "redlamp",
            "imageoptim",
            "pixieditor",
            "caesium-image-compressor",
            "inpaint-web",
            "svg-path-editor",
            "mazanoke",
            "converseen",
            "greycard",
            "musescore",
            "cardinal",
            "element",
            "sonic-pi",
            "easyeffects",
            "yabridge",
            "dexed",
            "opendaw",
            "giada",
            "lynx-share",
            "lsp-plugins",
            "tenacity",
            "odin2",
            "synkopa",
            "device",
            "noise-canvas",
            "tsov",
            "bforartists",
            "kitsu",
            "prism",
            "starc",
            "storyboarder",
            "score",
            "chataigne",
            "triplex",
            "casparcg-server",
            "filmulator-gui",
            "kokraf",
            "cables",
            "cine-encoder",
        ],
    },
]


def github_repo(url: str | None) -> str | None:
    if not url or "github.com/" not in url:
        return None
    return url.split("github.com/", 1)[1].strip("/").split("/tree/")[0]


def source_slug(skill: dict) -> str | None:
    url = skill.get("repoUrl") or ""
    gh = github_repo(url)
    if gh:
        return gh
    if "projects.blender.org/" in url:
        return url.split("projects.blender.org/", 1)[1].strip("/")
    return None


def clone_url(skill: dict) -> str | None:
    url = skill.get("repoUrl") or ""
    if "github.com/" in url:
        repo = github_repo(url)
        return f"https://github.com/{repo}.git" if repo else None
    if "projects.blender.org/" in url:
        return url.rstrip("/") + ".git"
    return None


def run(cmd: list[str], cwd: Path | None = None) -> subprocess.CompletedProcess:
    return subprocess.run(cmd, cwd=cwd, check=False, capture_output=True, text=True)


def clone_repo(skill: dict) -> Path | None:
    dest = SRC / skill["id"]
    url = clone_url(skill)
    if not url:
        if dest.exists() and any(dest.rglob("SKILL.md")):
            return dest
        return None
    if dest.exists() and (dest / ".git").exists():
        return dest
    if dest.exists():
        shutil.rmtree(dest)
    dest.parent.mkdir(parents=True, exist_ok=True)
    result = run(["git", "clone", "--depth", "1", "--filter=blob:none", "--sparse", url, str(dest)])
    if result.returncode != 0:
        print(f"clone failed {skill['id']}: {result.stderr.strip()[:200]}", flush=True)
        return None
    return dest


def checkout_skills(repo: Path) -> None:
    listing = run(["git", "ls-tree", "-r", "--name-only", "HEAD"], cwd=repo)
    paths = []
    for line in listing.stdout.splitlines():
        name = line.strip()
        if name == "SKILL.md" or name.endswith("/SKILL.md"):
            parent = str(Path(name).parent)
            paths.append("." if parent == "." else parent)
        upper = name.upper()
        if "/" not in name and (upper.startswith("LICENSE") or upper.startswith("LICENCE") or upper.startswith("COPYING")):
            paths.append(name)
    if not paths:
        return
    dirs = [path for path in sorted(set(paths)) if path != "." and "/" not in path or path.count("/") >= 0]
    skill_dirs = []
    for path in sorted(set(paths)):
        if path == "." or path.upper().startswith("LICENSE") or path.upper().startswith("LICENCE") or path.upper().startswith("COPYING"):
            continue
        skill_dirs.append(path)
    run(["git", "sparse-checkout", "init", "--cone"], cwd=repo)
    if skill_dirs:
        run(["git", "sparse-checkout", "set", *skill_dirs], cwd=repo)


def find_license(repo: Path) -> Path | None:
    for name in (
        "LICENSE",
        "LICENSE.md",
        "LICENSE.txt",
        "LICENCE",
        "LICENCE.txt",
        "LICENCE.md",
        "COPYING",
        "LICENSE-MIT",
    ):
        path = repo / name
        if path.is_file():
            return path
    return None


def license_ok(path: Path, recorded: str | None) -> bool:
    text = path.read_text(encoding="utf-8", errors="replace")[:4000].lower()
    blocked = ("gnu general public", "gnu affero", "gnu lesser", "mozilla public", "commons clause")
    if any(token in text for token in blocked) and recorded not in {"Apache-2.0 / MIT / ISC"}:
        # Dual-licensed files can mention GPL in a note; require an allowed grant too.
        allowed = ("mit license", "apache license", "bsd", "isc license", "zlib", "cc0", "creative commons zero")
        if not any(token in text for token in allowed):
            return False
    return True


def skill_dirs(repo: Path) -> list[Path]:
    found = []
    for path in repo.rglob("SKILL.md"):
        if not path.is_file():
            continue
        parts = path.relative_to(repo).parts[:-1]
        if any(part in SKIP_DIR_NAMES for part in parts):
            continue
        if any(part.startswith(".") and part not in {".claude", ".agents", ".codex", ".gemini", ".cursor"} for part in parts):
            continue
        found.append(path.parent)
    # Prefer nested skill folders over a repo-root SKILL.md when both exist.
    nested = [path for path in found if path != repo]
    return nested or found


def safe_name(name: str) -> str:
    cleaned = re.sub(r"[^A-Za-z0-9._-]+", "-", name).strip("-")
    return cleaned or "skill"


def copy_skill(src: Path, dest: Path, license_path: Path, skill: dict, sha: str) -> bool:
    if dest.exists():
        shutil.rmtree(dest)
    dest.mkdir(parents=True)
    total = 0
    for path in src.rglob("*"):
        if not path.is_file():
            continue
        rel = path.relative_to(src)
        if any(part in SKIP_DIR_NAMES for part in rel.parts):
            continue
        if any(part.startswith(".") and part not in {".claude", ".agents", ".codex", ".gemini"} for part in rel.parts):
            continue
        if path.suffix.lower() in SKIP_SUFFIXES:
            continue
        size = path.stat().st_size
        if size > MAX_FILE and path.name != "SKILL.md":
            continue
        if total + size > MAX_SKILL and path.name != "SKILL.md":
            continue
        total += size
        target = dest / rel
        target.parent.mkdir(parents=True, exist_ok=True)
        shutil.copy2(path, target)
    if not (dest / "SKILL.md").is_file():
        shutil.rmtree(dest)
        return False
    shutil.copy2(license_path, dest / "LICENSE")
    attribution = (
        f"# Attribution\n\n"
        f"- Source: {skill.get('repoUrl')}\n"
        f"- Commit: {sha}\n"
        f"- License: {skill.get('license')}\n"
        f"- Hub entry: {skill['id']}\n"
    )
    (dest / "ATTRIBUTION.md").write_text(attribution, encoding="utf-8")
    return True


def frontmatter_ok(skill_md: Path) -> bool:
    if not skill_md.is_file():
        return False
    text = skill_md.read_text(encoding="utf-8", errors="replace")
    if not text.startswith("---"):
        return False
    end = text.find("\n---", 3)
    if end < 0:
        return False
    block = text[3:end]
    return "description:" in block or "name:" in block


def entry_record(skill: dict, install: dict, role: str) -> dict:
    rec = install.get(skill["id"], {})
    return {
        "id": skill["id"],
        "name": skill["name"],
        "license": skill.get("license"),
        "commercialSafe": skill.get("commercialSafe"),
        "repoUrl": skill.get("repoUrl"),
        "role": role,
        "usageNote": rec.get("usageNote") or skill.get("licenseNote"),
        "install": rec.get("install"),
        "installSource": rec.get("installSource"),
        "installVerified": rec.get("installVerified", False),
        "sourceSlug": source_slug(skill),
        "replaces": skill.get("replaces"),
        "kind": skill.get("kind") or ((rec.get("install") or {}) or {}).get("type"),
    }


def page_html(pack: dict) -> str:
    rows = []
    for item in pack["entries"]:
        rows.append(
            f"<li><a href=\"{item.get('repoUrl') or '#'}\"><strong>{item['name']}</strong></a> — {item.get('license') or 'license not stated'} — {item.get('usageNote') or ''}</li>"
        )
    addon_rows = []
    for item in pack["addons"]:
        kind = ((item.get("install") or {}) or {}).get("type") if isinstance(item.get("install"), dict) else ""
        slug = item.get("sourceSlug") or ""
        if kind == "blender-addon" and slug:
            fetch = f"curl -fsSL {HUB}/install.sh | sh -s -- blender-addon {slug}"
        elif kind == "app":
            os_cmds = ((item.get("install") or {}) or {}).get("os") or {}
            stated = os_cmds.get("brew") or os_cmds.get("winget") or os_cmds.get("flatpak") or os_cmds.get("url") or ""
            fetch = stated or f"curl -fsSL {HUB}/install.sh | sh -s -- add {slug} claude"
        else:
            fetch = f"curl -fsSL {HUB}/install.sh | sh -s -- add {slug} claude"
        addon_rows.append(
            f"<li><a href=\"{item.get('repoUrl') or '#'}\"><strong>{item['name']}</strong></a> — {item.get('license') or 'license not stated'} — {item.get('usageNote') or ''} — fetch from source: <code>{fetch}</code></li>"
        )
    addons = "".join(addon_rows) or "<li>None</li>"
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
    <title>{pack['name']} pack · AIM Skills Hub</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <style>
      body {{ margin: 0; background: #101114; color: #ece7dc; font: 16px/1.5 "IBM Plex Sans", sans-serif; }}
      main {{ max-width: 860px; margin: 0 auto; padding: 32px 20px 64px; }}
      a {{ color: #d7c4a3; }}
      code, pre {{ font-family: "IBM Plex Mono", monospace; font-size: 13px; }}
      pre {{ background: #1a1c22; padding: 12px; overflow: auto; }}
      .muted {{ color: #a39b8d; }}
    </style>
  </head>
  <body>
    <main>
      <p class="muted"><a href="/"><img src="/aim-logo.svg" alt="AIM" height="28" /></a> · <a href="/packs/">Packs</a></p>
      <h1>{pack['name']}</h1>
      <p>{pack['summary']}</p>
      <p>{pack['entryCount']} commercial-safe entries. {pack['vendoredSkillCount']} vendored skill folders. {pack['addonCount']} fetch-from-source add-ons.</p>
      <pre>curl -fsSL {HUB}/install.sh | sh -s -- {pack['id']} claude</pre>
      <p><a href="/packs/{pack['id']}.zip">Download {pack['id']}.zip</a> · <a href="/packs/{pack['id']}.json">Manifest</a></p>
      <h2>Pack entries</h2>
      <ul>{''.join(rows)}</ul>
      <h2>Add-ons, fetched from the original repo</h2>
      <p class="muted">These files are never stored in the AIM hub bundle.</p>
      <ul>{addons}</ul>
    </main>
  </body>
</html>
"""


def index_html(packs: list[dict]) -> str:
    items = []
    for pack in packs:
        items.append(
            f"<li><a href='/packs/{pack['id']}.html'><strong>{pack['name']}</strong></a> — {pack['entryCount']} entries, {pack['vendoredSkillCount']} vendored skills. <code>curl -fsSL {HUB}/install.sh | sh -s -- {pack['id']} claude</code></li>"
        )
    return f"""<!doctype html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="robots" content="noindex, nofollow, noarchive, nosnippet, noimageindex" />
    <title>Starter packs · AIM Skills Hub</title>
    <link rel="icon" type="image/svg+xml" href="/favicon.svg" />
    <style>
      body {{ margin: 0; background: #101114; color: #ece7dc; font: 16px/1.5 "IBM Plex Sans", sans-serif; }}
      main {{ max-width: 860px; margin: 0 auto; padding: 32px 20px 64px; }}
      a {{ color: #d7c4a3; }}
      code {{ font-family: "IBM Plex Mono", monospace; font-size: 13px; }}
    </style>
  </head>
  <body>
    <main>
      <p><a href="/"><img src="/aim-logo.svg" alt="AIM" height="28" /></a> AIM Skills Hub</p>
      <h1>Starter packs</h1>
      <p>Each pack vendors only MIT, Apache-2.0, BSD, ISC, zlib, and CC0 skill folders. Restricted add-ons are fetched from the original repo.</p>
      <ul>{''.join(items)}</ul>
    </main>
  </body>
</html>
"""


def zip_dir(src: Path, dest: Path) -> None:
    if dest.exists():
        dest.unlink()
    with zipfile.ZipFile(dest, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        for path in src.rglob("*"):
            if path.is_file():
                zf.write(path, path.relative_to(src.parent))


def merge_wave_pack_extras(specs: list[dict]) -> None:
    for path in sorted((ROOT / "data").glob("*-packs.json")):
        extras = json.loads(path.read_text(encoding="utf-8"))
        for spec in specs:
            extra = extras.get(spec["id"]) or {}
            for eid in extra.get("entries") or []:
                if eid not in spec["entries"]:
                    spec["entries"].append(eid)
            for aid in extra.get("addons") or []:
                if aid not in spec["addons"]:
                    spec["addons"].append(aid)


def main() -> None:
    merge_wave_pack_extras(PACK_DEFS)
    payload = json.loads(SKILLS.read_text(encoding="utf-8"))
    installs = json.loads(INSTALL.read_text(encoding="utf-8")) if INSTALL.exists() else {}
    by_id = {skill["id"]: skill for skill in payload["skills"]}
    if PACKS.exists():
        shutil.rmtree(PACKS)
    PACKS.mkdir(parents=True)
    SRC.mkdir(parents=True, exist_ok=True)

    built = []
    vendored_ids: set[str] = set()
    for spec in PACK_DEFS:
        missing = [item for item in spec["entries"] + spec["addons"] if item not in by_id]
        if missing:
            raise SystemExit(f"{spec['id']} missing ids: {missing}")
        for item in spec["entries"]:
            skill = by_id[item]
            if not skill.get("commercialSafe") or skill.get("license") not in PERMISSIVE:
                raise SystemExit(f"{spec['id']} entry {item} is not a permissive commercial-safe license")
        pack_dir = PACKS / spec["id"]
        skills_dir = pack_dir / "skills"
        skills_dir.mkdir(parents=True)
        vendored = []
        pack_bytes = 0
        prepared = []
        for item in spec["entries"]:
            skill = by_id[item]
            repo = clone_repo(skill)
            if not repo:
                continue
            checkout_skills(repo)
            license_path = find_license(repo)
            if not license_path or not license_ok(license_path, skill.get("license")):
                print(f"skip vendor {item}: no acceptable LICENSE", flush=True)
                continue
            sha = run(["git", "rev-parse", "HEAD"], cwd=repo).stdout.strip()
            dirs = [path for path in skill_dirs(repo) if frontmatter_ok(path / "SKILL.md")]
            if not dirs:
                print(f"no SKILL.md {item}", flush=True)
                continue
            prepared.append((skill, license_path, sha, dirs))

        def vendor_dirs(skill, license_path, sha, dirs, limit):
            nonlocal pack_bytes
            copied = 0
            for skill_dir in dirs:
                if copied >= limit or pack_bytes >= MAX_PACK:
                    break
                name = safe_name(skill["id"] if (skill_dir / ".git").exists() else skill_dir.name)
                dest = skills_dir / f"{skill['id']}--{name}"
                if dest.exists():
                    continue
                if copy_skill(skill_dir, dest, license_path, skill, sha):
                    if not frontmatter_ok(dest / "SKILL.md"):
                        print(f"frontmatter missing {dest}", flush=True)
                    size = sum(path.stat().st_size for path in dest.rglob("*") if path.is_file())
                    pack_bytes += size
                    vendored.append(
                        {
                            "id": skill["id"],
                            "folder": dest.name,
                            "source": skill.get("repoUrl"),
                            "commit": sha,
                            "license": skill.get("license"),
                        }
                    )
                    vendored_ids.add(skill["id"])
                    copied += 1
            return copied

        for skill, license_path, sha, dirs in prepared:
            vendor_dirs(skill, license_path, sha, dirs, 1)
        for skill, license_path, sha, dirs in prepared:
            vendor_dirs(skill, license_path, sha, dirs, 10_000)
        if pack_bytes >= MAX_PACK:
            print(f"pack budget reached {spec['id']}", flush=True)
        entries = [entry_record(by_id[item], installs, "pack") for item in spec["entries"]]
        addons = [entry_record(by_id[item], installs, "addon") for item in spec["addons"]]
        manifest = {
            "id": spec["id"],
            "name": spec["name"],
            "summary": spec["summary"],
            "entryCount": len(entries),
            "addonCount": len(addons),
            "vendoredSkillCount": len(vendored),
            "install": {
                "claude": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} claude",
                "codex": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} codex",
                "gemini": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} gemini",
                "all": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} all",
            },
            "zip": f"/packs/{spec['id']}.zip",
            "page": f"/packs/{spec['id']}.html",
            "entries": entries,
            "addons": addons,
            "vendored": vendored,
            "licenseRule": "Bundles vendor only MIT, Apache-2.0, BSD, ISC, zlib, and CC0 skill folders. Add-ons are fetched from the original repo and are never stored in the zip.",
        }
        (PACKS / f"{spec['id']}.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        (PACKS / f"{spec['id']}.html").write_text(page_html(manifest), encoding="utf-8")
        (pack_dir / "PACK.json").write_text(json.dumps(manifest, indent=2) + "\n", encoding="utf-8")
        (pack_dir / "README.md").write_text(
            f"# {spec['name']}\n\n{spec['summary']}\n\nVendored skill folders are under skills/. Each folder has LICENSE and ATTRIBUTION.md.\n",
            encoding="utf-8",
        )
        zip_dir(pack_dir, PACKS / f"{spec['id']}.zip")
        shutil.rmtree(pack_dir)
        built.append(manifest)
        print(f"{spec['id']}: entries {len(entries)} vendored {len(vendored)} addons {len(addons)} bytes {pack_bytes}", flush=True)

    index = {
        "updated": payload.get("updated"),
        "packs": [
            {
                "id": pack["id"],
                "name": pack["name"],
                "summary": pack["summary"],
                "entryCount": pack["entryCount"],
                "addonCount": pack["addonCount"],
                "vendoredSkillCount": pack["vendoredSkillCount"],
                "manifest": f"/packs/{pack['id']}.json",
                "page": f"/packs/{pack['id']}.html",
                "zip": f"/packs/{pack['id']}.zip",
                "install": pack["install"],
            }
            for pack in built
        ],
        "vendoredEntryIds": sorted(vendored_ids),
    }
    (PACKS / "index.json").write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")
    (PACKS / "index.html").write_text(index_html(built), encoding="utf-8")
    print(f"packs {len(built)} vendored entries {len(vendored_ids)}")


if __name__ == "__main__":
    main()
