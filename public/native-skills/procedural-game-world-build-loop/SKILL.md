---
name: procedural-game-world-build-loop
description: "Run a procedural game or world build as a closed loop: lock a 5-part first prompt, store compact build instructions that generate the world on load, and polish with side-by-side broken-vs-reference screenshot diffs until a numeric quality gate or time box stops the loop. Use when starting a new game, level, or world from a brief, when rebuilding a scene to match a visual benchmark, or when iterating until it scores 9/10 against reference frames."
license: MIT
---

# Procedural Game & World Build Loop

Reusable AIM workflow for games and worlds. Do not open a blank editor and "see what happens." Lock the brief, store a compact generator, then iterate against screenshots until the stop condition fires.

## 5-part first prompt

Write this once, before any assets, blueprints, or code. Keep it short enough to paste as the first agent message of every loop.

1. **Genre / camera / 2D-or-3D.** Name the genre, the camera (top-down, isometric, third-person, first-person, side-scroller), and whether the world is 2D, 2.5D, or 3D.
2. **Player verbs.** List the verbs the player can actually do this loop (move, jump, shoot, build, dialogue, drive). If a verb is not listed, do not implement it.
3. **Visual benchmark with a numeric 9/10 target.** Attach or link 1–3 reference frames. State the bar as a number: the loop is not done until a side-by-side screenshot scores **9/10** against those frames (composition, silhouette, lighting, palette, readable scale).
4. **Allowed assets / blueprints.** Name the only sources that may enter the build (engine primitives, a listed pack, real floor plans, a measured survey, a specific tileset). Everything else is out of scope.
5. **Stop condition.** Pick one hard gate: a wall-clock loop time, or a quality gate (9/10 on the benchmark plus the verbs working). When it fires, stop. Do not start a new feature.

Paste the five parts as the first prompt. If any part is missing, ask for it before generating the world.

## Procedural build-instruction storage

Do not store a huge baked world. Store **compact build instructions** that generate the world on load.

- Encode layout as a seed, a grammar, a floor-plan JSON, or a short placement list (rooms, roads, spawn, cover, lights).
- Generate meshes, tiles, and props at load from those instructions plus the allowed asset list.
- Keep the instruction file the source of truth. Rebuild from it instead of hand-editing a sprawling scene.
- Real floor plans and surveys become instruction data (walls, openings, heights), not screenshots glued on geometry.

On each loop, load instructions → generate → play the verbs → screenshot.

## Screenshot-diff polish loop

1. Capture the current view with the same camera as the reference (FOV, height, framing).
2. Put **broken** (current) and **reference** side by side.
3. Diff only what the 9/10 bar named: silhouette, lighting direction, palette, scale, clutter.
4. Change the **instructions** (or a shader/material they instance), not a one-off object in a baked scene.
5. Rebuild on load, recapture, score. Repeat until the stop condition.

If the score is below 9/10 and time remains, fix the largest visual miss. If time or the quality gate hits, ship the instruction file and the last screenshot pair. Do not expand verbs or asset sources mid-loop.
