#!/usr/bin/env python3
"""Hydrate Agent Brain v2 recipes, playbooks, and loadout packs from the live catalog."""

from __future__ import annotations

import json
import zipfile
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / "public"
PACKS = PUBLIC / "packs"
INDEX = PACKS / "index.json"
SKILLS = PUBLIC / "skills.json"
BRAIN = ROOT / "data" / "agent-brain"
PLAYBOOKS_DIR = PUBLIC / "playbooks"
HUB = "https://pakkoideas.github.io/aim-skills-hub"

import sys

sys.path.insert(0, str(ROOT / "scripts"))
import build_packs as bp  # noqa: E402


def load_skills() -> dict[str, dict]:
    payload = json.loads(SKILLS.read_text(encoding="utf-8"))
    return {s["id"]: s for s in payload["skills"]}


def first_install(skill: dict) -> str:
    recipe = skill.get("install") or {}
    for key in ("claudeCode", "codex", "gemini"):
        text = str(recipe.get(key) or "")
        for line in text.splitlines():
            if line.strip():
                return line.strip()
    return f"curl -fsSL {HUB}/install.sh | sh -s -- add {skill.get('repo') or skill['id']} claude"


def license_class(skill: dict) -> str:
    lic = (skill.get("license") or "").lower()
    if "mpl" in lic:
        return "mpl-file-copyleft"
    if skill.get("commercialSafe") and not skill.get("studyOnly"):
        return "commercial-safe"
    return "fetch-only-restricted"


def hydrate_stack(item: dict, by_id: dict[str, dict]) -> dict:
    skill = by_id.get(item["id"])
    if not skill:
        raise SystemExit(f"recipe stack missing skill {item['id']}")
    repo = ""
    url = skill.get("repoUrl") or ""
    if "github.com/" in url:
        repo = url.split("github.com/", 1)[1].rstrip("/")
    return {
        "id": skill["id"],
        "name": skill.get("name") or skill["id"],
        "role": item["role"],
        "repo": repo,
        "repoUrl": url,
        "license": skill.get("license"),
        "licenseClass": license_class(skill),
        "commercialSafe": bool(skill.get("commercialSafe")) and not skill.get("studyOnly"),
        "install": first_install(skill),
    }


def write_playbook_md(src: dict, skill: dict) -> str:
    install = first_install(skill)
    lic = skill.get("license") or "Not stated"
    tier = license_class(skill)
    apis = ", ".join(src.get("apis") or []) or "see README"
    gotchas = "\n".join(f"- {g}" for g in src.get("gotchas") or [])
    runtimes = ", ".join(src.get("runtimes") or [])
    return f"""---
name: {src['slug']}
description: Cornerstone playbook for {skill.get('name') or src['slug']} on AIM Skills Hub.
license: {lic}
metadata:
  skillId: {skill['id']}
  licenseTier: {tier}
  runtimes: {runtimes}
---

# {skill.get('name') or src['slug']}

- **Repo:** {skill.get('repoUrl') or ''}
- **License:** {lic} ({tier})
- **Runtimes:** {runtimes or 'see catalog'}
- **Install:** `{install}`

## Key API entry points
{apis}

## Minimal integration
{src.get('pattern') or 'Follow the upstream README after the install command.'}

## Legal and field gotchas
{gotchas or '- Confirm the repo LICENSE before shipping.'}

## Hub
- Playbook: `/playbooks/{src['slug']}.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `{src['slug']}` or `{skill.get('repoUrl') or skill['id']}`
"""


def loadout_skill_md(skill: dict, pack_id: str) -> str:
    return f"""---
name: {skill['id']}
description: Loadout card for {skill.get('name') or skill['id']} in the {pack_id} AIM pack.
license: {skill.get('license') or 'Not stated'}
---

# {skill.get('name') or skill['id']}

{skill.get('summary') or ''}

- **License:** {skill.get('license')} ({license_class(skill)})
- **Install:** `{first_install(skill)}`
- **Repo:** {skill.get('repoUrl') or ''}

Do not dump /skills.json. Use the AIM Skills Hub MCP (`find_stack`, `get_playbook`, `check_compatibility`).
"""


def build_loadout(spec: dict, by_id: dict[str, dict], installs: dict) -> dict:
    entries = []
    addons = []
    for eid in spec.get("entryIds") or []:
        skill = by_id.get(eid)
        if not skill:
            raise SystemExit(f"loadout {spec['id']} missing entry {eid}")
        if not skill.get("commercialSafe") or skill.get("studyOnly"):
            raise SystemExit(f"loadout {spec['id']} entry {eid} is not commercial-safe")
        entries.append(bp.entry_record(skill, installs, "pack"))
    for aid in spec.get("addonIds") or []:
        skill = by_id.get(aid)
        if not skill:
            raise SystemExit(f"loadout {spec['id']} missing addon {aid}")
        addons.append(bp.entry_record(skill, installs, "addon"))
    pack = {
        "id": spec["id"],
        "name": spec["name"],
        "summary": spec["summary"],
        "kind": "loadout",
        "entries": entries,
        "addons": addons,
        "entryCount": len(entries),
        "addonCount": len(addons),
        "vendoredSkillCount": 0,
        "install": {
            "claude": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} claude",
            "codex": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} codex",
            "gemini": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} gemini",
            "all": f"curl -fsSL {HUB}/install.sh | sh -s -- {spec['id']} all",
        },
    }
    return pack


