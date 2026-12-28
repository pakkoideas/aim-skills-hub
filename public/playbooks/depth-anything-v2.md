---
name: depth-anything-v2
description: Cornerstone playbook for Depth-Anything-V2 on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: depth-anything-v2
  licenseTier: commercial-safe
  runtimes: python-cuda, ios-arkit
---

# Depth-Anything-V2

- **Repo:** https://github.com/DepthAnything/Depth-Anything-V2
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** python-cuda, ios-arkit
- **Install:** `git clone https://github.com/DepthAnything/Depth-Anything-V2 ; pip install -r requirements.txt ; python run.py`

## Key API entry points
infer_image

## Minimal integration
Monocular depth fill when LiDAR is missing.

## Legal and field gotchas
- Apache-2.0. Metric depth is a model estimate, not survey.

## Hub
- Playbook: `/playbooks/depth-anything-v2.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `depth-anything-v2` or `https://github.com/DepthAnything/Depth-Anything-V2`
