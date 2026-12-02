# Project Terra web demo

A browser demo of Terra for showing people without installing anything. One generated dungeon, a party of four and SRD 5.2
monsters, with:

- dynamic lighting from torches, lanterns and carried lights, cut by walls, closed doors and pillars;
- sight that follows the party's tokens, darkvision, and grey memory of what was seen;
- Reveal and Cover brushes for fog by hand;
- a player window that only ever receives a picture of what the party can see (as D-002). It opens on table
  calibration (Terra's corner-pin warp, `src/core/calibration.ts`, D-004) over a 3D table with a crooked ceiling
  projector, then shows the game projected on that table; a toggle shows the projector's own output instead.

It reuses Terra's pure core (`src/core/mapgen.ts`, `mapdraw.ts`, `light.ts`, `calibration.ts`, `homography.ts`); nothing in the
Electron app depends on it.

## Build and run

```sh
npm ci --ignore-scripts      # from the repo root; esbuild is a root dev dependency
node web-demo/build.mjs      # writes web-demo/dist
npx serve web-demo/dist      # or any static server
```

Vercel project `project-terra-demo`: install `npm ci --ignore-scripts`, build `node web-demo/build.mjs`, output `web-demo/dist`.

## Sources and licences

- Token art: [game-icons.net](https://game-icons.net) by Lorc, Delapouite and contributors, CC BY 3.0, taken from the
  `@iconify-json/game-icons` 1.2.4 npm package (`src/icons.ts`).
- Monster names and light radii: SRD 5.2, CC BY 4.0, Wizards of the Coast.
