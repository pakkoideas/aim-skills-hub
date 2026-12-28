---
name: openmoonray
description: Cornerstone playbook for openmoonray on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: openmoonray
  licenseTier: commercial-safe
  runtimes: cpp
---

# openmoonray

- **Repo:** https://github.com/OpenMoonRay/openmoonray
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** cpp
- **Install:** `git clone https://github.com/OpenMoonRay/openmoonray.git`

## Key API entry points
RenderContext, SceneContext

## Minimal integration
Hydra/USD scene in, EXR out, OIDN denoise.

## Legal and field gotchas
- Studio path tracer; not a real-time viewport.

## Hub
- Playbook: `/playbooks/openmoonray.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `openmoonray` or `https://github.com/OpenMoonRay/openmoonray`
