---
name: grounded-sam-2
description: Cornerstone playbook for Grounded-SAM-2 on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: grounded-sam-2
  licenseTier: commercial-safe
  runtimes: python-cuda
---

# Grounded-SAM-2

- **Repo:** https://github.com/IDEA-Research/Grounded-SAM-2
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** python-cuda
- **Install:** `pip3 install torch torchvision torchaudio ; pip install -e .`

## Key API entry points
predict, text prompt

## Minimal integration
Prompted masks for roto and set extension. GPU Python.

## Legal and field gotchas
- Apache-2.0. Weights + CUDA.

## Hub
- Playbook: `/playbooks/grounded-sam-2.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `grounded-sam-2` or `https://github.com/IDEA-Research/Grounded-SAM-2`
