# 07 — Testing strategy

| Layer | Tool | Where | What |
|---|---|---|---|
| Unit | Vitest | `tests/**/*.test.ts` | schema, storageService (fetch/localStorage mocked), pure helpers (reorder, ids) |
| Component | Vitest + Testing Library (jsdom) | `tests/**/*.test.tsx` | cars render from data, dock navigation, edit-mode editors, purity |
| E2E | Playwright (Phase 6) | `tests/e2e/` | board → all cars → step outside; offline edit → export |
| Visual | Figma screenshots vs dev server | manual per phase | each car at 1440×900 against its frame |
| A11y | axe (via Testing Library / Playwright) | Phase 2+ | no serious violations |

Rules:

- Mock at the network boundary (`globalThis.fetch`), never inside storageService.
- Never use a real GitHub token in tests or fixtures.
- Query by role/label (`getByRole`), not test ids, so a11y regressions fail tests.
- Each phase adds tests for its own acceptance list (docs/05) before it is marked done.

Commands: `npm test` (once), `npm run test:watch`, `npm run build` (includes typecheck), `npm run e2e`
(Playwright, `tests/e2e/`: builds, serves on :4173 and drives the installed Chrome — no browser download).
