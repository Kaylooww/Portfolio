# AGENTS.md — working agreement for any coding agent

## Project in one paragraph
A database-free, single-page portfolio for Kyle Angelo C. Castro. The visitor boards a hovering
seven-car bullet train (white exterior hero) and moves through seven deep-space cabin cars
(About Me, Education, Skills, Projects, Certifications & Awards, Contact, Peer Reviews). Content is one `portfolio.json`
in a GitHub Gist with a hardcoded fallback. The owner edits it in-browser via a hidden Edit Mode
that publishes with their GitHub token.

## Map
- `docs/00_OVERVIEW.md` — what exists now (truth table)
- `docs/01_ARCHITECTURE.md` — folders, module boundaries, data flow
- `docs/02_DATA_SCHEMA.md` — `portfolio.json`
- `docs/03_DESIGN_SYSTEM.md` — tokens, type, components, motion (from Figma)
- `docs/04_EDIT_MODE_SECURITY.md` — threat model, token rules, CSP, error toasts
- `docs/05_PHASES_ROADMAP.md` — phases, tasks, acceptance criteria, status
- `docs/06_GIST_SETUP.md` — owner one-time setup
- `docs/07_TESTING.md` — test strategy
- `docs/08_FIGMA_REFERENCE.md` — Figma file + frame node ids
- `docs/09_REVIEWS_SETUP.md` — peer reviews: server function, private repo, approval

## Commands
```bash
npm run dev        # dev server
npm test           # vitest run
npm run build      # tsc --noEmit + vite build
npm run e2e        # Playwright journeys against the production build (uses installed Chrome)
```

## Definition of done (every change)
1. `npm test` and `npm run build` pass.
2. New logic has a test; storage/edit-mode changes test their error paths.
3. Docs touched by the change are updated (truth table, phase status, schema).
4. No secrets in the diff. No admin UI in the public DOM.

## Naming
- Components `PascalCase.tsx`, hooks `useThing.ts`, pure helpers `camelCase.ts`.
- One feature per folder under `src/features/`; shared primitives in `src/components/ui/`.
- Tests mirror the source path under `tests/` (`tests/storage/storageService.test.ts`).
