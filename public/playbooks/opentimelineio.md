---
name: opentimelineio
description: Cornerstone playbook for AcademySoftwareFoundation/OpenTimelineIO on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: opentimelineio
  licenseTier: commercial-safe
  runtimes: python-cuda, cpp
---

# AcademySoftwareFoundation/OpenTimelineIO

- **Repo:** https://github.com/AcademySoftwareFoundation/OpenTimelineIO
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** python-cuda, cpp
- **Install:** `python -m pip install opentimelineio`

## Key API entry points
otio.schema.Timeline, otio.adapters

## Minimal integration
Every take writes an OTIO; cameras and handles round-trip to Unreal/NLE.

## Legal and field gotchas
- Apache-2.0. Keep rates explicit (23.976 vs 24).

## Hub
- Playbook: `/playbooks/opentimelineio.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `opentimelineio` or `https://github.com/AcademySoftwareFoundation/OpenTimelineIO`
