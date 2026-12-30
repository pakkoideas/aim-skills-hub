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

---

## Mapping Studio audit gaps to the v2 layer

| Studio audit gap (Dec 29, 2026) | Previz rooms affected | What v2 adds |
| --- | --- | --- |
| No CRDT; kept IndexedDB cache is partial; no offline edit queue | Infinitum, Storyboard, Script, Keyframe, Director | Automerge + `automerge-repo`, `y-webrtc`, `loro-prosemirror`, plus the Yjs adapters already on the hub, PowerSync server, InstantDB, Convex client |
| WebCodecs used only in Edit; Keyframe and Director still use plain `<video>` | Keyframe, Director | MP4Box.js (already on the hub), `mp4-muxer`, `webm-muxer`, `extendable-media-recorder`, `libav.js` (restricted, fetch-from-source), WebCodecs and MediaCapture Transform specs |
| Storyboard board is not virtualized; board-perf CI failing or unverified | Storyboard, Infinitum | Fine-grained state (`legend-state`, `jotai`, `valtio`, `nanostores`), `react/compiler` (Oxc port), `compressed-size-action`, Perfetto traces, `stats.js`, `0x`, Clinic.js |
| No interim generation previews | Keyframe, Director | BlurHash, ThumbHash, `wasm-vips`, `jSquash`, `cavif-rs`, `mozjpeg`, `UPNG.js`, `fflate`, Web Streams |
| WebGPU only detected; CineForge on WebGL | CineForge | `webgpu-samples`, `gsplat.js`, `gaussian-splatting-web`, `compute_rasterizer`, `nanite-webgpu`, `glslx` |
| Desktop Tauri 2 wraps the live site; no `packages/` shared core | Desktop, Web, iOS | Tauri runtime crates (`wry`, `tao`, `muda`, `window-vibrancy`, `tauri-action`, `cargo-mobile2`, `tauri-plugin-oauth`), Rust/WASM bridges (`wit-bindgen`, `cxx`, `neon`, `rayon`) |
| No durable queue or GPU job orchestration layer for generation jobs | Keyframe, Director, backend | `workerd`, `workers-rs`, `nitro`, `unstorage`, `qstash-js`, `workflow-js`, Temporal TypeScript SDK, River, Modal, RunPod, Kueue, KAI-Scheduler |
| iOS app (`previz-pocket-cam`) unverified | iOS | `legend-list`, `flash-list`, `op-sqlite`, `react-native-worklets-core`, `react-native-video`, Swift Async Algorithms, Swift NIO, `swift-sharing`, Nuke, Kingfisher |

---

## 9. CRDT persistence, adapters and sync servers

**What it is:** The first playbook listed core CRDT engines (Yjs, Loro) and sync clients. Real multi-device editing also needs storage adapters, wire protocols, rich-text bindings and a sync server so local edits survive reloads and merge across tabs and machines.

**Where it fits in Previz:**
- **Storyboard and Infinitum:** `automerge/automerge` + `automerge/automerge-repo`, or the Yjs adapters already on the hub (`y-indexeddb`, `y-protocols`), replace last-write-wins patches and add an offline edit queue.
- **Script:** `loro-dev/loro-prosemirror` binds Loro to ProseMirror for collaborative script editing.
- **Self-hosted sync:** `powersync-ja/powersync-service` pairs with the PowerSync client already on the hub. `instantdb/instant` and `convex/convex-js` cover hosted or self-hosted reactive sync.
- **Peer-to-peer rooms:** `yjs/y-webrtc` works for review rooms where low server load matters and the participant count is small.

**Tools in wave-speed2**
- Commercial-safe: `automerge/automerge` (MIT), `automerge/automerge-repo` (MIT), `instantdb/instant` (Apache-2.0), `yjs/y-webrtc` (MIT), `powersync-ja/powersync-service` (Apache-2.0), `convex/convex-js` (Apache-2.0), `loro-dev/loro-prosemirror` (MIT).
- Restricted (fetch-from-source): `dxos/dxos` (FSL-1.1-Apache-2.0).

