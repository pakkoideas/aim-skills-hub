---
name: typegpu
description: Cornerstone playbook for TypeGPU on AIM Skills Hub.
license: MIT
metadata:
  skillId: typegpu
  licenseTier: commercial-safe
  runtimes: browser-webgpu
---

# TypeGPU

- **Repo:** https://github.com/software-mansion/TypeGPU
- **License:** MIT (commercial-safe)
- **Runtimes:** browser-webgpu
- **Install:** `README references npx typegpu@latest for new projects and ships a TypeGPU skill under node_modules/typegpu/skills/typegpu/.`

## Key API entry points
tgpu.init, tgpu.fn

## Minimal integration
Typed WGSL pipelines for AIM HUD glass and compute.

## Legal and field gotchas
- MIT. Needs WebGPU.

## Hub
- Playbook: `/playbooks/typegpu.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `typegpu` or `https://github.com/software-mansion/TypeGPU`
