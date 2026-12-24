# 01 — Architecture

Static single-page app: **Vite + React 19 + TypeScript (strict) + Tailwind v4**, validated with
**zod**, tested with **Vitest + Testing Library**. Deployed as static files (Vercel), plus one
server functions for peer reviews and contact messages (`api/`, docs/09).

## Folder map

```
src/
  main.tsx              entry — mounts <App/>
  app/                  App shell, top-level state machine (scene: loading | exterior | boarding | cabin | transition | exiting)
  data/                 schema.ts (zod + inferred types), defaultData.ts (INITIAL_PORTFOLIO_DATA)
  storage/              storageService.ts + reviewsService.ts — the ONLY browser code that talks to the network / localStorage / files
  features/
    loader/             Monogram loading screen (Figma 01, 02a)
    hero/               White exterior hero + train (Figma 02, 02b); 2D fallback when no 3D
    world/              three.js world: Figma train shell (skin.ts), doors (train.ts), cabins (interior.ts), space (space.ts), camera (World.ts)
    cabin/              Cabin shell, glass card, per-car content renderers (Figma 03, 05–08)
    dock/               Car dock (tabs 01–07, prev/next) + HUD badge / Step Outside / audio
  edit-mode/            Owner Edit Mode — lazy-loaded chunk, never in the public bundle path
  components/ui/        Design-system primitives: GlassCard, Tag, Pill, Button, Toast, Modal
  lib/                  Small pure helpers (ids, reorder, clipboard, motion prefs)
  styles/index.css      Tailwind import + @theme tokens from Figma
api/reviews.js          Vercel function: files reviews as private GitHub issues, serves approved ones (plain JS; shares src/data/review.js)
api/messages.js         Vercel function: files contact messages as private GitHub issues (shares src/data/message.js); _inbox.js is their shared helper
public/assets/          Exported Figma art (train SVG, emblem)
tests/                  Vitest specs (unit + component); e2e lives in tests/e2e (Phase 6)
docs/                   This documentation set
.claude/skills/         Project skills (ui-ux-pro-max, figma-sync, storage-service, edit-mode-security)
```

## Module boundaries (enforced in review)

1. **UI never fetches.** Components receive `PortfolioData` via props/context. Only
   `src/storage/` touches `fetch`, `localStorage`, `Blob`/`FileReader`.
2. **storageService is swappable.** It exposes an interface (`loadPublic`, `loadForOwner`,
   `publish`, `saveDraft`, `loadDraft`, `clearDraft`, `exportJson`, `importJson`,
   `verifyCredentials`, `saveCredentials`, `clearCredentials`). A different backend = a new
   implementation of the same interface, no UI changes.
3. **Everything crossing a trust boundary is validated** with the zod schema: Gist JSON,
   imported files, localStorage drafts. Invalid data → fallback + a visible toast, never a crash.
4. **Public view purity.** `edit-mode/` is imported with `React.lazy` only after an entry
   trigger fires. With Edit Mode off, no admin DOM, buttons or placeholders exist.
5. **Features render from data only.** No portfolio copy is hardcoded in components; it all
   comes from `portfolio.json` (the hero headline included).

## Data flow

```
boot ─► storageService.loadPublic()
          ├─ GET gist raw URL ?t=<now> ──ok──► zod parse ──ok──► data
          └─ fail / not configured / invalid ───────────────────► INITIAL_PORTFOLIO_DATA (+ toast in edit mode)

edit mode ─► verifyCredentials(PAT, gistId)  GET api.github.com/gists/:id
           ─► loadForOwner() via API (bypasses raw CDN cache)
           ─► every change: saveDraft() → localStorage.portfolio_draft_data
           ─► Save & Publish: publish() PATCH api.github.com/gists/:id → toast
```

## Key decisions

| Decision | Why |
|---|---|
| Vite SPA, not Next.js | Nothing needs SSR; the only server code is one function. |
| zod at boundaries | Gist JSON is user-editable from anywhere; never trust its shape. |
| Raw Gist URL for visitors, API for owner | Raw URL has no API rate limit; API avoids the ~5 min raw CDN cache after publishing. |
| Edit Mode lazy chunk | Keeps visitor bundle small and the public DOM clean. |
| SVG train first, three.js later | Ship the design fast; the 3D upgrade is isolated in Phase 4. |