---

## 10. OPFS and browser file-system caching

**What it is:** Large video clips, rendered keyframes and proxy filmstrips should not sit inside IndexedDB blobs or be re-downloaded on every room switch. OPFS (Origin Private File System) and the File System Access API let the web app cache media as files, with fallbacks where browsers differ.

**Where it fits in Previz:**
- **Edit, Keyframe and Director:** Previz Edit already writes media to OPFS. `GoogleChromeLabs/browser-fs-access` gives a clean export and workspace-folder flow with legacy fallback. `streamich/memfs` and `jvilk/BrowserFS` help test file-backed caches in CI without a browser. `jlongster/absurd-sql` is a reference for SQLite-over-IndexedDB when OPFS is unavailable.

**Tools in wave-speed2**
- Commercial-safe: `GoogleChromeLabs/browser-fs-access` (Apache-2.0), `streamich/memfs` (Apache-2.0), `jvilk/BrowserFS` (MIT), `filerjs/filer` (BSD-2-Clause), `jlongster/absurd-sql` (MIT).
- Restricted (fetch-from-source): `zen-fs/core` (LGPL-3.0), `whatwg/fs` (CC-BY-4.0), `WICG/file-system-access` (Custom).

---

## 11. WebGPU compute, splats and meshlet rendering

**What it is:** WebGPU exposes compute shaders in the browser, which unlocks GPU sorting for 3D Gaussian splats, point-cloud rasterization and real-time video effects without blocking the main thread.

**Where it fits in Previz:**
- **CineForge:** CineForge currently runs three.js on WebGL, and WebGPU is only detected. `huggingface/gsplat.js` and `cvlab-epfl/gaussian-splatting-web` cover browser Gaussian splat viewing for real-location previz (alongside `sparkjsdev/spark`, already on the hub, and `WilliamLiu-1997/Gaussian-Splat-Lite` from the GitHub audit, also added in this update). `webgpu/webgpu-samples`, `m-schuetz/compute_rasterizer` and `Scthe/nanite-webgpu` provide reference compute-shader patterns. `evanw/glslx` checks and minifies shaders for the WebGL fallback path.

**Tools in wave-speed2**
- Commercial-safe: `webgpu/webgpu-samples` (BSD-3-Clause), `huggingface/gsplat.js` (MIT), `cvlab-epfl/gaussian-splatting-web` (Apache-2.0), `m-schuetz/compute_rasterizer` (MIT), `Scthe/nanite-webgpu` (MIT), `quadjr/aframe-gaussian-splatting` (MIT), `evanw/glslx` (MIT), `evanw/polywasm` (MIT).

---

## 12. WebTransport, Media over QUIC and WASM media muxing

**What it is:** WebTransport and Media over QUIC (MoQ) stream low-latency video and data over QUIC without head-of-line blocking. On the client side, pure-TypeScript muxers and demuxers (`mp4box.js`, `mp4-muxer`, `webm-muxer`) pair with WebCodecs so browsers can scrub and export without loading a full ffmpeg.wasm build.

**Where it fits in Previz:**
- **Keyframe and Director:** Replace plain `<video>` elements with WebCodecs decoding fed by MP4Box.js (already on the hub as the npm entry `mp4box`), and export MP4 or WebM proxies using `Vanilagy/mp4-muxer` and `Vanilagy/webm-muxer` inside a worker.
- **Live review and remote GPU preview:** `moqtail/moqtail`, `facebookexperimental/moq-encoder-player`, `Eyevinn/warp-player` and `quic-go/webtransport-go` give a path to stream live render frames from a remote GPU worker straight to the browser.

