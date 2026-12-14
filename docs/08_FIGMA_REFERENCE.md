# 08 — Figma reference

- **File:** Kyle Castro — Space Train Portfolio
- **URL:** https://www.figma.com/design/iCdnEOd36NpBNhPt06Au7w
- **fileKey:** `iCdnEOd36NpBNhPt06Au7w` · page `Portfolio — Space Train` · prototype flow **"Portfolio — Board the train"** (starts at frame 01)

## Frames (1440 × 900)

| Node | Frame | Implements |
|---|---|---|
| `4:16` | 01 — Monogram Loading Screen | features/loader |
| `23:2705` | 02a — Intro: KC Docks on Door | loader → hero motion |
| `4:56` | 02 — Exterior Landing Hero | features/hero |
| `23:3194` | 02b — Hero (hover float ↑) | hover loop keyframe |
| `23:2877` | 02c — Boarding (zoom through door) | boarding motion |
| `23:3048` | 02d — Exiting (step outside) | exit motion |
| `5:16` | 03 — Car 01 · Education | cabin car 01 |
| `23:3364` `5:470` `23:3812` `23:4260` `23:4708` | 04·1–04·5 — Transition → Car 0N | door-open transition |
| `7:874` | 05 — Car 02 · Skills | cabin car 02 (violet ambient) |
| `7:1379` | 06 — Car 03 · Projects | cabin car 03 (bento) |
| `8:1758` | 07 — Car 04 · Certifications & Awards | cabin car 04 (timeline) |
| `8:2224` | 08 — Car 05 · Contact Me | cabin car 05 |
| `9:2625` | 09 — UI Component & Token Sheet | docs/03 |
| `2:36` | 🧩 Components (section) | components/ui, features/dock, features/cabin |

## Pulling from Figma

Use the project skill `figma-sync` (Figma MCP): screenshot a frame with `get_screenshot`, read
tokens with `use_figma`, export the train SVG for `public/assets/`.

## Known Figma vs. code differences

- Project Live/Repo labels in frame 06 are placeholders — real URLs come from `portfolio.json`; with blank URLs no link is shown.
- Exported art in `public/assets/`: `train.svg` (node `28:4413`), `cabin.svg` (`5:17`), `door.svg` (`5:404`, closed). The Figma canvas background rect was stripped; clip-path rects must stay.
- Card header meta is computed from data: Education shows `COURSEWORK · 07` (Figma: `CIT-U · 3RD YEAR`), Skills shows the real tool count (20; Figma says 21).
- Hero location shows `profile.location` (no `UTC+8`); the right footer caption reads "Click the train to board" until Phase 3 adds scroll.
- Certification eyebrows are `<month year> · <kind>`, so the Cisco card reads `COURSEWORK` (Figma: `IT227G · COURSEWORK`).
- Small grey labels on the dark cards use slate-400 instead of Figma's slate-500, which fails WCAG AA contrast (4.0:1) on the glass fill.
- The audio toggle in the cabin HUD is omitted until the site has audio (a button that does nothing fails a11y).
- The Figma train is a flat projected vector; Phase 4 may replace it with three.js.
- Figma Smart Animate approximates the camera; code uses real CSS transforms (docs/03 §Motion).
