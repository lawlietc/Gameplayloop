# Contributing to GameplayLoops / 参与贡献指南

GameplayLoops welcomes contributions from game designers, product managers, and developers via two paths:

## 1. Non-Git Contribution (Recommended for Designers & PMs)

You do **not** need to know Git or JSON:
- **Submit a new game**: Open an Issue using the **Submit a Game Loop** template.
- **Verify an `unverified` entry or fix an error**: Open an Issue using the **Verify or Correct a Game** template, or submit a PR updating `verification: "verified"` and `verifiedBy` (your name & GitHub URL) in `content/games/<game-id>/data.json`.

## 2. Pull Request Contribution

1. Create or edit a folder under `content/games/<game-id>/` using kebab-case IDs:
   - `data.json`: language-agnostic structure conforming to `schemas/game.schema.json`.
   - `locales/zh.json` and/or `locales/en.json`: localized copy conforming to `schemas/locale.schema.json` with exact node/edge ID parity.
   - `notes.zh.md` / `notes.en.md` (optional): structured teardown notes.
   - `images/*.webp` (optional): cover ≤ 300 KB, node images ≤ 500 KB. Run `pnpm optimize:images` to convert/compress automatically.
2. Verify locally before opening a PR:
   ```bash
   pnpm validate:content
   pnpm typecheck
   pnpm test
   pnpm build
   ```
3. Keep Core Loops focused (typically 3–7 key nodes) and cite primary sources (official pages, wikis, playtest observations, or GDC/design teardowns).

## 3. Licensing / 贡献授权说明

By submitting a contribution to this repository, you agree that code contributions are licensed under **GNU AGPL-3.0** ([LICENSE](./LICENSE)) and game breakdown content under `content/games/` is licensed under **CC BY-NC-SA 4.0** ([CONTENT-LICENSE.md](./CONTENT-LICENSE.md)).
