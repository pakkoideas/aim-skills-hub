---
name: oidn
description: Cornerstone playbook for Open Image Denoise on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: oidn
  licenseTier: commercial-safe
  runtimes: cpp
---

# Open Image Denoise

- **Repo:** https://github.com/RenderKit/oidn
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** cpp
- **Install:** `No command; README covers drivers and builds`

## Key API entry points
oidnNewDevice, oidnSetSharedFilterImage

## Minimal integration
Filter beauty/albedo/normal AOVs after MoonRay or Unreal path tracing.

## Legal and field gotchas
- Apache-2.0. Match color space to OCIO.

## Hub
- Playbook: `/playbooks/oidn.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `oidn` or `https://github.com/RenderKit/oidn`
