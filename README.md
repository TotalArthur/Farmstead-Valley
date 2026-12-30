# Farmstead Valley

An island farming game for the browser by AWD Labs. Grow crops, feed animals, run production buildings, fill truck orders, claim new land and lay the island out however you like.

![The farm](docs/farm.png)

## Run it

```bash
npm install
npm run dev
```

Open http://localhost:3000. With no Firebase keys set, the farm is saved in your browser.

| Command | What it does |
|---|---|
| `npm test` | Rules engine tests, including a bot that plays to Farmhouse 10 |
| `npm run typecheck` | TypeScript check |
| `npm run build` | Static site in `out/` |
| `npm run art` | Re-render every sprite, icon and the island (needs Playwright with Chromium) |
| `npm run design` | Gather the design system into `.design/project` |
| `npm run deploy` | Test, build and put the game live |
| `npm run emulators` | Local Firebase, for testing cloud saves (needs a recent JDK) |

## How it fits together

| Folder | Job |
|---|---|
| `src/core` | The rules. Pure functions, shared by browser and server. Balance lives in `src/core/data/*.json` |
| `src/client` | Predicts actions at once, then syncs with the backend |
| `src/game` | Phaser 4 scene. `layout.json` holds the drawing scale, boats and sea rocks |
| `src/ui` | React panels and HUD |
| `functions` | One Cloud Function, `play`, the only thing allowed to change a cloud save |
| `design` | Style guide, colours, components and every texture as its own picture |
| `tools/art` | The art. Every model is code, rendered to sprites with a toon shader |

The client sends what it wants to do, never what it has. The server runs the same rules with its own clock inside a transaction, so changing a device clock or editing a request gains nothing. Saves kept in the browser do not have that protection, since there is no server to ask.

## Land and layout

The island is a 32 by 32 grid split into 16 parcels. Everyone starts on the same middle four, and the rest of the island stays hidden until level 2 (`docs/start.png`). Every level after the first earns one land permit, and the player picks which neighbouring parcel to spend it on. Prices are in `landCoins` in `balance.json`.

Buildings, plots and decorations can stand on any free, level ground the player owns. Wild trees and rocks have to be cleared first. The rules for this are in `src/core/land.ts`, and the server checks them too.

The map itself comes from `tools/world.mjs`, which writes `src/core/data/world.json`. Saves refer to its cells and scenery by number, so don't regenerate it once real players have farms.

Saves carry a version number. `upgrade` in `engine.ts` brings older ones up to date.

## Balance

Time left on a job, with start time $t_s$, duration $T$ and server time $t$:

$$t_r = \max\left(0,\ t_s + T - t\right)$$

XP to go from level $L$ to $L+1$:

$$X(L) = \left\lfloor 20L^{1.8} \right\rceil$$

Coins for an order, with quantity $n_i$ and base price $p_i$:

$$C = 1.3\sum_{i=1}^{k} n_i\,p_i$$

Coins for the next plot, once $k$ have been dug by hand and the first $f$ are free:

$$C(k) = \begin{cases} 0 & k < f \\ c + d\,(k - f) & k \ge f \end{cases}$$

## Turn on cloud saves

1. Create a Firebase project on the Blaze plan, then enable Anonymous, Email/Password and Google sign-in, and Firestore.
2. Copy `.env.example` to `.env.local` and fill in the web app keys.
3. Install the function's packages, build, and deploy.

```bash
npm install --prefix functions
npm run deploy
```

Before opening it to the public, turn on App Check and set a budget alert.

## Changing the art

Models are in `tools/art/models.js` and the palette is in `design/tokens.json`. Render just what you touched:

```bash
npm run art -- cow bakery
```

Each model is centred on the squares it takes up, and `npm run art` stops with an error if one covers ground outside them. Footprint sizes come from `sizeOf` in `src/core/land.ts`.

The city over the bridge is in `tools/art/city.js` and its place is in `layout.json`. Redraw it with `npm run art -- city`.

Changing `world.json` or `layout.json` needs `npm run art -- ground`, which redraws the island and the haze over locked land.

## Status

Alpha. See `CHANGELOG.md` for each update and `CLAUDE.md` for the rules on making one.

Covers phase 0 and the phase 1 feature list from the build brief: 6 crops, 3 animals, 4 buildings, truck orders, Farmhouse levels 1 to 10, builders, storage, gems, free placement, paths, decorations, land permits and an installable web app. Cloud saves are written and need a Firebase project to go live. Visits, trading and co-ops are phase 2. There are no loot boxes, energy limits or purchases.
