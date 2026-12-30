# Creative Studio Playbook — AIM Skills Hub

**URL:** https://pakkoideas.github.io/aim-skills-hub/playbooks/creative-studio.md  
**Scope:** Post-production, NLE editing, sizzle reels, trailers, filmmaking pre-production, music videos, color grading, VFX finishing, motion graphics, subtitles/dubbing, delivery QC, audio post, music production, and photo/key-art automation.  
**Applies to:** AIM Previz (all six rooms), AIM World agency/studio work, Unreal Engine and Godot game trailers/cinematics, iFIT fitness content, VFX finishing, and standalone audio/music projects.

## How AIM Agents Load Creative Skills

Do not load the entire catalog into context. Pick the task below, install the matching pack with one command, or query the on-demand router:

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/router.sh | sh
aim-skills-router search "<task>" --limit 8 --commercial-only
```

**License rule (strict):**
- **Commercial-safe** (MIT, Apache-2.0, BSD, ISC, MPL-2.0, CC0, Zlib): safe to install and ship in AIM client deliverables after checking the upstream LICENSE file.
- **Fetch-from-source / Restricted** (GPL, AGPL, LGPL, Non-Commercial, Custom, No license): install from source for local workstation tooling or study only; never bundle into closed or commercial AIM/PREVIZ software deliverables.

---

## Creative Loadout Packs (One-Command Installs)

| Pack | Focus | One-Command Install (swap `claude` for `codex` or `gemini`) |
| --- | --- | --- |
| `editing-nle` | Resolve, Premiere, Final Cut, Kdenlive, OpenTimelineIO, EDL/XML/AAF, silence cuts, transcript edits | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- editing-nle claude` |
| `sizzle-trailer` | Highlight detection, montage builders, scene boundary detection, social cutdowns, auto-reframe | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- sizzle-trailer claude` |
| `filmmaking-preprod` | Screenplay/Fountain, script breakdown, shot lists, storyboards, call sheets, lens planning | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- filmmaking-preprod claude` |
| `music-video` | Beat and onset detection, lyric sync, performance cuts, VJ, audio-reactive visuals | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- music-video claude` |
| `color-vfx-post` | OpenColorIO/ACES, 3D LUTs, Nuke/Natron/Fusion, rotoscoping, matting, stabilization, denoise, upscaling, frame interpolation | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- color-vfx-post claude` |
| `motion-titles` | After Effects ExtendScript, Remotion, Motion Canvas, Lottie, kinetic typography, lower thirds | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- motion-titles claude` |
| `captions-localization` | SRT/ASS/VTT, Whisper/forced alignment, karaoke captions, LLM translation, voice dubbing, lip-sync | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- captions-localization claude` |
| `delivery-qc` | FFmpeg transcoding, codecs, VMAF/SSIM QC, EBU R128 / LUFS loudness, Frame.io-style review and DAM | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- delivery-qc claude` |
| `audio-post` | Dialogue cleanup, denoise, de-reverb, stem separation, foley, SFX, TTS, spatial audio | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- audio-post claude` |
| `music-production` | Reaper/ReaScript, Ableton, Ardour, MIDI, synths, CLAP/VST plugins, mixing, mastering, scoring | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- music-production claude` |
| `photo-design` | Photoshop/UXP scripting, GIMP, Krita, RAW processing, PSD parsing, batch retouching | `curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh \| sh -s -- photo-design claude` |

---

## Task-by-Task Recipes

### 1. Cut a Sizzle Reel or Trailer
**Load:** `sizzle-trailer` + `editing-nle` + `motion-titles` + `audio-post`  
**Order of operations:**
1. **Ingest & scene detection:** Run shot-boundary / highlight detection to pull selects and build an EDL or OpenTimelineIO timeline.
2. **Rough assembly & pacing:** Trim dead air and build an escalating cut rhythm against a temp track.
3. **Title cards & kinetic beats:** Render supers and end cards via Remotion (`Remocn/remocn`, MIT) or Motion Canvas.
4. **Polish & social cutdowns:** Auto-reframe 16:9 selects to 9:16 and 1:1 with smart-crop tools, then check loudness (-14 LUFS web / -24 LKFS broadcast).
- **Commercial-safe picks:** `leandromoreira/ffmpeg-libav-tutorial` (BSD-3-Clause), `Remocn/remocn` (MIT), `bloc97/Anime4K` (MIT), `alchaincyf/huashu-art-motion` (MIT).
- **Restricted (workstation / fetch-from-source only):** GPL NLEs (Kdenlive, Shotcut) and Remotion commercial-tier usage beyond its free threshold.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- sizzle-trailer claude
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- motion-titles claude
```