**Tools in wave-speed2**
- Commercial-safe: `Vanilagy/mp4-muxer` (MIT), `Vanilagy/webm-muxer` (MIT), `chrisguttandin/extendable-media-recorder` (MIT), `phoboslab/jsmpeg` (MIT), `GoogleChromeLabs/web-audio-samples` (Apache-2.0), `moqtail/moqtail` (Apache-2.0), `facebookexperimental/moq-encoder-player` (MIT), `Eyevinn/warp-player` (MIT), `quic-go/webtransport-go` (MIT), `google/quiche` (BSD-3-Clause), `aiortc/aioquic` (BSD-3-Clause), `litespeedtech/lsquic` (MIT / BSD-3-Clause), `webrtc/samples` (BSD-3-Clause).
- Restricted (fetch-from-source): `Yahweasel/libav.js` (LGPL per LICENSE.md), `meetecho/janus-gateway` (GPL-3.0), `w3c/webcodecs` (Custom), `w3c/mediacapture-transform` (Custom), `w3c/webtransport` (Custom), `moq-wg/moq-transport` (Custom).

---

## 13. Tauri 2 desktop runtime and Rust/WASM shared core

**What it is:** Tauri 2's core crates (`wry`, `tao`, `muda`, `window-vibrancy`) and build tooling (`tauri-action`, `cargo-mobile2`, `tauri-plugin-oauth`) let the desktop app go beyond wrapping the live site. Paired with Rust/WASM/Node interop crates (`wit-bindgen`, `cxx`, `neon`, `rayon`), heavy local media tasks can run once in Rust and compile to both desktop sidecars and browser WASM.

**Where it fits in Previz:**
- **Desktop app (`desktop/`):** Move local cache indexing, thumbnail generation (the `image` crate, already on the hub, plus `rayon-rs/rayon`) and OAuth callback handling (`tauri-community/tauri-plugin-oauth`) into native Rust commands instead of doing everything inside the webview.
- **Shared core:** Use `bytecodealliance/wit-bindgen` to define typed interfaces shared by WASM (web) and native Rust (Tauri desktop).

**Tools in wave-speed2**
- Commercial-safe: `tauri-community/tauri-plugin-oauth` (MIT OR Apache-2.0), `tauri-apps/wry` (MIT OR Apache-2.0), `tauri-apps/tao` (Apache-2.0), `tauri-apps/muda` (MIT OR Apache-2.0), `tauri-apps/window-vibrancy` (MIT OR Apache-2.0), `tauri-apps/fix-path-env-rs` (Apache-2.0), `tauri-apps/tauri-action` (MIT), `tauri-apps/cargo-mobile2` (MIT OR Apache-2.0), `tauri-apps/create-tauri-app` (MIT OR Apache-2.0), `tauri-apps/awesome-tauri` (MIT), `tauri-apps/tauri-docs` (MIT), `bytecodealliance/wit-bindgen` (MIT OR Apache-2.0), `dtolnay/cxx` (MIT OR Apache-2.0), `neon-bindings/neon` (MIT OR Apache-2.0), `rayon-rs/rayon` (MIT OR Apache-2.0).
- Restricted (fetch-from-source): `crabnebula-dev/devtools` (MIT OR Apache-2.0 for instrumentation; PolyForm Noncommercial for the rest).

---

## 14. Fine-grained reactivity, React Compiler and navigation preload

**What it is:** Re-rendering an entire storyboard or timeline when one shot updates wastes frame budget. Atomic state (`jotai`, `valtio`, `legend-state`, `nanostores`) and automatic memoization (`react/compiler`) restrict updates to the single card or playhead that changed. Navigation speculation rules preload the next room before click.

**Where it fits in Previz:**
- **Storyboard and Infinitum:** Bind each shot card to an atomic store slice so generation progress updates do not re-render neighboring cards.
- **Room switching:** Pair hover prefetch with the Speculation Rules patterns in `WICG/nav-speculation` and route loaders in `remix-run/react-router`.

