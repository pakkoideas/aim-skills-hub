---
name: opencolorio
description: Cornerstone playbook for AcademySoftwareFoundation/OpenColorIO on AIM Skills Hub.
license: BSD
metadata:
  skillId: opencolorio
  licenseTier: commercial-safe
  runtimes: cpp, python-cuda
---

# AcademySoftwareFoundation/OpenColorIO

- **Repo:** https://github.com/AcademySoftwareFoundation/OpenColorIO
- **License:** BSD (commercial-safe)
- **Runtimes:** cpp, python-cuda
- **Install:** `git clone https://github.com/AcademySoftwareFoundation/OpenColorIO.git && read the README`

## Key API entry points
OCIO::Config::CreateFromFile, getProcessor

## Minimal integration
Use opencolorio-config-aces. View EXR through ACES; do not bake sRGB into linear plates.

## Legal and field gotchas
- BSD. Pair with ACES config repo.

## Hub
- Playbook: `/playbooks/opencolorio.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `opencolorio` or `https://github.com/AcademySoftwareFoundation/OpenColorIO`