### 2. Edit a Music Video
**Load:** `music-video` + `editing-nle` + `color-vfx-post` + `captions-localization`  
**Order of operations:**
1. **Beat & onset grid:** Extract BPM, downbeats, and transient markers from the master WAV.
2. **Performance sync & cutdowns:** Align multi-take performance clips to the beat grid and export an OTIO/FCPXML/Resolve timeline.
3. **Audio-reactive visuals & VFX:** Layer reactive visualizers (`karlstav/cava`, MIT) or shader passes, plus matting/upscaling (`XPixelGroup/BasicSR`, Apache-2.0).
4. **Lyric sync & grade:** Generate timed LRC/SRT lyric overlays and apply an ACES/OCIO film look LUT before final conform.
- **Commercial-safe picks:** `karlstav/cava` (MIT), `XPixelGroup/BasicSR` (Apache-2.0), `geeklee/srt-whiteboard-animation` (MIT).
- **Restricted (fetch-from-source):** `NVIDIA/vid2vid` (Non-Commercial), AGPL/GPL VJ hosts.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- music-video claude
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- color-vfx-post claude
```

### 3. Finish a Short Film or Commercial
**Load:** `filmmaking-preprod` + `editing-nle` + `color-vfx-post` + `audio-post` + `delivery-qc`  
**Order of operations:**
1. **Pre-production & breakdown:** Parse Fountain screenplays, build shot lists, character/prop breakdowns, and storyboards (`eternityspring/shuohao-skills`, Apache-2.0).
2. **Offline edit & conform:** Lock picture in Resolve/Premiere/OTIO, generate proxies for fast review, then conform back to camera originals.
3. **VFX & color grade:** Run OpenColorIO/ACES transforms, 3D LUTs, rotoscoping/matting, denoise, and super-resolution (`XPixelGroup/BasicSR`, Apache-2.0).
4. **Sound mix & final QC:** Clean dialogue, lay foley/SFX, mix to target LUFS, verify VMAF/codec compliance, and encode masters with FFmpeg.
- **Commercial-safe picks:** `eternityspring/shuohao-skills` (Apache-2.0), `XPixelGroup/BasicSR` (Apache-2.0), `leandromoreira/digital_video_introduction` (BSD-3-Clause).
- **Restricted (fetch-from-source):** GPL/AGPL compositors and non-commercial research weights.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- filmmaking-preprod claude
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- editing-nle claude
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- delivery-qc claude
```

### 4. Mix, Master, Clean Dialogue, and Score
**Load:** `audio-post` + `music-production`  
**Order of operations:**
1. **Stem separation & dialogue cleanup:** Isolate vocals/dialogue from noisy production audio, apply noise suppression and de-reverb.
2. **Foley, SFX & voice:** Generate or pull foley/SFX stems and temp VO/TTS reads.
3. **DAW automation & score:** Drive Reaper (ReaScript), Ableton, or MIDI/synth tools to build original cues and stems.
4. **Loudness & mastering:** Hit target integrated loudness (-14 LUFS streaming, -16 LUFS podcast, -24 LKFS broadcast) and true-peak ceiling (-1 dBTP).
- **Commercial-safe picks:** MIT/Apache-2.0 Rust `cargo` DSP crates, Web Audio/Node tools, `Osmantic/ODS` (Apache-2.0), Apache/MIT Hugging Face audio models.
- **Restricted (fetch-from-source):** `mozilla/TTS` (GPL-3.0), GPL DAWs (Ardour), AGPL plugins.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- audio-post claude
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- music-production claude
```

### 5. Subtitles, Localization, and Dubbing
**Load:** `captions-localization` + `audio-post`  
**Order of operations:**
1. **Transcribe & align:** Run Whisper / forced alignment for word-level timestamps in SRT/ASS/VTT.
2. **Translate & adapt:** Translate subtitle tracks while enforcing reading-speed and line-length limits.
3. **Burn-in or dub:** Render styled captions (`geeklee/srt-whiteboard-animation`, MIT) or generate localized voice dubs and lip-sync passes.
- **Commercial-safe picks:** `jdepoix/youtube-transcript-api` (MIT), `geeklee/srt-whiteboard-animation` (MIT), MIT/Apache Whisper wrappers.
- **Restricted (fetch-from-source):** `1c7/Translate-Subtitle-File` (No license stated), GPL subtitle editors.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- captions-localization claude
```

### 6. Key Art, Thumbnails, and Photo Retouching
**Load:** `photo-design` + `motion-titles`  
**Order of operations:**
1. **RAW develop & batch retouch:** Standardize exposure, color profiles, and resolution across stills.
2. **PSD/Photoshop automation:** Parse PSD layers (`layervault/psd.rb`, MIT) or drive Photoshop AI/UXP workflows (`zombieyang/sd-ppp`, BSD-3-Clause) for multi-aspect key art and thumbnails.
- **Commercial-safe picks:** `layervault/psd.rb` (MIT), `zombieyang/sd-ppp` (BSD-3-Clause), MIT/Apache npm Sharp/Canvas pipelines.
- **Restricted (fetch-from-source):** LGPL/GPL GIMP/Krita plugins.

```bash
curl -fsSL https://pakkoideas.github.io/aim-skills-hub/install.sh | sh -s -- photo-design claude
```

---

## Non-Previz AIM Project Loadouts

Creative packs pair directly with AIM's non-Previz engineering and production tracks:

- **Unreal Engine & Godot Game Trailers / Cinematics:** Pair `unreal-realistic-worlds` or `game-dev-engines` with `sizzle-trailer`, `color-vfx-post`, `audio-post`, and `delivery-qc` to capture Sequencer/Godot renders, cut reveal trailers, add foley/stings, grade in ACES, and deliver 4K60 YouTube/Steam masters.
- **iFIT Fitness & Branded Content:** Pair `editing-nle` + `captions-localization` + `sizzle-trailer` + `delivery-qc` for multi-camera workout edits, silence/pacing trims, multi-language subtitles/dubbing, vertical social cutdowns, and strict loudness/codec QC.
- **Standalone VFX & Lookdev Finishing:** Pair `3d-modeling-rigging` or `3d-blender` with `color-vfx-post` and `delivery-qc` for OCIO/ACES color pipelines, rotoscoping/matting, denoise/upscaling, and EXR-to-ProRes/H.265 delivery.
- **Standalone Audio, Podcasts & Music Scoring:** Pair `audio-post` + `music-production` + `captions-localization` for dialogue cleanup, stem separation, DAW automation, MIDI scoring, and transcript-driven edits.
