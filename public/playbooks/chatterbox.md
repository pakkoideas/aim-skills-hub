---
name: chatterbox
description: Cornerstone playbook for chatterbox on AIM Skills Hub.
license: MIT
metadata:
  skillId: chatterbox
  licenseTier: commercial-safe
  runtimes: python-cuda, audio-dsp
---

# chatterbox

- **Repo:** https://github.com/resemble-ai/chatterbox
- **License:** MIT (commercial-safe)
- **Runtimes:** python-cuda, audio-dsp
- **Install:** `pip install chatterbox-tts ; pip install -e .`

## Key API entry points
tts, voice clone APIs as documented

## Minimal integration
Temp VO only unless likeness is cleared.

## Legal and field gotchas
- MIT code ≠ likeness rights.

## Hub
- Playbook: `/playbooks/chatterbox.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `chatterbox` or `https://github.com/resemble-ai/chatterbox`