**Tools in wave-speed2**
- Commercial-safe: `react/compiler` (MIT), `legendapp/legend-state` (MIT), `pmndrs/jotai` (MIT), `pmndrs/valtio` (MIT), `nanostores/nanostores` (MIT), `solidjs/solid` (MIT), `QwikDev/qwik` (MIT), `developit/mitt` (MIT), `sindresorhus/emittery` (MIT), `remix-run/react-router` (MIT).
- Restricted (fetch-from-source): `WICG/nav-speculation` (Custom).

---

## 15. Progressive image previews and client-side transcoding

**What it is:** Instead of empty spinners while a 4K frame downloads or generates, store a tiny placeholder hash (BlurHash or ThumbHash, tens of bytes) alongside the shot record so cards paint on the first frame. Compress and resize frames in a worker with WASM codecs (`wasm-vips`, `jSquash`, `UPNG.js`) or on the server or edge (ipx, already on the hub).

**Where it fits in Previz:**
- **Storyboard, Keyframe and Director:** Store a ThumbHash (`evanw/thumbhash`) or BlurHash (`woltapp/blurhash`) on every shot row in the kept cache. Cards render a colored preview immediately on project open, then swap in the full frame. When a generation engine emits an interim step image, stream it over the job channel and decode off-thread with `jamsinclair/jSquash` or `kleisauke/wasm-vips`.

**Tools in wave-speed2**
- Commercial-safe: `evanw/thumbhash` (MIT), `woltapp/blurhash` (MIT), `kleisauke/wasm-vips` (MIT), `jamsinclair/jSquash` (Apache-2.0), `mozilla/mozjpeg` (BSD-3-Clause), `kornelski/cavif-rs` (BSD-3-Clause), `photopea/UPNG.js` (MIT), `101arrowz/fflate` (MIT), `nodeca/pako` (MIT), `MattiasBuelens/web-streams-polyfill` (MIT).
- Restricted (fetch-from-source): `whatwg/streams` (CC-BY-4.0), `calibreapp/image-actions` (GPL-3.0).

---

## 16. Edge caching, durable job queues and GPU schedulers

**What it is:** Video and image generation jobs take seconds to minutes, fail intermittently, and span multiple providers (fal.ai, Atlas Cloud, self-hosted ComfyUI). Durable workflow engines and edge queues handle retries, rate limits, fan-out across parallel scenes and webhook delivery without dropping jobs.

**Where it fits in Previz:**
- **Keyframe and Director generation pipeline:** Replace fire-and-forget edge calls with a durable queue: `temporalio/sdk-typescript` or `upstash/workflow-js` + `upstash/qstash-js` for serverless, or `riverqueue/river` directly on the existing Postgres database. Use `vercel/async-sema` to bound concurrent provider calls.
- **Edge cache:** `cloudflare/workerd`, `nitrojs/nitro` and `unjs/unstorage` cache signed asset metadata and thumbnails near the user.
- **Self-hosted GPU bursts:** `modal-labs/modal-client` and `runpod/runpod-python` for serverless GPU workers; `kubernetes-sigs/kueue` and `kai-scheduler/KAI-Scheduler` when running dedicated Kubernetes GPU pools.

**Tools in wave-speed2**
- Commercial-safe: `cloudflare/workerd` (Apache-2.0), `cloudflare/workers-rs` (Apache-2.0), `nitrojs/nitro` (MIT), `unjs/unstorage` (MIT), `h3js/h3` (MIT), `unjs/ofetch` (MIT), `upstash/qstash-js` (MIT), `upstash/workflow-js` (MIT), `temporalio/sdk-typescript` (MIT), `riverqueue/river` (MPL-2.0), `vercel/async-sema` (MIT), `modal-labs/modal-client` (Apache-2.0), `modal-labs/modal-examples` (MIT), `runpod/runpod-python` (MIT), `kubernetes-sigs/kueue` (Apache-2.0), `kai-scheduler/KAI-Scheduler` (Apache-2.0).

---

## 17. Profiling, trace analysis and PR size gates

