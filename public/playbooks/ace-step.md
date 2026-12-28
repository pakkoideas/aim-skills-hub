---
name: ace-step
description: Cornerstone playbook for ACE-Step on AIM Skills Hub.
license: Apache-2.0
metadata:
  skillId: ace-step
  licenseTier: commercial-safe
  runtimes: python-cuda, audio-dsp
---

# ACE-Step

- **Repo:** https://github.com/ACE-Music/ACE-Step
- **License:** Apache-2.0 (commercial-safe)
- **Runtimes:** python-cuda, audio-dsp
- **Install:** `git clone https://github.com/ace-step/ACE-Step.git`

## Key API entry points
generate, ACE-Step pipeline

## Minimal integration
Music beds; keep stems 48 kHz. Prefer ace-step-1-5 (MIT) when both fit.

## Legal and field gotchas
- Apache-2.0 on ACE-Step; MIT on 1.5.

## Hub
- Playbook: `/playbooks/ace-step.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `ace-step` or `https://github.com/ACE-Music/ACE-Step`
