# Speed & Architecture Playbook — AIM Skills Hub

**URL:** https://pakkoideas.github.io/aim-skills-hub/playbooks/speed-architecture.md  
**Pack:** `speed-architecture`  
**Approved by:** Pakko, Dec 29, 2026  
**Who loads it:** any coding agent, before it touches AIM Previz code (web, desktop, iOS, MCP and API).  
**Goal:** every version of Previz feels instant, and all versions run off one shared architecture.

## Load the pack

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- speed-architecture claude
```

Swap `claude` for `codex`, `gemini` or `all`. The pack holds the new entries added for this loadout. Several core tools were already in the catalog under other packs; they are listed below as references and are not duplicated.

Or query the router for one technique:

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/router.sh | sh
aim-skills-router search "virtualized storyboard grid" --limit 8 --commercial-only
```

**License rule:**
- **Commercial-safe** (MIT, Apache-2.0, BSD, ISC, MPL-2.0, CC0, public domain): can ship in AIM client deliverables after checking the upstream LICENSE file.
- **Restricted** (GPL, AGPL, LGPL, custom, no license): fetch from source for local tooling or study only. Never bundle into closed or commercial AIM/PREVIZ software.

In the lists below, **(new)** marks an entry added to the `speed-architecture` pack. **(existing)** marks a tool already in the catalog under another pack.

---

## Current Previz state (Studio audit, Dec 29, 2026, Lovable commit 47f0b27)

- **Local-first:** Partially implemented. An IndexedDB read cache (`src/lib/kept/store.ts`) covers Home, the Infinitum board and projects. Edit stores media in OPFS. There is no CRDT yet; co-editing uses live patches where the last write wins. There is no offline edit queue.
- **WebCodecs:** Used only in Edit, with Mediabunny in `projector.worker.ts` on half-size proxies. Keyframe and Director still use plain video.
- **Workers:** About 50 workers and 12 Rust/WASM engines. WebGPU is only detected. CineForge uses three.js on WebGL.
- **Virtualization:** Director uses TanStack Virtual and Keyframe uses VirtualMasonry. The Storyboard board does not window its cards.
- **Optimistic UI and prefetch:** React Query uses `onMutate` with rollback. Idle prefetch runs through `use-ahead.ts`, and code chunks load on pointerdown. Prefetching on hover is inconsistent.
- **Streaming generations:** Job status arrives through Supabase Realtime. There is no first-frame or low-resolution interim preview.
- **Shared core:** There is one web codebase. Desktop already uses Tauri 2 (`desktop/`), which wraps the live site. MCP is a thin Vercel proxy over Supabase functions. There is no `packages/` directory and there are no workspaces. The iOS app (previz-pocket-cam) has not been verified.
- **Performance CI:** A board-perf job tests boards of 300, 1,000 and 3,000 cards. It was last noted as failing on main since Oct 24; its current state has not been verified. `check-perf.mjs` defines bundle budgets, but CI does not run them. There is no Lighthouse CI, Playwright performance testing or size-limit.

**Build these three first:**
1. Window the Storyboard board and add a board-size check to CI.
2. Open Storyboard, Keyframe and Director from the kept cache, refresh the data in the background, and prefetch on hover.
3. Add interim generation previews to Keyframe and Director, after checking which engines emit them.

---

## 1. Local-first data and sync

**What it is:** The app keeps projects, boards, shots and notes in storage on the device (IndexedDB, OPFS, or SQLite compiled to WebAssembly). Reads and writes happen locally first. Changes sync to the server and to other devices in the background. CRDTs (conflict-free replicated data types) such as Yjs, Automerge and Loro merge edits made on two devices without losing either one.

**Why it makes Previz faster:** Opening a project, switching between the six rooms (Infinitum, Script, Storyboard, Keyframe, CineForge, Director), and editing a shot description should read from local storage instead of waiting for a server round trip. The same local store lets the web, desktop and iOS versions show the same project, and lets someone keep working on a board when the connection drops.