def write_loadout_zip(pack: dict, by_id: dict[str, dict]) -> None:
    zip_path = PACKS / f"{pack['id']}.zip"
    with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED) as zf:
        readme = (
            f"# {pack['name']}\n\n{pack['summary']}\n\n"
            f"Hub-authored loadout cards only. No third-party sources are vendored.\n"
            f"Install: curl -fsSL {HUB}/install.sh | sh -s -- {pack['id']} claude\n"
        )
        zf.writestr(f"{pack['id']}/README.md", readme)
        zf.writestr(f"{pack['id']}/PACK.json", json.dumps({"id": pack["id"], "kind": "loadout"}, indent=2) + "\n")
        for item in pack["entries"]:
            skill = by_id[item["id"]]
            zf.writestr(
                f"{pack['id']}/skills/{item['id']}/SKILL.md",
                loadout_skill_md(skill, pack["id"]),
            )


def main() -> None:
    by_id = load_skills()
    installs = json.loads((ROOT / "data" / "install.json").read_text(encoding="utf-8"))

    recipes_src = json.loads((BRAIN / "recipes-src.json").read_text(encoding="utf-8"))
    recipes = []
    for rec in recipes_src["recipes"]:
        stack = [hydrate_stack(item, by_id) for item in rec["stack"]]
        loadout = rec.get("loadout") or "previz"
        recipes.append(
            {
                **{k: rec[k] for k in rec if k != "stack"},
                "stack": stack,
                "oneCommandInstall": f"curl -fsSL {HUB}/install.sh | sh -s -- {loadout} claude",
            }
        )
    recipes_out = {"updated": recipes_src.get("updated"), "count": len(recipes), "recipes": recipes}
    (BRAIN / "recipes.json").write_text(json.dumps(recipes_out, indent=2) + "\n", encoding="utf-8")

    play_src = json.loads((BRAIN / "playbooks-src.json").read_text(encoding="utf-8"))
    PLAYBOOKS_DIR.mkdir(parents=True, exist_ok=True)
    index_rows = []
    for src in play_src["playbooks"]:
        skill = by_id.get(src["skillId"])
        if not skill:
            raise SystemExit(f"playbook {src['slug']} missing skill {src['skillId']}")
        md = write_playbook_md(src, skill)
        (PLAYBOOKS_DIR / f"{src['slug']}.md").write_text(md, encoding="utf-8")
        index_rows.append(
            {
                "slug": src["slug"],
                "skillId": skill["id"],
                "name": skill.get("name") or src["slug"],
                "repoUrl": skill.get("repoUrl"),
                "license": skill.get("license"),
                "licenseTier": license_class(skill),
                "runtimes": src.get("runtimes") or [],
                "path": f"/playbooks/{src['slug']}.md",
                "install": first_install(skill),
            }
        )
    playbooks_out = {"updated": "2026-12-28", "count": len(index_rows), "playbooks": index_rows}
    (BRAIN / "playbooks.json").write_text(json.dumps(playbooks_out, indent=2) + "\n", encoding="utf-8")

    loadouts_src = json.loads((BRAIN / "loadouts-src.json").read_text(encoding="utf-8"))
    loadout_packs = []
    for spec in loadouts_src["packs"]:
        pack = build_loadout(spec, by_id, installs)
        (PACKS / f"{pack['id']}.json").write_text(json.dumps(pack, indent=2) + "\n", encoding="utf-8")
        (PACKS / f"{pack['id']}.html").write_text(bp.page_html(pack), encoding="utf-8")
        write_loadout_zip(pack, by_id)
        loadout_packs.append(pack)
        print(f"loadout {pack['id']}: entries {pack['entryCount']} addons {pack['addonCount']} zip ok")

    index = json.loads(INDEX.read_text(encoding="utf-8"))
    existing_ids = {row["id"] for row in index["packs"]}
    for pack in loadout_packs:
        row = {
            "id": pack["id"],
            "name": pack["name"],
            "summary": pack["summary"],
            "kind": "loadout",
            "entryCount": pack["entryCount"],
            "addonCount": pack["addonCount"],
            "vendoredSkillCount": 0,
            "manifest": f"/packs/{pack['id']}.json",
            "page": f"/packs/{pack['id']}.html",
            "zip": f"/packs/{pack['id']}.zip",
            "install": pack["install"],
        }
        if pack["id"] in existing_ids:
            index["packs"] = [row if p["id"] == pack["id"] else p for p in index["packs"]]
        else:
            index["packs"].append(row)
    index["updated"] = "2026-12-28"
    INDEX.write_text(json.dumps(index, indent=2) + "\n", encoding="utf-8")

    built = []
    for row in index["packs"]:
        built.append(json.loads((PACKS / f"{row['id']}.json").read_text(encoding="utf-8")))
    (PACKS / "index.html").write_text(bp.index_html(built), encoding="utf-8")
    vendored = len(index.get("vendoredEntryIds") or [])
    print(f"recipes {len(recipes)} playbooks {len(index_rows)} packs {len(index['packs'])} unique vendored {vendored}")
    if vendored != 565:
        raise SystemExit(f"unique vendored changed: {vendored}")
    if len(index["packs"]) != 18:
        raise SystemExit(f"expected 18 packs, got {len(index['packs'])}")


if __name__ == "__main__":
    main()
