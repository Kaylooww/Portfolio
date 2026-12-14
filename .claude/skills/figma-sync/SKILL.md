---
name: figma-sync
description: Read the Space Train Portfolio Figma file (frames, tokens, components, train art) through the Figma MCP and turn it into code. Use when implementing or checking any visual in this project, updating design tokens, exporting the train SVG, or comparing a built screen against its Figma frame.
---

# figma-sync

The Figma file is the visual source of truth. Read it; don't guess.

- fileKey: `iCdnEOd36NpBNhPt06Au7w`
- Frame node ids: `docs/08_FIGMA_REFERENCE.md`
- Token mapping: `docs/03_DESIGN_SYSTEM.md` ↔ `src/styles/index.css` `@theme`

## Workflow

1. Load the Figma MCP's `figma-use` guidance before any `use_figma` call (server rule).
2. `create_session` with the fileKey once per task; pass its `sessionId` to every call.
3. **Look first:** `get_screenshot` on the frame you are implementing (`maxDimension: 1440`).
4. **Read exact values** with a read-only `use_figma` script, e.g. tokens:
   ```js
   const toHex=c=>'#'+[c.r,c.g,c.b].map(v=>Math.round(v*255).toString(16).padStart(2,'0')).join('');
   return (await figma.variables.getLocalVariablesAsync()).map(v=>[v.name,Object.values(v.valuesByMode)[0]]);
   ```
   For a frame: walk `findAll` and return name/x/y/width/height/fills/text — never mutate.
5. Implement with Tailwind tokens (`bg-space`, `text-cyan`, `font-mono`…), not raw hex.
6. **Verify:** run the dev server, screenshot the built screen at 1440×900, compare with the Figma screenshot; list every visible difference and fix or document it in docs/08 "Known differences".

## Exporting art

The hero train is the frame `Hover Train — Shinkansen (5 cars)` inside `02 — Exterior Landing Hero`
(`4:56`). Export it as SVG (`exportAsync({format:'SVG_STRING'})` in `use_figma`) to
`public/assets/train.svg`. Keep the layer names: the door group (`Boarding Door KC`, `KC Plate`)
is animated in code.

## Rules

- Never edit the Figma file from this project unless the user asks; this skill reads.
- If Figma and docs/03 disagree, Figma wins — update docs/03 and `index.css` in the same change.
- Don't claim a screen matches Figma unless you compared screenshots in this session.