**Tools to load**
- Commercial-safe: Yjs (MIT, existing), Automerge (MIT, existing, npm entry), Electric (Apache-2.0, existing), PowerSync (Apache-2.0, existing), Dexie.js (Apache-2.0, existing), wa-sqlite (MIT, existing), sql.js (MIT, existing), cr-sqlite (MIT, existing), Loro (MIT, existing), RxDB (Apache-2.0, existing), LiveStore (Apache-2.0, existing), PouchDB (Apache-2.0, existing), DuckDB-Wasm (MIT, existing).
- Commercial-safe (new): Rocicorp Zero / Replicache (`rocicorp/mono`, Apache-2.0), TanStack DB (MIT), idb (ISC), SQLite Wasm official build (Apache-2.0 wrapper, SQLite public domain), Evolu (MIT), TinyBase (MIT), Jazz (MIT), localForage (Apache-2.0), idb-keyval (Apache-2.0).
- Restricted: Triplit (AGPL-3.0, existing). Fetch from source only.

**Install**
```bash
npm install yjs idb @sqlite.org/sqlite-wasm
```

**How to apply (coding agent checklist)**
- [ ] List what the app loads on project open and on each room switch. Anything read on every navigation is a candidate for local storage.
- [ ] Pick one local store per platform family: IndexedDB or OPFS in the browser, SQLite on desktop and iOS. Keep the schema the same.
- [ ] Read from the local store first and render. Sync in the background and show sync state in a small indicator.
- [ ] Use a CRDT or a sync engine for shared boards so two people editing the same Storyboard do not overwrite each other.
- [ ] Keep large media (video, frames) as files in OPFS or on disk, and store only references in the database.
- [ ] Test offline: open a project, go offline, edit, go online, confirm the edits sync.

## 2. WebCodecs and video

**What it is:** WebCodecs lets the browser decode and encode video frames directly. A demuxer (MP4Box.js, Mediabunny, web-demuxer) reads the container and hands compressed samples to a decoder. The app then draws the exact frame it needs, instead of asking a `<video>` element to seek.

**Why it makes Previz faster:** Scrubbing in Keyframe and moving along a timeline in CineForge or Director should land on the exact frame and keep up with the pointer. `<video>` seeking often jumps to the nearest keyframe and stalls. Frame-accurate decoding also helps build thumbnails and filmstrips for Storyboard and for review.

**Tools to load**
- Commercial-safe: Mediabunny (MPL-2.0, existing), MP4Box.js (BSD-3-Clause, existing, npm entry), ffmpeg.wasm (MIT, existing), hls.js (Apache-2.0, existing), node-webcodecs (MIT, existing, npm entry).
- Commercial-safe (new): web-demuxer (MIT), Shaka Player (Apache-2.0).
- Restricted: Diffusion Studio core (MPL-2.0, marked restricted in the catalog, existing), etro (GPL-3.0, existing).

**Install**
```bash
npm install mediabunny mp4box web-demuxer
```

**How to apply (coding agent checklist)**
- [ ] Find every place the UI seeks video (Keyframe scrubber, timeline, review player). Measure how long a seek takes to show the right frame.
- [ ] Demux once, cache decoded frames or nearby keyframes, and draw to a canvas.
- [ ] Decode in a worker where possible so scrubbing does not block clicks.
- [ ] Generate filmstrip thumbnails in the background and store them locally.
- [ ] Keep a fallback to `<video>` for browsers without WebCodecs.
- [ ] Check frame accuracy: scrub to a known frame number and compare.

## 3. WebGPU, OffscreenCanvas and workers

**What it is:** Web workers run JavaScript off the main thread, so the UI can keep responding while heavy work runs. Comlink and similar libraries make calling a worker feel like calling a function. OffscreenCanvas lets a worker draw to a canvas. WebGPU gives the browser access to the GPU for rendering and compute.

**Why it makes Previz faster:** Board rendering, thumbnail generation, 3D previews in Infinitum, and frame processing can run off the main thread. The UI then stays responsive while something renders. On desktop, the same GPU work can run through wgpu in a native shell.

