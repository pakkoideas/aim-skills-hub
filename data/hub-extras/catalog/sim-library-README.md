# Previz Sim Studio: simulation library and control model

This folder holds the simulation library for the Previz Sim Studio and the rules for controlling it. It goes with the Sim Studio brief at /workspace/previz-field/handoffs/previz-sim-studio-brief.md.

Files:

- sim-library.json: 353 sim types in 14 categories, plus the solver list, reference tools and a material list.
- sim-type.schema.json: JSON Schema (draft 2020-12) for sim types that users build themselves. Custom types load like built-in ones.
- README.md: this file.

## What is in the library

| Category | Types |
|---|---|
| Liquids | 45 |
| Gases and fire | 36 |
| Soft bodies and cloth | 34 |
| Particles, crowds and energy effects | 31 |
| Weather and environment | 30 |
| Destruction | 29 |
| Granular and MPM | 27 |
| Rigid bodies and mechanical | 23 |
| Micro and abstract | 21 |
| Food and product | 19 |
| Industrial and sport | 18 |
| Human and creature | 17 |
| Underwater | 12 |
| Space | 11 |
| Total | 353 |

Each entry has an id, name, category, solver family, one-line description, a browser preview solver, a full-bake solver, whether the Houdini bridge can run it, a renderer hint, how it touches the plate, 3 to 6 controls with plain labels, at least 3 named presets, linked types and a difficulty (easy, medium or hard to look real). Some entries also name a material from the material list, default layers, or a reference tool.

Variants of one phenomenon are presets, not separate types. For example, drizzle is a preset of Rain, and motor oil is a preset of Oil.

Explosions, bullet hits, flamethrowers and blood are film effects only. Blood entries stay within normal film ratings.

## Solvers

solver_preview and solver_bake are AIM Skills Hub catalog ids. The solvers list in sim-library.json gives each one's repo, license and hub license tier. All were checked against the local hub catalog (19,965 skills) on Dec 29, 2026.

Preview solvers, all running in the browser:

- three.quarks: particles such as dust, sparks, rain, snow and steam.
- joltphysics.js: rigid bodies, debris, destruction, crowds, vehicles.
- TsubuNova: real-time preview and stylized path for magic, energy, sparks, impacts, portals, projectiles, hit effects, explosions, fireworks, confetti and particle dissolves. It is an offline browser 3D VFX editor with layered projects, timing to sound, MCP for Codex and Claude, and export to Unreal Engine, Unity, Godot and PNG flipbooks.
- Intertidal, jeantimex/fluid, WebGPU-Ocean and water-shader-lab: water, splashes, thick liquids and wet surfaces.
- WebGL-Fluid-Simulation: 2D smoke and ink previews.
- holocloth: cloth and garments.
- TypeGPU: WebGPU compute previews for hair, fur, flocks, footprints, growth and erosion.
- GameDev-AI: shockwave, heat distortion and aurora shaders.

Bake solvers: NVIDIA Warp, Taichi Elements, Jolt Physics, SPlisHSPlasH, Physika engine, FLIPViscosity3D, PhysX, Velvet (XPBD cloth), Newton, fluid-engine-dev and Project Chrono.

reference_tool, when present, is a Godot, Unity, Unreal or skill reference from the hub for the same look, such as godot-snow-mud-ground for footprints or kvantwig for hair. It is not the browser preview.

Physika is marked fetch from source on the hub because its Blender add-on is GPL. Use the engine and CLI, and don't bundle the add-on. Houdini runs only through fxhoudinimcp when the studio has a license, and it is never required. Entries with houdini_bridge true can also be sent to Houdini.

## Universal controls

Every sim shows the same ten sliders at the top. Each sim type also shows its own 3 to 6 controls, such as Thickness, Stickiness or Breakup. The universal sliders move the matching settings underneath, so a director learns one set of controls and can use it on any sim.

| Slider | Plain meaning | Range and unit |
|---|---|---|
| Scale | How big the effect is in the real scene | 0.1 to 10 times, shown in metres |
| Speed / Time | How fast the sim plays, including slow motion | 0.1 to 4 times, or frames per second |
| Amount | How much material, how many particles or objects | 0 to 10 times |
| Wind | Strength and direction of wind or current | 0 to 80 m/s, direction 0 to 360 degrees |
| Gravity | Pull downward, or none for space | -20 to 20 m/s2, default -9.81 |
| Detail / Quality | Preview detail versus full bake detail | Preview, Medium, Full |
| Randomness / Seed | How varied the result is, and the seed that repeats it | 0 to 1, plus a seed number |
| Interaction strength | How strongly the sim pushes, wets, breaks or marks the plate scene | 0 to 1 |
| Color / Look | Color, density, glow, gloss and opacity | per look |
| Lifespan | How long particles, foam, smoke or marks last | seconds |

