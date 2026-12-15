# Issue tracker: Local Markdown (under `Internal/specs/`)

Issues and specs for this repo live as markdown files in `Internal/specs/`.

**This file is the single source of truth for where specs and tickets go.** Skill bodies shipped with this skill set contain `.scratch/` or `docs/specs/` examples; where they disagree with this file, **this file wins**. Ignore those examples.

## Conventions

- One feature per directory: `Internal/specs/<feature-slug>/`
- The spec is `Internal/specs/<feature-slug>/spec.md`
- Implementation issues are one file per ticket at `Internal/specs/<feature-slug>/issues/<NN>-<slug>.md`, numbered from `01`, never a single combined tickets file
- Triage state is recorded as a `Status:` line near the top of each issue file (see `triage-labels.md` for the role strings)
- Comments and conversation history append to the bottom of the file under a `## Comments` heading
- Anything else a skill drops next to a spec (acceptance notes, research write-ups) belongs in the same feature directory, not at the repo root

## When a skill says "publish to the issue tracker"

Create a new file under `Internal/specs/<feature-slug>/` (creating the directory if needed). Do not create `.scratch/`.

## When a skill says "fetch the relevant ticket"

Read the file at the referenced path. The user will normally pass the path or the issue number directly.

## Wayfinding operations

Used by `/wayfinder`. The **map** is a file with one **child** file per ticket.

- **Map**: `Internal/specs/<effort>/map.md` (the Notes / Decisions-so-far / Fog body).
- **Child ticket**: `Internal/specs/<effort>/issues/NN-<slug>.md`, numbered from `01`, with the question in the body. A `Type:` line records the ticket type (`research`/`prototype`/`grilling`/`task`); a `Status:` line records `claimed`/`resolved`.
- **Blocking**: a `Blocked by: NN, NN` line near the top. A ticket is unblocked when every file it lists is `resolved`.
- **Frontier**: scan `Internal/specs/<effort>/issues/` for files that are open, unblocked, and unclaimed; first by number wins.
- **Claim**: set `Status: claimed` and save before any work.
- **Resolve**: append the answer under an `## Answer` heading, set `Status: resolved`, then append a context pointer (gist + link) to the map's Decisions-so-far in `map.md`.
