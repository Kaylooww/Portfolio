# 00 — Overview

**Space Train Portfolio** — the personal portfolio of Kyle Angelo C. Castro (@Kaylooww),
3rd-year BS Information Technology student at Cebu Institute of Technology – University.

Visitors land on a white "architectural" hero with a hovering seven-car bullet train, click the
train to board, and ride through seven deep-space cabin cars — one per portfolio section:

| Car | Section | Figma frame |
|-----|---------|-------------|
| 01 | About Me | owner request, not in Figma |
| 02 | Education | `03 — Car 01 · Education` |
| 03 | Skills | `05 — Car 02 · Skills` |
| 04 | Projects | `06 — Car 03 · Projects` |
| 05 | Certifications & Awards | `07 — Car 04 · Certifications & Awards` |
| 06 | Contact Me | `08 — Car 05 · Contact Me` |
| 07 | Peer Reviews | owner request, not in Figma |

Two hard constraints shape everything:

1. **No database, and two server functions.** `api/reviews.js` takes peer reviews and `api/messages.js` contact messages (owner decision, docs/09); everything
   else is static. Content is one `portfolio.json` stored in a public GitHub Gist,
   with a hardcoded fallback so the site never renders blank (docs/02, docs/06).
2. **Owner-only Edit Mode** in the browser. Security comes from a GitHub token that only the owner
   holds — never from a password in the code (docs/04).

## Truth table (keep this current — it is the source of truth for "what exists")

| Capability | Status | Phase |
|---|---|---|
| Vite + React + TS + Tailwind scaffold, tokens, docs, skills | ✅ present | 0 |
| Schema + validation + default data + storageService (37 tests) | ✅ present | 1 |
| Static hero + five cabin cars rendered from data, dock navigation, axe-clean (48 tests) | ✅ present | 2 |
| Loader, KC emblem intro, hover float, boarding zoom, door transitions, step outside; ←/→/Esc, wheel to board (hero only), `#car-0N` deep links, reduced-motion path (54 tests) | ✅ present | 3 |
| three.js world (lazy chunk): Figma Shinkansen shell in 3D with the frame's camera and lens, KC docks on the door badge then sweeps to the front, boarding through the door, sliding bulkhead doors + aisle glide between cars, step outside back to the front view, live space; 2D Figma path kept for no-WebGL / reduced motion (59 tests) | ✅ present | 4 |
| Owner Edit Mode (lazy chunk): Ctrl/Cmd+Shift+E, `?edit=true`, triple-click footer year → auth modal (Verify & Unlock / Offline Preview); toolbar (publish, discard, export/import, Exit & Lock); editor drawer for every section with live preview; 500 ms draft autosave (77 tests) | ✅ present (real-Gist publish not yet tried) | 5 |
| `vercel.json` CSP + security + cache headers, meta/OG, favicon, robots, sitemap, dialog focus trap, Playwright journeys (3 pass), Lighthouse ≥ 91 a11y / 100 best practices / 100 SEO (78 tests) | ✅ present | 6 |
| Vercel deploy (`kylecastro.vercel.app`) | ✅ | 6 |
| Car 07 Peer Reviews: form with optional photo → private GitHub issue → shown once approved (label or Edit Mode → Reviews) | ✅ live | — |
| Car 01 About Me, Car 02 education timeline, Car 06 "Page the conductor" form → private GitHub issue (docs/09) | ✅ present | — |
| Real-Gist publish: Vercel env vars + docs/06 walkthrough | ⏳ owner action | 6 |

## Run it

```bash
npm install
npm run dev        # http://localhost:5173
npm test           # vitest
npm run build      # typecheck + production bundle in dist/
```

## Source documents

- Visual design: Figma "Kyle Castro — Space Train Portfolio" (docs/08).
- Behaviour/persistence: `owner-only-database-free-portfolio-edit-mode-spec.txt` (summarised in docs/02 and docs/04).
- Motion reference: the owner's three.js prototype `Kyle Angelo C. Castro — 3D Space Train Portfolio (4).html` (docs/03 §Motion).
