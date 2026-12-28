---
name: worldkit-harness
description: Cornerstone playbook for worldkit-harness on AIM Skills Hub.
license: MIT (code; from-scratch assets CC BY 4.0)
metadata:
  skillId: worldkit-harness
  licenseTier: commercial-safe
  runtimes: node, tauri-rust
---

# worldkit-harness

- **Repo:** https://github.com/pcomans/worldkit-harness
- **License:** MIT (code; from-scratch assets CC BY 4.0) (commercial-safe)
- **Runtimes:** node, tauri-rust
- **Install:** `git clone https://github.com/pcomans/worldkit-harness.git && cd worldkit-harness && npm ci`

## Key API entry points
recipe per place, 3D Tiles player

## Minimal integration
Agent turns OSM + lidar + photos into a Bevy-playable place. Record measured/seen/guessed.

## Legal and field gotchas
- MIT code; CC BY 4.0 scratch assets; ODbL in worldkit-places (fetch-from-source). Node 26.9+.

## Hub
- Playbook: `/playbooks/worldkit-harness.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `worldkit-harness` or `https://github.com/pcomans/worldkit-harness`