**Tools to load**
- Commercial-safe: three.js (MIT, existing; has a WebGPU renderer), Babylon.js (Apache-2.0, existing), wgpu (MIT / Apache-2.0, existing), TypeGPU (MIT, existing), react-three-fiber (MIT, existing), PixiJS (MIT, existing), PlayCanvas (MIT, existing), Spark (MIT, existing).
- Commercial-safe (new): Comlink (Apache-2.0), workerpool (Apache-2.0), threads.js (MIT), Piscina (MIT, Node worker pool), @webgpu/types (BSD-3-Clause), webgpu-utils (MIT), react-three-offscreen (MIT), wasm-feature-detect (Apache-2.0), wasm-bindgen-rayon (Apache-2.0).

**Install**
```bash
npm install --save comlink
npm install --save-dev @webgpu/types
```

**How to apply (coding agent checklist)**
- [ ] Profile the main thread while opening a large Storyboard and while rendering in Infinitum. Note any task longer than 50 ms.
- [ ] Move thumbnail generation, decoding, parsing and heavy math into workers. Use Comlink or a worker pool.
- [ ] Move canvas rendering to OffscreenCanvas in a worker where the framework supports it.
- [ ] Use WebGPU where available, with a WebGL fallback.
- [ ] Check that cross-origin isolation headers are set if you need SharedArrayBuffer.
- [ ] Re-profile and confirm the long tasks are gone.

## 4. Virtualization

**What it is:** A virtualized list or grid only renders the items currently on screen, plus a small buffer. Items that scroll out are recycled.

**Why it makes Previz faster:** Storyboard grids, shot lists in Script, asset pickers and project lists can hold hundreds of frames. Rendering all of them at once slows scrolling and first paint. Virtualization keeps the cost tied to what is visible.

**Tools to load**
- Commercial-safe: TanStack Virtual (MIT, existing), react-virtualized (MIT, existing), virtua (MIT, existing).
- Commercial-safe (new): react-window (MIT).
- Restricted: react-virtuoso (no license, existing). Fetch from source only.

**Install**
```bash
npm install @tanstack/react-virtual
```

**How to apply (coding agent checklist)**
- [ ] Find lists and grids that can grow past about 100 items.
- [ ] Virtualize them, with fixed or measured item sizes.
- [ ] Load thumbnails lazily as items come into view, and keep placeholders the same size to avoid layout jumps.
- [ ] Keep keyboard navigation, selection and drag-and-drop working across virtualized items.
- [ ] Test with a board of 500+ frames and check scroll smoothness.

## 5. Optimistic UI, data fetching and prefetch

**What it is:** Optimistic UI shows the result of an action right away and confirms it with the server in the background, rolling back if the server rejects it. A data-fetching cache (TanStack Query, SWR) keeps server data in memory, dedupes requests and refreshes in the background. Prefetching loads the next room, shot or project before the user clicks, for example when the pointer hovers over a link or card.

**Why it makes Previz faster:** Renaming a shot, reordering Storyboard frames, or approving a Keyframe should show up immediately. Moving between rooms should feel immediate because the next room's data and code were loaded ahead of time.

**Tools to load**
- Commercial-safe: TanStack Query (MIT, existing), Partytown (MIT, existing), Guess.js (MIT, existing), Workbox (MIT, existing).
- Commercial-safe (new): SWR (MIT), quicklink (Apache-2.0), instant.page (MIT), Zustand (MIT), Immer (MIT), TanStack Store (MIT), web-vitals (Apache-2.0), Ky (MIT), Preact Signals (MIT).
- React Compiler lives in the React repository (MIT). Check the React docs for the current setup before enabling it.

**Install**
```bash
npm install @tanstack/react-query zustand immer
```

**How to apply (coding agent checklist)**
- [ ] List user actions that wait for the server before updating the screen. Make each one optimistic, with a clear rollback on error.
- [ ] Cache server data with TanStack Query or SWR, and set sensible stale times.
- [ ] Prefetch the next room's code and data on hover or focus, and preload likely next shots.
- [ ] Split the bundle by room so each room loads only what it needs.
- [ ] Measure interaction latency before and after with web-vitals (INP).

