---
name: opencities
description: Cornerstone playbook for opencities on AIM Skills Hub.
license: MIT (code; city data mostly ODbL)
metadata:
  skillId: opencities
  licenseTier: commercial-safe
  runtimes: browser-webgpu, node
---

# opencities

- **Repo:** https://github.com/william-wei-zhu/opencities
- **License:** MIT (code; city data mostly ODbL) (commercial-safe)
- **Runtimes:** browser-webgpu, node
- **Install:** `git clone https://github.com/william-wei-zhu/opencities && cd opencities && npm install ; or npm install opencities three`

## Key API entry points
loadCity, metres

## Minimal integration
npm install opencities three; 1 unit = 1m; named hero-landmark cutouts.

## Legal and field gotchas
- MIT code; ODbL city data. Do not reuse builder portraits.

## Hub
- Playbook: `/playbooks/opencities.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `opencities` or `https://github.com/william-wei-zhu/opencities`
