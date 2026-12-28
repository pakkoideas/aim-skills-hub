---
name: yjs
description: Cornerstone playbook for yjs on AIM Skills Hub.
license: MIT
metadata:
  skillId: yjs
  licenseTier: commercial-safe
  runtimes: node, browser-wasm
---

# yjs

- **Repo:** https://github.com/yjs/yjs
- **License:** MIT (commercial-safe)
- **Runtimes:** node, browser-wasm
- **Install:** `npm i yjs y-websocket`

## Key API entry points
Y.Doc, Y.Map, WebsocketProvider

## Minimal integration
CRDT document per shot / canvas. Do not store secrets in the Yjs room.

## Legal and field gotchas
- MIT. Auth the websocket yourself.

## Hub
- Playbook: `/playbooks/yjs.md`
- Catalog: `/catalog/playbooks.json`
- MCP: `get_playbook` with `yjs` or `https://github.com/yjs/yjs`
