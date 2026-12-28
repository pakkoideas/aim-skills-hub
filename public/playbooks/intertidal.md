---
name: intertidal
description: Cornerstone playbook for Intertidal — Real-Time WebGPU Water & White-Water Fluid Simulation on AIM Skills Hub.
license: MIT
metadata:
  skillId: intertidal
  licenseTier: commercial-safe
  runtimes: browser-webgpu
---

# Intertidal — Real-Time WebGPU Water & White-Water Fluid Simulation

- **Repo:** https://github.com/jeantimex/Intertidal
- **License:** MIT (commercial-safe)
- **Runtimes:** browser-webgpu
- **Install:** `git clone https://github.com/jeantimex/Intertidal.git ; cd Intertidal/web ; npm install ; npm run dev`

## Key API entry points
PIC/APIC, SPH, WebGPU renderer

## Minimal integration
cd Intertidal/web && npm install && npm run dev. Overlay on metre scenes.

## Legal and field gotchas
- MIT. ~3M particles. COOP/COEP.

## Hub
- Playbook: `/playbooks/intertidal.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `intertidal` or `https://github.com/jeantimex/Intertidal`
