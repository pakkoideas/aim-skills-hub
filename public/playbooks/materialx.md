---
name: materialx
description: Cornerstone playbook for MaterialX on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: materialx
  licenseTier: commercial-safe
  runtimes: cpp, blender
---

# MaterialX

- **Repo:** https://github.com/AcademySoftwareFoundation/MaterialX
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** cpp, blender
- **Install:** `No command; README links build docs`

## Key API entry points
mx.createDocument, readFromXmlFile

## Minimal integration
Author looks once; consume in Blender, MoonRay, Unreal, glTF.

## Legal and field gotchas
- Apache-2.0. Do not fork looks per engine.

## Hub
- Playbook: `/playbooks/materialx.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `materialx` or `https://github.com/AcademySoftwareFoundation/MaterialX`