**What it is:** Beyond Lighthouse CI and `size-limit`, PR-level compressed-size comments catch bundle growth during code review, and trace/flamegraph profilers pinpoint main-thread stalls and Node worker bottlenecks.

**Where it fits in Previz:**
- **CI:** Add `preactjs/compressed-size-action` on every pull request alongside the fixed `board-perf` job and `check-perf.mjs` bundle budgets.
- **Deep profiling:** Use `google/perfetto` for Chromium and WebGL/WebGPU frame traces, `mrdoob/stats.js` as a dev-only FPS overlay in CineForge, and `clinicjs/node-clinic` or `davidmarkclements/0x` on server and proxy routes.

**Tools in wave-speed2**
- Commercial-safe: `google/perfetto` (Apache-2.0), `clinicjs/node-clinic` (MIT), `davidmarkclements/0x` (MIT), `mrdoob/stats.js` (MIT), `preactjs/compressed-size-action` (MIT), `vitejs/vite-plugin-react` (MIT), `developit/microbundle` (MIT).

---

## 18. Mobile and iOS performance (`previz-pocket-cam`)

**What it is:** Whether `previz-pocket-cam` ships in Swift or React Native, the same rules apply: virtualized lists, fast local SQLite, off-thread image caching and structured concurrency so camera capture and shot review stay smooth.

**Where it fits in Previz:**
- **If Swift native:** `apple/swift-async-algorithms` for structured camera and upload streams, `pointfreeco/swift-sharing` for shared local state, `kean/Nuke` or `onevcat/Kingfisher` for disk/memory image caching, and `apple/swift-openapi-generator` for typed API clients.
- **If React Native:** `legendapp/legend-list` or `shopify/flash-list` for shot grids, `op-engineering/op-sqlite` for local projects, `margelo/react-native-worklets-core` for off-JS-thread frame work, and `TheWidlarzGroup/react-native-video` for playback.

**Tools in wave-speed2**
- Commercial-safe: `legendapp/legend-list` (MIT), `shopify/flash-list` (MIT), `op-engineering/op-sqlite` (MIT), `margelo/react-native-worklets-core` (MIT), `react-native-webview/react-native-webview` (MIT), `TheWidlarzGroup/react-native-video` (MIT), `apple/swift-async-algorithms` (Apache-2.0), `apple/swift-collections` (Apache-2.0), `apple/swift-algorithms` (Apache-2.0), `apple/swift-nio` (Apache-2.0), `apple/swift-openapi-generator` (Apache-2.0), `pointfreeco/swift-sharing` (MIT), `kean/Nuke` (MIT), `onevcat/Kingfisher` (MIT), `SDWebImage/SDWebImage` (MIT), `Alamofire/Alamofire` (MIT).

---

## What to build first for Previz

Ordered by impact on the gaps Studio found in commit `47f0b27`:

1. **Window Storyboard, add ThumbHash placeholders, and turn on PR perf gates.** Virtualize the Storyboard card grid (closing the biggest UI gap), store a tiny `evanw/thumbhash` string per shot so cards paint before images finish decoding, fix the `board-perf` CI job, and wire `check-perf.mjs` plus `preactjs/compressed-size-action` into PR checks.
2. **Open every room from the kept cache with hover prefetch and a local offline queue.** Extend `src/lib/kept/store.ts` to Storyboard, Keyframe and Director so room switches render from local storage immediately and refresh in the background; add consistent hover prefetch; stage `automerge/automerge-repo` or `yjs/y-indexeddb` for the offline edit queue and conflict-free board edits.
3. **Add interim generation previews and WebCodecs scrubbing to Keyframe and Director.** Check which fal.ai and Atlas Cloud endpoints return partial frames or progress ticks, push those over the job stream (backed by a durable queue like `riverqueue/river` on Postgres or `upstash/workflow-js`), and replace plain `<video>` scrubbing in Keyframe and Director with WebCodecs plus `gpac/mp4box.js` and `Vanilagy/mp4-muxer`.
