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

- Car numbers on the site are one higher than in the Figma frames: Car 01 is About Me, an owner addition with no frame, so Education is Car 02, and so on.
- Contact (Car 06) opens with the owner's photo, then a "Page the conductor" message form styled after the owner's reference screenshot; Figma's quick-copy tiles sit below it.
- Project Live/Repo labels in frame 06 are placeholders — real URLs come from `portfolio.json`; with blank URLs no link is shown.
- Exported art in `public/assets/`: `train.svg` (node `28:4413`), `cabin.svg` (`5:17`), `door.svg` (`5:404`, closed). The Figma canvas background rect was stripped; clip-path rects must stay.
- Card header meta is computed from data: Education is a timeline of every school and shows their count (Figma: one degree, `CIT-U · 3RD YEAR`), Skills shows the real tool count (27; Figma: 21).
- Car 03 shows skills as logo buttons in brand colours that expand to the name on press, not text pills (owner request).
- The hero has a secondary "View projects" button that skips the ride and opens Car 04 (owner request).
- Hero location shows `profile.location` (no `UTC+8`); the right footer caption reads "Scroll ↓ or click the train".
- Certification eyebrows are `<month year> · <kind>`, so the Cisco card reads `COURSEWORK` (Figma: `IT227G · COURSEWORK`).
- Car 07 Peer Reviews is an owner addition with no Figma frame.
- Glass cards are 88% opaque (Figma 72%) and their grey text is slate-300 (Figma slate-400/500), after reader feedback that the text was hard to read.
- The audio toggle in the cabin HUD is omitted until the site has audio (a button that does nothing fails a11y).
- With WebGL on, the whole ride is the three.js world (Phase 4). The train's outer shell is Figma's: `world/skin.ts` rebuilds the projection model that drew frame 02 (same section, nose, canopy, headlights, stripes, windows, KC door at the back of car 01) and the front view uses the frame's camera and lens. Per the owner, the bulkhead doors, cabin interiors and space follow the three.js prototype. The flat Figma art is the fallback for no-WebGL and reduced motion.
- 3D shell vs. frame 02 (owner request): restyled after the owner's concept photo — clear-coated silver body; windshield, stripes, windows and skirt are lit glossy materials sharing one studio reflection, short rounded nose under a large wraparound windshield, light strips below it, blue sweep stripe, one tinted window band per car, dark skirt, roof pods on cars 02 and 04. No ink outline; cars are joined by slim silver connectors; no background grid behind the 3D train.
- Figma Smart Animate approximates the camera; code uses real transforms through the Web Animations API (docs/03 §Motion).
- Car → car dissolve is split 225 ms out + 225 ms in around the car swap (Figma: one 0.45 s dissolve). The doors-open frame (04) is a state of the current car, not a separate screen.
- The bulkhead doors cross-fade from `door.svg` to `door-open.svg` (300 ms) instead of sliding; the cabin art has no separate leaves to slide.
- Boarding fades the hero text out over 400 ms; frame 02c shows no text but Figma has no timing for it.
- The loader also waits for the self-hosted fonts, so on a slow connection it can hold past 1.4 s.
- Exported `door-open.svg` (node `5:858`, open bulkhead door) — the canvas rects were stripped as for the other assets.
