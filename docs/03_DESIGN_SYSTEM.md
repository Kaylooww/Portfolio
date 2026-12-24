# 03 — Design system (from Figma)

Pulled from the Figma file's variables, text styles and effect styles. `src/styles/index.css`
mirrors these as Tailwind v4 `@theme` tokens — change them in Figma first, then here (skill:
`figma-sync`). Use the `ui-ux-pro-max` skill for any new pattern not covered below.

## Colour

| Token | Hex | Use |
|---|---|---|
| `white` | `#FFFFFF` | exterior canvas |
| `ink` | `#0F172A` | exterior linework, headings, dark pills |
| `mist` | `#E2E8F0` | exterior depth shadows, hairlines |
| `space` | `#040612` | interior backdrop |
| `cyan` | `#38BDF8` | neon trim, closed-door seam, focus rings, primary accent |
| `emerald` | `#34D399` | open-door seam, status dots, success |
| `violet` | `#A78BFA` | Skills car ambient shift |
| `cream` | `#F4F1E8` | "Page the conductor." heading only (Cormorant Garamond, owner reference) |
| `glass` | `#0A0F1E` @ 88% | glass card fill `rgba(10,15,30,0.88)` (Figma: 72%; raised for readability, bottom bar 90%) |
| `steel` | `#1B2540` | cabin metal |
| `panel` | `#0B1224` | cabin wall panels |
| `slate-400/500` | `#94A3B8` / `#64748B` | secondary text |

Glass card border: `1px rgba(56,189,248,0.25)`; backdrop blur 24px.

## Type

| Style | Font | Weight | Size / line | Tracking |
|---|---|---|---|---|
| Display/XL | Space Grotesk | Bold | 72 / 76 | -3% |
| Heading/H1 | Space Grotesk | Bold | 44 / 50 | -2% |
| Heading/H2 | Space Grotesk | Bold | 30 / 36 | -1% |
| Heading/H3 | Space Grotesk | Medium | 20 / 26 | -0.5% |
| Body/LG | Inter | Regular | 18 / 28 | 0 |
| Body/MD | Inter | Regular | 15 / 24 | 0 |
| Body/SM | Inter | Regular | 13 / 20 | 0 |
| UI/Button | Inter | Medium | 14 / 20 | 0 |
| Mono/Label | JetBrains Mono | Medium | 12 / 16 | 12% |
| Mono/Tag | JetBrains Mono | Medium | 13 / 18 | 0 |
| Mono/Caption | JetBrains Mono | Regular | 11 / 14 | 18% |

Fonts are self-hosted (`@fontsource/*`, Phase 2) — no Google Fonts CDN (CSP + privacy).

## Effects

| Style | Value |
|---|---|
| Glass/Panel | backdrop-blur 24 + shadow `0 24 60 rgba(0,0,0,.45)` |
| Glow/Cyan | `0 0 10 #38BDF8e6, 0 0 36 #38BDF873` |
| Glow/Emerald | same with `#34D399` |
| Depth/Light | `0 12 32 rgba(15,23,42,.08)` |

Radii: card 24, pill 999. Spacing scale: 8 / 16 / 24 / 32.

## Components (Figma "🧩 Components" → React)

| Figma component | React (`src/…`) | Variants / props |
|---|---|---|
| Tag | `components/ui/Tag` | label |
| — (owner request, not in Figma) | `components/ui/SkillIcons` | collapsed logo / expanded logo + name |
| HUD Badge | `features/dock/HudBadge` | label, status dot |
| Button / Step Outside | `features/dock/StepOutsideButton` | — |
| Button / Audio Toggle | `features/dock/AudioToggle` | on/off |
| Dock Arrow | `features/dock/DockArrow` | `direction: prev \| next`, disabled at ends |
| Dock Tab | `features/dock/DockTab` | `state: default \| active`, number, label |
| Car Dock | `features/dock/CarDock` | activeCar, onNavigate |
| Bulkhead Door | `features/cabin/BulkheadDoor` | `state: closed (cyan seam) \| open (emerald seam)` |
| Cabin Interior | `features/cabin/CabinShell` | ambient: `cyan \| violet` |
| Glass Card | `components/ui/GlassCard` | `expanded \| collapsed`, header |

