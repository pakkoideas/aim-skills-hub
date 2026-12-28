# AIM Skills Hub

Dark-studio skill registry for AIM World / AIM Previz agents: Grok Bot teammates, OpenAI Codex, Claude Code, and Google Gemini 4 Neon.

## Machine-readable endpoints

- `/skills.json` — every verified tool, editing style, competitor sighting, license fence, and link-only reference
- `/llms.txt` — plain-text index, commercial-safe MIT / Apache-2.0 / BSD tools by category, hard license fences, and references
- `/AGENTS.md` — verbatim onboarding prompt for Codex, Claude Code, and Gemini Neon

## Updating the watchlist

`data/watchlist.md` is the source file. `data/ingested.json` records which numbered sections are already in the registry.

When a newer watchlist arrives:

1. Replace `data/watchlist.md` with the new file.
2. Run `npm run registry`.

The ingest step adds only section numbers that are not already listed in `data/ingested.json`. It does not rewrite earlier curated sections.

## Local

```bash
npm install
npm run registry
npm run dev
```

## Data rule

Star counts, URLs, licenses, and dates come only from the AIM watchlist and the editing styles library. Missing values stay empty. A later GitHub license check recorded in the watchlist overrides an earlier note.
