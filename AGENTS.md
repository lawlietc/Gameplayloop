# AGENTS.md

Project guidance for AI agents working in the **GameplayLoops** (`Gameplayloop`) repository.

## Project Overview

GameplayLoops is a bilingual (Chinese & English) static knowledge base for game designers, product managers, and indie developers, documenting structured Gameplay Loops (Core Loops and Meta Loops) as Git-as-CMS content rendered with Astro, React, React Flow, and Dagre.

Private planning docs and specs live locally under `Internal/` (tracked in a separate private repository and gitignored here).

## Agent skills

### Issue tracker

Issues and specs are tracked as local Markdown files under `Internal/specs/`. See `docs/agents/issue-tracker.md`.

### Triage labels

Uses the five canonical triage roles (`needs-triage`, `needs-info`, `ready-for-agent`, `ready-for-human`, `wontfix`). See `docs/agents/triage-labels.md`.

### Domain docs

Single-context layout (`CONTEXT.md` and `docs/adr/` at repo root, created lazily when needed). See `docs/agents/domain.md`.
