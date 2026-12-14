# 05 — Phases & roadmap

Work proceeds **one phase at a time**. A phase is done only when its acceptance list is green,
`npm test` and `npm run build` pass, and docs/00's truth table is updated.

| Phase | Name | Status |
|---|---|---|
| 0 | Scaffold | ✅ done |
| 1 | Data layer | ✅ done |
| 2 | Design tokens + static cars | ✅ done |
| 3 | Navigation + motion | ⏳ next |
| 4 | 3D hero (optional) | ⏳ |
| 5 | Owner Edit Mode | ⏳ |
| 6 | Ship | ⏳ |

---

## Phase 0 — Scaffold ✅

- Vite + React 19 + TS strict + Tailwind v4 + Vitest + zod installed.
- Figma tokens in `src/styles/index.css`; folder map per docs/01.
- Docs 00–08, `CLAUDE.md`, `AGENTS.md`, project skills in `.claude/skills/`.
- **Accept:** `npm test` passes (1 smoke test), `npm run build` passes.

## Phase 1 — Data layer ✅

- `src/data/schema.ts`: zod schema per docs/02 (`PortfolioSchema`, `type PortfolioData`), safe URL refinement.
- `src/data/defaultData.ts`: `INITIAL_PORTFOLIO_DATA` with all Figma content (6 projects, 2 certifications…).
- `src/storage/storageService.ts`: interface + Gist implementation (docs/01 §Module boundaries).
- `src/storage/useStoredPortfolio.ts`: hook → `{ data, status, error }` for the app.
- **Tests:** schema accepts default data, rejects `javascript:` URLs; loadPublic → fallback on 404/network/invalid JSON (mock `fetch`); draft round-trip; export/import round-trip.
- **Accept:** no UI change; all storage paths covered by tests.

## Phase 2 — Design tokens + static cars ✅

- Self-host fonts (`@fontsource/space-grotesk`, `inter`, `jetbrains-mono`).
- Primitives: `GlassCard`, `TagList`, `ExternalLink`, inline icons. (`Toast`/`Modal` move to Phase 5, the first phase that needs them.)
- Export the hero train, cabin interior and bulkhead door from Figma as SVG → `public/assets/` (skill: `figma-sync`).
- `features/hero` (Figma 02), `features/cabin` shell + five car renderers (Figma 03, 05–08), `features/dock` (CarDock, HUD).
- Plain state navigation (no animation yet): hero → click → Car 01; dock switches cars.
- **Accept:** each car visually matches its Figma frame at 1440×900; mobile layout (≤ 768 px) stacks cards and turns the dock into a scrollable pill row; axe has no serious violations.

## Phase 3 — Navigation + motion

- Scene state machine in `app/` (loading → exterior → boarding → cabin ⇄ transition → exiting).
- Implement every row of docs/03 §Motion with CSS transforms/transitions (one transform per zoom container).
- Keyboard: ←/→ cars, Esc step outside; wheel with 500 ms cooldown; URL hash `#car-03` deep links.
- `prefers-reduced-motion` path.
- **Accept:** timings match docs/03 within ±100 ms; no layout shift; 60 fps on mid laptop (Performance panel).

## Phase 4 — 3D hero (optional)

- Port the owner's three.js prototype train into `features/hero/Train3D` (lazy-loaded, hero only).
- Keep the SVG as fallback for no-WebGL and reduced-motion.
- **Accept:** hero bundle chunk ≤ 200 KB gzip; Lighthouse performance ≥ 85 on mobile.

## Phase 5 — Owner Edit Mode

- Triggers, auth modal, toolbar, credential storage — exactly per docs/04.
- Lazy `edit-mode/` chunk; public DOM purity test (no admin elements when off).
- Editors: profile drawer (+ socials), skills (add/remove category, `+ Add Skill` pill, `×` remove), projects (`+ Add New Project` card, Edit/Duplicate/Move ←/→/Delete-with-confirm, modal with live image preview), education & certifications (same pattern), experience (add/edit/reorder ↑/↓/delete, bullet highlights).
- Draft autosave to `portfolio_draft_data` (debounced 500 ms); Discard; Export/Import.
- Save & Publish → `PATCH /gists/:id` with `files["portfolio.json"].content`.
- **Tests:** every toast case in docs/04; purity test; reorder/duplicate pure functions.
- **Accept:** publish from a real token updates the live site (raw URL) within the CDN window; wrong token → 401 toast, nothing saved remotely.

## Phase 6 — Ship

- `vercel.json` with CSP + security headers (docs/04), cache headers for assets.
- Meta/OG tags, favicon (KC emblem), `robots.txt`, sitemap.
- Playwright e2e: board → visit all cars → step outside; edit-mode offline preview → export.
- Accessibility pass (focus order, modal focus trap, dock `aria-current`), Lighthouse ≥ 90 a11y/SEO/best-practices.
- **Accept:** deployed to `kyleangelocastro.vercel.app`; docs/06 walkthrough verified end to end.
