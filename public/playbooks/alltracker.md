---
name: alltracker
description: Cornerstone playbook for alltracker on AIM Skills Hub.
license: MIT
metadata:
  skillId: alltracker
  licenseTier: commercial-safe
  runtimes: python-cuda
---

# alltracker

- **Repo:** https://github.com/aharley/alltracker
- **License:** MIT (commercial-safe)
- **Runtimes:** python-cuda
- **Install:** `pip install -r requirements.txt`

## Key API entry points
track, dense points

## Minimal integration
Dense tracking pass after Grounded-SAM-2.

## Legal and field gotchas
- MIT. Not real-time 4K without a GPU.

## Hub
- Playbook: `/playbooks/alltracker.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `alltracker` or `https://github.com/aharley/alltracker`
