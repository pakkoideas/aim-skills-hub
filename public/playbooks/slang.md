---
name: slang
description: Cornerstone playbook for slang on AIM Skills Hub.
license: Apache-2.0 WITH LLVM-exception
metadata:
  skillId: slang
  licenseTier: commercial-safe
  runtimes: cpp, unreal, godot, browser-webgpu
---

# slang

- **Repo:** https://github.com/shader-slang/slang
- **License:** Apache-2.0 WITH LLVM-exception (commercial-safe)
- **Runtimes:** cpp, unreal, godot, browser-webgpu
- **Install:** `Use a pre-built binary package from https://github.com/shader-slang/slang/releases; agent skills at https://github.com/shader-slang/slang-user-skills`

## Key API entry points
slang::IGlobalSession, compile

## Minimal integration
One Slang source → SPIR-V / DXIL / Metal / WGSL.

## Legal and field gotchas
- Apache-2.0 WITH LLVM-exception.

## Hub
- Playbook: `/playbooks/slang.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `slang` or `https://github.com/shader-slang/slang`
