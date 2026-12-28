---
name: nvidia-warp
description: Cornerstone playbook for NVIDIA/warp on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: warp
  licenseTier: commercial-safe
  runtimes: python-cuda
---

# NVIDIA/warp

- **Repo:** https://github.com/NVIDIA/warp
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** python-cuda
- **Install:** `pip install warp-lang`

## Key API entry points
wp.init, wp.Kernel, wp.sim

## Minimal integration
Prototype GPU kernels in Python; export USD/VDB for DCC.

## Legal and field gotchas
- Needs a CUDA GPU for full speed. Apache-2.0.

## Hub
- Playbook: `/playbooks/nvidia-warp.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `nvidia-warp` or `https://github.com/NVIDIA/warp`