## Motion (Figma prototype + three.js reference)

| Moment | Spec |
|---|---|
| Loader | ring fills to 100% (~1.4 s), caption `INITIALIZING TRANSIT // 100%` |
| KC docks on door | emblem flies centre → boarding door, scale 1 → ~0.2, 1.0 s ease-in-out, fades at 78% |
| Camera pull-back | door close-up (2.4×) → hero (1×), 1.3 s ease-in-out |
| Hover float | train ±10 px, 1.3 s ease-in-out, infinite alternate; door ring pulses |
| Boarding | zoom into door 4.2× (door slides into pocket, space fade 45%), 1.1 s ease-in → dissolve 0.6 s into Car 01 |
| Car → car | card collapses, doors slide open (seam cyan → emerald), dolly 1.45× toward door, 0.9 s ease-in-out → dissolve 0.45 s into target car → card expands |
| Step outside | dissolve 0.5 s to zoomed door → pull back 1.2 s ease-out to hero |
| Reduced motion | all of the above become 150 ms opacity cross-fades; hover float disabled |

Zoom rule learned in Figma: a zoom must be **one transform on one container** (CSS
`transform: scale()` on the train/cabin wrapper), never per-element tweens, or layers drift.

Implemented in `features/loader/Loader.tsx`, `features/hero/Hero.tsx` (intro, float, boarding, step-outside pull-back)
and `features/cabin/Cabin.tsx` (arrival, car → car). Helpers in `lib/motion.ts`; float/pulse keyframes in `styles/index.css`.
The zoom containers are the hero stage (origin = boarding door, 62.92% 55.44%) and the cabin backdrop.

### 3D world (Phase 4, default when WebGL is on and motion is allowed)

The train's outer shell follows Figma (frame 02's projection model, rebuilt in `world/skin.ts`); the camera
moves and sliding doors follow the owner's three.js prototype.
`features/world/World.ts` owns the camera; the DOM UI (cards, dock, HUD) stays in React on top.

| Moment | 3D spec |
|---|---|
| Intro | KC emblem flies 0.9 s (ease-in-out cubic) onto the matching KC badge on the boarding door and stays; the loader page dissolves 0.6 s (ease-out) into the door close-up; camera sweeps 1.45 s to the front three-quarter view; hero text fades in (ease-out) over the second half of the sweep |
| Boarding | boarding door slides open; camera curves in through the doorway, then turns aft down the aisle into Car 01, 2.35 s |
| Car → car | card collapses; bulkhead doors slide open (seam turns emerald), camera glides down the aisle, 2.1 s; content swaps at 1.72 s |
| Step outside | UI fades 0.3 s; camera backs up the aisle to the doorway, out through the boarding door, and settles on the **front** view, 1.9 s + 0.3 s per car |
| Hero framing | frame 02's camera plus its lens (focal 1299 px at 1440×900, look point at 972, 464) via a view offset; portrait puts the look point at 72% height |

Camera moves run on real elapsed time so they stay in step with the DOM; scenery steps are capped.
The loader waits at most 3 s for the fonts and 8 s for the 3D download, then opens with fallback fonts or the 2D train (tested).

**Cabins** (`world/interior.ts`): a dark night-train lounge. Facing seats with a lamp-lit wood table at every window,
smoked-glass luggage racks, rounded windows, a glass roof, a wave-pattern (seigaiha) runner. Each car's accent colours its
light lines, seats and runner; the warm lamps and reading lights are the same everywhere. Light lines skip tone mapping so
they keep the exact accent. The last car ends in a rear window with a sunset. Geometry is merged per material and shared by
all cars; keep furniture outside |x| 0.7, the camera's path (tested).

**Space** (`world/space.ts`): nebula sky baked once into a texture, streaming stars and light trails animated in shaders, and
one planet per car (`WORLDS`, tones matched to the car's accent) that sweeps past while walking between cars. Phones get half
the stars and a smaller sky.
