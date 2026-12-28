---
name: openvdb
description: Cornerstone playbook for AcademySoftwareFoundation/openvdb on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: openvdb
  licenseTier: commercial-safe
  runtimes: cpp, python-cuda
---

# AcademySoftwareFoundation/openvdb

- **Repo:** https://github.com/AcademySoftwareFoundation/openvdb
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** cpp, python-cuda
- **Install:** `git clone, cmake .., make -j4 && make install`

## Key API entry points
openvdb::initialize, Grid, tools::LevelSetFilter

## Minimal integration
Cache sims as .vdb; read in MoonRay, Unreal (via conversion), or Blender.

## Legal and field gotchas
- Apache-2.0. Keep grid class and voxel size documented in metres.

## Hub
- Playbook: `/playbooks/openvdb.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `openvdb` or `https://github.com/AcademySoftwareFoundation/openvdb`