### How the universal sliders map to solver settings

| Family | Scale | Speed / Time | Amount | Wind | Gravity | Detail / Quality | Interaction strength | Lifespan |
|---|---|---|---|---|---|---|---|---|
| Liquids (FLIP, SPH, PIC/APIC) | domain size and particle radius in metres | time scale, substeps per frame | emitter rate and source volume | surface wind and drag on spray | gravity vector | particles per metre, grid resolution | coupling force on floaters, wet map strength | spray and foam particle life |
| Thick liquids (viscous) | same as liquids | same as liquids | same as liquids | usually off | gravity vector | same as liquids | stickiness to surfaces | drip life |
| Smoke, fire, steam, fog (volumes) | source size and voxel size | time scale, buoyancy scale | source density and fuel | wind field strength and direction | buoyancy from gravity | voxel size, VDB resolution | heat and force pushed onto cloth and objects | dissipation rate |
| Granular and MPM (sand, snow, mud) | grain size and domain | time scale | particle count and source volume | wind on loose surface grains | gravity vector | particles per cell | push on objects, footprint depth | dust kicked up life |
| Destruction and rigid bodies | object size and piece size | time scale | piece count | wind on light debris | gravity vector | fracture pieces, solver iterations | impact force, debris push | dust life |
| Cloth, garments, rope | cloth size and thickness | time scale | n/a, or layer count | wind force and turbulence | gravity vector | mesh resolution, constraint iterations | collision push from actors and objects | n/a |
| Hair and fur | strand length | time scale | strand count | wind force | gravity and strand weight | guide strands, segments per strand | collision with body and cloth | n/a |
| Particles and energy effects | effect size | playback speed | particle count | wind and turbulence | gravity on particles | particle count, texture size | light cast on the plate | particle life |
| Crowds, flocks, traffic | agent size | movement speed | agent count | wind on loose items | gravity | agent count, animation detail | avoidance strength | n/a |
| Weather | area covered | time scale | precipitation rate | wind strength and direction | gravity and terminal speed | particle count | wetness and build-up on surfaces | drop and flake life |
| Growth, erosion, ice | area and feature size | growth speed | coverage | wind on loose material | slope effect | grid resolution | n/a | n/a |

Randomness / Seed sets the solver seed and the spread of starting positions. The same seed and settings must rebake to the same cache, as the Sim Studio brief requires. Color / Look changes render and comp settings only, so it never needs a rebake.

## Direct control

Directors should be able to set up a sim by touching the shot, without opening solver settings.

- Drag emitters. Drag the source of the effect onto the plate or into the 3D view. The emitter snaps to the rebuilt ground or to a tracked plate object and follows it.
- Paint where it sticks or wets. Brush on the rebuilt surfaces to mark where liquid sticks, where ground gets wet, where snow holds prints, or where fire starts.
- Draw wind paths. Draw a curve in the view to set where wind or current goes. The curve sets direction, and its width sets strength.
- Keyframe by talking. Say "make the splash hit two frames later" or "less smoke on the left after the door opens". The agent changes only those settings, reruns the preview, and saves the request next to the change.
- Scrub the timeline to see the cached result at any frame.

## Preset browser

- The browser shows every built-in type and every saved custom type, grouped by category, with search by plain words such as "thick pour" or "wall breaking".
- Each preset has a live thumbnail: a short looping preview of that preset, rendered at low detail over a neutral scene or over the current plate.
- Picking a preset loads its control values and shows the plan in plain words before anything runs.
- TsubuNova's model applies here: a preset breaks apart into editable layers. Opening a layered preset shows its layers, and each layer can be changed, muted or reused in another effect.

## Describe it, and match a reference

- Describe it: the user writes or says the shot, for example "the wave hits the pier and sprays the camera". The agent picks the sim type and preset, places emitters on the rebuilt scene, and shows the plan before running it.
- Match this reference clip: the user drops a clip of the effect they want. The studio estimates timing, scale, speed and direction from the clip and sets the controls to match. The reference is used for motion only, not its pixels. Reference and sim play side by side.

## Undo

Every change is an undoable edit in the Shot Bible, whether it came from a slider, a drag, a painted map, a preset or a spoken request. Each edit keeps its time, who made it and the request text. Undo and redo work the same on Web, Desktop and iOS Pocket.

## iOS Pocket