## 6. Streaming

**What it is:** Streaming sends results as they become ready instead of waiting for the whole job. Server-sent events (SSE) and WebSockets push updates from the server. Generation jobs can stream progress, partial frames or low-resolution previews.

**Why it makes Previz faster:** Image and video generation in Keyframe, CineForge and Director takes time. Showing progress and an early preview keeps the user oriented, and the MCP and API can report job progress to agents the same way.

**Tools to load**
- Commercial-safe: Vercel AI SDK (Apache-2.0, existing), @microsoft/fetch-event-source (MIT, existing), Hono (MIT, existing), ws (MIT, existing), Socket.IO (MIT, existing), PartyKit (ISC, existing), tRPC (MIT, existing), Supabase Realtime (Apache-2.0, existing), MCP TypeScript SDK (MIT/Apache-2.0, existing), BullMQ (MIT, existing).
- Commercial-safe (new): EventSource polyfill (MIT), Connect-ES (Apache-2.0), reconnecting-websocket (MIT), fal JavaScript client (MIT), p-queue (MIT), p-limit (MIT), Replicate JavaScript client (Apache-2.0), undici (MIT).

**Install**
```bash
npm install @microsoft/fetch-event-source reconnecting-websocket p-queue
```

**How to apply (coding agent checklist)**
- [ ] Find every generation or long job that shows only a spinner.
- [ ] Stream job status (queued, running, percent, preview) over SSE or WebSocket.
- [ ] Show the first available preview as soon as it exists, then replace it with the final result.
- [ ] Reconnect automatically after a dropped connection and resume the job by id.
- [ ] Limit concurrent jobs on the client and server with a queue.
- [ ] Expose the same progress events through the MCP and API.

## 7. Shared core across platforms

**What it is:** The timeline model, shot logic, project file formats and sync rules live in one shared package. Web, desktop, iOS, MCP and API all call that package. Heavy parts can be written in Rust and compiled to WebAssembly for the browser and to native code for desktop and iOS. A monorepo (Turborepo, Nx, pnpm workspaces) keeps the shared package and each app version together.

**Why it makes Previz faster:** One core means a fix or speed-up lands in every version at once, and the versions behave the same. Tauri builds a small desktop app around the same web UI. Capacitor or React Native / Expo can wrap the same logic for iOS.

**Tools to load**
- Commercial-safe: Tauri (MIT OR Apache-2.0, existing), wasm-bindgen (Apache-2.0, existing), Turborepo (MIT, existing), Nx (MIT, existing), pnpm (MIT, existing), Capacitor (MIT, existing), Expo (MIT, existing), Electron (MIT, existing), Electron Forge (MIT, existing), React Native (MIT, existing), SQLx (Apache-2.0, existing), Neutralinojs (Apache-2.0, existing).
- Commercial-safe (new): wasm-pack (MIT OR Apache-2.0), Tauri plugins workspace (MIT OR Apache-2.0), napi-rs (MIT), UniFFI (MPL-2.0), Capacitor SQLite (MIT), Changesets (MIT), tsdown (MIT), electron-builder (MIT), jco (Apache-2.0), Emscripten (MIT OR NCSA), Binaryen (Apache-2.0).

**Install**
```bash
pnpm add -D turbo
cargo install wasm-pack
```

**How to apply (coding agent checklist)**
- [ ] Map the current code for web, desktop, iOS, MCP and API. List logic that is copied between versions.
- [ ] Move shared logic (project format, timeline, shot model, sync) into one package with no UI code.
- [ ] Define one project file format and version it, so every platform reads the same files.
- [ ] Put platform-specific storage and file access behind a small adapter per platform.
- [ ] Keep Previz desktop on its existing Tauri 2 shell (`desktop/`), which wraps the live site. Measure startup time and app size when optimizing desktop.
- [ ] Add a shared test suite that runs the core logic once and is used by every version.

