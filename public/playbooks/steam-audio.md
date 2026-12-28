---
name: steam-audio
description: Cornerstone playbook for steam-audio on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: steam-audio
  licenseTier: commercial-safe
  runtimes: audio-dsp, unreal, godot
---

# steam-audio

- **Repo:** https://github.com/ValveSoftware/steam-audio
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** audio-dsp, unreal, godot
- **Install:** `git clone https://github.com/ValveSoftware/steam-audio.git`

## Key API entry points
IPLContext, IPLSource

## Minimal integration
Occlusion and HRTF in Unreal or Godot.

## Legal and field gotchas
- Apache-2.0. Bake probes per set.

## Hub
- Playbook: `/playbooks/steam-audio.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `steam-audio` or `https://github.com/ValveSoftware/steam-audio`
