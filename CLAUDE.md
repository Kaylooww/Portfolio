# Claude Code instructions — Space Train Portfolio

Read `AGENTS.md` first, then `docs/00_OVERVIEW.md` (truth table) and `docs/05_PHASES_ROADMAP.md`.
Read the doc relevant to the task before editing: data → docs/02, visuals → docs/03 + docs/08,
anything touching tokens/GitHub/Edit Mode → docs/04.

- Stack is fixed: Vite + React 19 + TypeScript strict + Tailwind v4 + zod + Vitest. Don't add a
  framework, state library or UI kit without approval.
- **Phased work.** When the user says just "continue" or "next": open docs/05, take the first
  phase not marked ✅, build only that phase, run `npm test` and `npm run build`, update docs/05
  status and the docs/00 truth table, then stop and report. Never start two phases at once.
- Figma is the visual source of truth (fileKey `iCdnEOd36NpBNhPt06Au7w`). Use the `figma-sync`
  skill to read frames/tokens instead of guessing. Use `ui-ux-pro-max` for any UI decision the
  Figma file doesn't cover.
- Only `src/storage/` may touch `fetch`, `localStorage` or files — follow the `storage-service` skill.
- Edit Mode / tokens / CSP changes must follow the `edit-mode-security` skill. Never hardcode a
  password, PIN, or token. Never put the PAT in `.env`, code, tests, logs or URLs.
- With Edit Mode off, no admin UI may exist in the DOM (lazy `edit-mode/` chunk).
- Respect `prefers-reduced-motion`; every zoom is one transform on one container.
- Commit only when the user asks. Messages: `<type>: <short description>` (feat, fix, docs, chore, test, refactor, style).
- Never claim you ran the dev server, compared against Figma, or deployed unless you actually did.

Related global skills worth loading when relevant: `frontend-patterns`, `react-testing`,
`accessibility`, `frontend-design-direction`, `vite-patterns`.