Pocket shows the same ten universal sliders as large touch controls, plus the type's own controls. Users can pick a preset from the browser, describe the shot by voice, drag emitters on the plate, and review previews and dailies. Full bakes run on Desktop or a cloud GPU, and Pocket gets the compressed preview.

## Build your own

Users can build their own sims accurately, not only pick presets. A custom sim is saved in the format of sim-type.schema.json and loads in the preset browser like a built-in type.

### a. Start from a type or blank, and combine layers

- Start from any library type with one of its presets, or start blank.
- Add layers to combine types into one effect. For example, a lava flow with smoke, rising embers and a scorched ground mark is four layers: lava (primary), smoke (secondary), embers (emission) and ground mark (interaction).
- Link emitters between layers. A link makes one layer drive another: the smoke emitter follows the lava surface, embers spawn where the lava is hottest, and the ground mark records where lava touched. Links can set emitter position, emitter rate, collision, temperature, wet maps, velocity fields, timing or break events, with a strength and a delay.
- Each layer keeps its own solver, material, seed, timing and output passes, and can be muted on its own.
- TsubuNova's layered-preset model is the reference for this: its presets break apart into editable layers, layers can be timed to sound, and projects export to Unreal Engine, Unity, Godot or PNG flipbooks. Use TsubuNova for layered stylized effects such as magic, energy, sparks, impacts and portals.

### b. Physical material inputs in real units

Advanced users can enter physical values directly, all in metres, seconds and kilograms:

| Input | Unit | Used by |
|---|---|---|
| Density | kg/m3 | liquids, granular, rigid bodies, cloth weight |
| Viscosity | Pa.s | liquids and thick liquids |
| Surface tension | N/m | liquids, drops, bubbles |
| Temperature | degrees C | lava, molten metal, melting, ice, steam, fire |
| Friction | coefficient | rigid bodies, granular, cloth contact |
| Elasticity | bounce 0 to 1, or Young's modulus in Pa | rigid bodies, soft bodies, cloth stretch |
| Tear strength | N, or as stated by the test | cloth, rope, soft bodies |

The material list in sim-library.json gives starting values for the "match a real material" picker, such as honey at 20 C, motor oil SAE 30, olive oil, milk, glycerol, dry sand, wet sand and snow. Each value says where it came from. Values marked "reference table" were read from the named source. Values marked "typical range" were not checked against a source in this pass and should be confirmed before a measured match. Solvers may scale or clamp values for stability, so the picker sets the physical starting point and the validation step checks the result.

The picker also maps a material to plain controls. For example, picking honey raises Thickness and Stickiness, and picking wet sand raises pile steepness and Stickiness.

### c. Describe it or show a reference

The user can describe the custom sim in words or drop a reference clip. The agent drafts the setup: layers, links, materials, emitters and controls. It shows the draft in plain words, and the user tweaks it with the sliders and direct controls. The draft is saved as version 1 of the custom type only when the user saves it.

### d. Optional node graph

Advanced users can open a node graph of the same setup. Nodes cover sources, emitters, colliders, forces, solvers, materials, merges, filters, meshing, caches, rendering and outputs. Any node input can be exposed as a slider, and the simple sliders stay on top of the graph. Changes in the graph and on the sliders are the same edits, so undo works across both.

### e. Validation

Before a custom sim is saved as approved or sent to a bake, the studio runs four checks and writes the results in plain words with frame numbers and suggested fixes:

1. Scale and unit check: the scene is in metres, the effect size matches known objects in the plate, and material values are in the listed units.
2. Timestep and stability check: the timestep is small enough for the speed and size of the sim, and the preview shows no exploding particles, jitter or sudden jumps.
3. Reference comparison: a side-by-side against a reference clip or a measured behavior, such as pour rate in litres per second or fall time in seconds. The check reports the measured values for both.
4. Physics check from the Sim Studio brief: interpenetration with plate objects, scale errors, floating objects, light mismatch, sliding contacts and flicker, checked at the start, middle and end frames.

### f. Save, version and share

- Save the custom sim as a preset in the user's library or the studio library.
- Every save makes a new version. Older versions stay available, and a shot keeps the version it used.
- Custom presets can be shared across projects, with a scope of user, project or studio.
- Each version keeps its provenance: who made it, when, on which surface, what it was based on, the describe-it text or reference clip, the edit history, solvers with versions and licenses, and the seed.

## Loading the library

Once published, agents load the library from the hub at /catalog/sim-library.json and the schema at /catalog/sim-type.schema.json. Don't load the whole file into context. Read the category list first, then the entries for the category the shot needs.
