# Previz film stock and look library

Built Dec 29, 2026 by PREVIZ FIELD after Pakko shared River Road Labs' "10 film stock looks you can paste into any image or video model" post and asked for "a ton like this" for Previz. The library has 166 looks. None of River Road Labs' cards, wording or hex values were copied; every palette and prompt here was written for Previz.

Files in this folder:

- film-looks.json: the library. 166 looks in 13 categories, with a sources list per stock family.
- README.md: this file.

## What's in it

| Category | Looks |
|---|---|
| Kodak motion picture | 6 |
| Kodak still color | 12 |
| Kodak black and white | 7 |
| Fujifilm | 14 |
| Ilford black and white | 9 |
| CineStill | 4 |
| Polaroid and instant film | 10 |
| Lomo and Lomography | 12 |
| Agfa, Orwo and other European stocks | 13 |
| Gauges and formats (Super 8, 16mm, 65mm, medium format) | 14 |
| Process looks | 24 |
| Era and genre looks | 21 |
| Cinematographer-style looks (technical descriptions) | 20 |
| Total | 166 |

Each look has:

- id, name, category, family, format, era and color balance (daylight, tungsten, panchromatic and so on).
- characteristics: grain, contrast, saturation, halation, skin tone rendering, shadow and highlight color bias.
- description and best uses (portraits, night streets, travel, product and so on).
- palette: 5 hex colors, marked palette_basis "designed".
- prompt.image and prompt.video: words to add to the prompt. The video version adds consistency across frames, plus gate weave and flicker for Super 8, 16mm and silent-era looks.
- negative_prompt.
- grade: ASC CDL slope, offset, power and saturation, a monochrome flag, grain size and strength, halation on or off with strength and tint, and notes for looks that need more than CDL (channel swaps, frames, tape artifacts).

## Honesty notes

- Stock characteristics are summarized from manufacturer product pages and technical data where those could be read (Kodak motion picture and still film pages, the Kodak Verita 200D technical data, Fujifilm professional film pages, CineStill product pages), or from reference sources such as Wikipedia for discontinued stocks and historic processes. Each family lists its sources in the "sources" array.
- Where a source doesn't state a trait, such as a shadow color bias, the entry gives a common description. Treat those as guidance, not measurements.
- Palettes are designed suggestions for pickers and prompt cards. They were not measured from film scans.
- Grade values are designed starting points derived from each look's described contrast, saturation and color bias. They are not measured film transforms. For measured emulation, use the spectral tools in the film-color-looks hub wave, keeping to their licenses.
- Kodak's current still-film site lists EKTACOLOR PRO 160/400/800 and EKTAPAN 100/400/P3200. The Portra and T-Max entries keep the familiar names and note the current listing in their descriptions.
- Cinematographer-style looks describe lighting and grading technique only. They don't name people.
- Stock and brand names (Kodak, Fujifilm, CineStill, Polaroid, Lomography and others) are used only to describe the look being emulated.

## How Previz uses it

### Look picker in Storyboard and Keyframe

- A "Look" button opens the library grouped by category, with the 5-color palette as the swatch and best-use tags for filtering (portraits, night streets, travel, product).
- Picking a look appends prompt.image to the image prompt and prompt.negative to the negative prompt, and stores the look id with the board or frame so later rooms can reuse it.
- Search matches name, stock family, era and best use, so "night" finds CineStill 800T, Vision3 500T, sodium street and neon night.

### Grade and grain on video in CineForge and Director

- When a clip is generated or imported, the room applies the stored look's grade: CDL slope, offset, power and saturation, then animated grain at the listed size and strength, then halation if enabled.
- The video prompt uses prompt.video, so the model aims for the look before the grade is applied. The grade then makes shots match across a sequence.
- Grain is applied after the grade and animated per frame. Halation is a blurred, tinted glow on highlights above a threshold.
- Looks that need more than CDL (sepia, cyanotype, infrared, solarization, VHS, instant frames) carry notes in grade.notes for the extra step.

### Match a reference still

- The user drops a reference frame. Previz compares its color distribution with each look's palette and grade result, and ranks the closest looks.
- The top matches are shown with their palettes. The user can pick one, or ask for a custom look fitted to the reference, which is saved as a custom look.
- Open tools for this are in the film-color-looks hub wave, such as reference-match, lut-match and 3dlut-creator.

### Mixing looks

- Two looks can be mixed with a weight from 0 to 1. CDL values, saturation and grain strength are blended linearly, and halation is on if either look has it, at the blended strength.
- Prompt words from both looks are combined, with duplicates removed.
- Example: Portra 400 at 0.7 mixed with 16mm Vision3 at 0.3 gives portrait color with more visible grain.

### Custom looks

- Users can save a look from the current grade, from a mixed look, or from a reference match.
- Custom looks use the same fields as built-in looks, with category "custom", and appear in the picker under "My looks".
- Custom looks can be exported and imported as JSON.

## Hub staging

- Staged copy: /workspace/previz-field/intel/waves/hub-extras/catalog/film-looks.json
- Publish at public/catalog/film-looks.json, link it from AGENTS.md and llms.txt, and optionally add a get_film_look MCP tool that takes a look id or search words and returns the entry with prompts, palette and grade.
- Don't count it as skills.
- Open tools: /workspace/previz-field/intel/waves/wave-film-looks-1.json (pack film-color-looks).