## 8. Performance guardrails

**What it is:** Automated checks that fail a change when it makes the app slower or larger. Lighthouse CI measures page load and responsiveness. Playwright can record timings for user flows. size-limit and bundle analyzers track bundle size. Biome, oxc and fast bundlers (Vite, Rolldown) keep linting and builds quick.

**Why it makes Previz faster:** Agents change Previz code often. Guardrails catch a slower Storyboard grid or a bigger room bundle before it ships, on every version.

**Tools to load**
- Commercial-safe: Lighthouse (Apache-2.0, existing), Playwright (Apache-2.0, existing), Biome (Apache-2.0, existing), Rolldown (MIT, existing), oxc (MIT, existing), esbuild (MIT, existing), Rspack (MIT, existing), react-scan (MIT, existing), Unlighthouse (MIT, existing), sitespeed.io (MIT, existing), Puppeteer (Apache-2.0, existing), Vitest (MIT, existing), hyperfine (MIT OR Apache-2.0, existing).
- Commercial-safe (new): Lighthouse CI (Apache-2.0), size-limit (MIT), webpack-bundle-analyzer (MIT), rollup-plugin-visualizer (MIT), source-map-explorer (Apache-2.0), Vite (MIT), bundle-stats (MIT), Rsbuild (MIT), vite-plugin-pwa (MIT), Statoscope (MIT), TanStack Devtools (MIT), r3f-perf (MIT), Rollup (MIT), github-action-benchmark (MIT), lighthouse-ci-action (MIT).
- Restricted: k6 (AGPL-3.0, existing). Fetch from source only.

**Install**
```bash
npm install -g @lhci/cli
npm install --save-dev size-limit @size-limit/preset-app rollup-plugin-visualizer
```

**How to apply (coding agent checklist)**
- [ ] Record a baseline for each room: load time, interaction latency, bundle size, and scroll smoothness on a large board.
- [ ] Add Lighthouse CI and size-limit to CI with budgets from the table below.
- [ ] Add Playwright timing checks for key flows: open project, switch room, scrub Keyframe, scroll Storyboard.
- [ ] Fail the build when a budget is exceeded, and report which change caused it.
- [ ] Track results over time so slow regressions are visible.

---

## Run order

1. **Measure first.** Record the baseline for each room and each version (section 8).
2. **Guardrails.** Put the budgets in CI so later changes cannot make things slower (section 8).
3. **Local-first data.** Make project open and room switches read locally (section 1).
4. **Rendering off the main thread.** Move heavy work to workers and the GPU (section 3).
5. **Virtualize big grids.** Storyboard, shot lists, asset pickers (section 4).
6. **Optimistic UI and prefetch.** Instant edits and preloaded next rooms (section 5).
7. **Frame-accurate video.** Keyframe scrubbing and timelines (section 2).
8. **Streaming previews.** Generation jobs show progress and early previews (section 6).
9. **Shared core.** Move shared logic into one package used by web, desktop, iOS, MCP and API (section 7).
10. **Re-measure** against the baseline and the budgets.

## Performance budget (goals, not current measurements)

These are targets to aim for. They are not claims about how fast Previz is today. Measure the baseline first and adjust the numbers with PREVIZ STUDIO.

| Area | Goal |
| --- | --- |
| Open a saved project (warm, local) | under 300 ms to show the board |
| Switch between rooms | under 150 ms to interactive |
| Click or edit response (INP) | under 200 ms |
| Storyboard grid scroll with 500+ frames | steady 60 fps, no long tasks over 50 ms |
| Keyframe scrub | next frame shown within one display frame (about 16 ms at 60 fps) after the pointer moves |
| First generation preview | visible as soon as the model returns a partial result, with progress shown within 1 s of starting |
| Initial JavaScript per room (compressed) | under 300 KB, rooms loaded on demand |
| Desktop app cold start | under 2 s |
| Lighthouse performance score (web, desktop profile) | 90 or higher |

Pack install: `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- speed-architecture claude`
