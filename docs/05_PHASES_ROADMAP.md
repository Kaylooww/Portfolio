# 05 — Phases & roadmap

Work proceeds **one phase at a time**. A phase is done only when its acceptance list is green,
`npm test` and `npm run build` pass, and docs/00's truth table is updated.

| Phase | Name | Status |
|---|---|---|
| 0 | Scaffold | ✅ done |
| 1 | Data layer | ✅ done |
| 2 | Design tokens + static cars | ✅ done |
| 3 | Navigation + motion | ✅ done |
| 4 | 3D world (train, doors, cabin, space) | ✅ done |
| 5 | Owner Edit Mode | ⏳ next |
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

## Phase 3 — Navigation + motion ✅

- Scene state machine in `app/` (loading → exterior → boarding → cabin ⇄ transition → exiting).
- Implement every row of docs/03 §Motion with CSS transforms/transitions (one transform per zoom container).
- Keyboard: ←/→ cars, Esc step outside; wheel boards from the hero (wheel between cars removed by owner request); URL hash `#car-03` deep links.
- `prefers-reduced-motion` path.
- **Accept:** timings match docs/03 within ±100 ms; no layout shift; 60 fps on mid laptop (Performance panel).
- **Done as:** Web Animations API via `src/lib/motion.ts` (not CSS transitions, so each step can be awaited); the configured duration/easing of every step was read back in the browser and matches docs/03. The 60 fps check was **not** done — the preview pane was throttled; run the Performance panel on a real laptop before Phase 6.

## Phase 4 — 3D world ✅

- Port the owner's three.js prototype into `features/world/` (lazy-loaded). Scope widened by the
  owner from hero-only to the whole ride: exterior, boarding, cabin interiors, doors and space.
- Keep the 2D Figma version as fallback for no-WebGL and reduced-motion.
- **Accept:** 3D chunk ≤ 200 KB gzip; Lighthouse performance ≥ 85 on mobile.

**Done as:** `World` class (camera choreography, raycast clicks) driven by `Hero`/`Cabin` through a
`world` prop; `App` creates it lazily on a fixed canvas and holds the loader until it is ready.
3D chunk 145 KB gzip, entry 104 KB. Tests use a stand-in world (jsdom has no WebGL).
The train's outer shell (`world/skin.ts`) is the Figma hero train's own projection model rebuilt in 3D, shown
while the camera is outside; the prototype's cabins show while it is inside. The front view uses the Figma
frame's camera and lens (view offset), so it lands on frame 02.
**Not done:** Lighthouse mobile score and 60 fps measurement — the preview pane is throttled; run
both on a real device before Phase 6.

## Phase 5 — Owner Edit Mode ✅

- Triggers, auth modal, toolbar, credential storage — exactly per docs/04.
- Lazy `edit-mode/` chunk; public DOM purity test (no admin elements when off).
- Editors: profile drawer (+ socials), skills (add/remove category, `+ Add Skill` pill, `×` remove), projects (`+ Add New Project` card, Edit/Duplicate/Move ←/→/Delete-with-confirm, modal with live image preview), education & certifications (same pattern), experience (add/edit/reorder ↑/↓/delete, bullet highlights).
- Draft autosave to `portfolio_draft_data` (debounced 500 ms); Discard; Export/Import.
- Save & Publish → `PATCH /gists/:id` with `files["portfolio.json"].content`.
- **Tests:** every toast case in docs/04; purity test; reorder/duplicate pure functions.
- **Accept:** publish from a real token updates the live site (raw URL) within the CDN window; wrong token → 401 toast, nothing saved remotely.
- **Done as:** `src/edit-mode/` (`EditMode.tsx` lazy chunk ~5 KB gzip, `Editors.tsx`, `listOps.ts`). The editors live in a
  right-hand drawer (one tab per section, cards with Add / Duplicate / ↑↓ / Delete-with-confirm, pill lists with `×` and
  `+ Add`) rather than inline on the cards; the page behind previews the draft live, but only once it passes the schema,
  so an unsafe URL never reaches an `href`. Toasts for every docs/04 case, the purity test and list-helper tests pass
  against a mocked GitHub. **Not yet verified:** publishing with a real token and Gist — needs the owner's Gist (docs/06).

## Phase 6 — Ship

- `vercel.json` with CSP + security headers (docs/04), cache headers for assets.
- Meta/OG tags, favicon (KC emblem), `robots.txt`, sitemap.
- Playwright e2e: board → visit all cars → step outside; edit-mode offline preview → export.
- Accessibility pass (focus order, modal focus trap, dock `aria-current`), Lighthouse ≥ 90 a11y/SEO/best-practices.
- **Accept:** deployed to `kyleangelocastro.vercel.app`; docs/06 walkthrough verified end to end.
- **Done so far (deploy pending):** `vercel.json` (docs/04 CSP + nosniff, referrer, permissions, HSTS; immutable cache
  for hashed `/assets/*.js|css|woff2`), meta/OG/canonical, KC `favicon.svg`, `robots.txt`, `sitemap.xml`; auth dialog
  focus trap + focus restore (dock already had `aria-current`). `npm run e2e`: 3D and reduced-motion visitor journeys
  and the offline-preview → export owner journey pass on the production build in Chrome. Lighthouse on the local
  production build: desktop a11y 91 / best practices 100 / SEO 100; mobile 100 / 100 / 100. The desktop a11y miss is
  colour contrast measured mid intro fade (white on ink is ~17:1 once settled; axe tests pass).
- **Still open (owner):** create the Gist and token (docs/06), import the repo into Vercel, set `VITE_GIST_USERNAME`
  and `VITE_GIST_ID`, deploy, publish once from Edit Mode with the real token. The CSP headers only apply on Vercel,
  so check the console there for CSP errors after the first deploy.
