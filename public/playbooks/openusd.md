---
name: openusd
description: Cornerstone playbook for PixarAnimationStudios/OpenUSD on AIM Skills Hub.
license: Tomorrow Open Source Technology License 1.0
metadata:
  skillId: openusd
  licenseTier: fetch-only-restricted
  runtimes: cpp, python-cuda
---

# PixarAnimationStudios/OpenUSD

- **Repo:** https://github.com/PixarAnimationStudios/OpenUSD
- **License:** Tomorrow Open Source Technology License 1.0 (fetch-only-restricted)
- **Runtimes:** cpp, python-cuda
- **Install:** `curl -fsSL https://aim-skills-hub.apps.grok.bot/install.sh | sh -s -- add pixaranimationstudios/openusd claude`

## Key API entry points
Usd.Stage.Open, UsdGeom.Xform, UsdShade

## Minimal integration
Fetch from source after legal review. Prefer MaterialX looks + glTF/USDZ export from Blender rather than vendoring Pixar OpenUSD.

## Legal and field gotchas
- Tomorrow Open Source Technology License 1.0 — hub study-only / fetch-from-source.
- Not commercial-safe on this hub.

## Hub
- Playbook: `/playbooks/openusd.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `openusd` or `https://github.com/PixarAnimationStudios/OpenUSD`
