# Farmstead Valley: project rules

An island farming game by AWD Labs. Web first: Phaser 4, Next.js static export, Firebase. `README.md` explains how the code fits together. The owner is new to coding, so explain steps in plain words and give exact commands.

## Every update

1. Start a branch from the latest `main`. Never commit straight to `main`.
2. Make the change, with tests for any new rule. If it affects the terms or privacy policy, update them in the same change (see below).
3. Bump the version in `package.json`, then run `npm install --package-lock-only`.
4. Add an entry at the top of `CHANGELOG.md`: `## 0.0.2 (YYYY-MM-DD)`. Write "For players" in plain words, then "Behind the scenes" and "Known gaps" if there are any.
5. Run `npm run typecheck`, `npm test`, `npm run build` and `npm run functions:build`. All must pass.
6. Look at the change in a real browser, at desktop and phone size, before calling it done.
7. Open a draft pull request. Say what changed, what was tested and what was not, and whether the terms or privacy policy changed.
8. The owner merges and puts it live with `npm run deploy`. Don't deploy, or touch the live database, unless asked.

## Version numbers

- The version lives only in `package.json`. Settings, the log and the player's cache all follow it. A test fails if the log doesn't match.
- Alpha is `0.0.x`. Every merged update adds one: 0.0.1, 0.0.2, 0.0.3.
- `0.1.0` is the first open beta and `1.0.0` is the full launch. Only the owner decides those.
- The version must always show in Settings.

## Terms and privacy policy

Check both on every update. Anything new that makes either one wrong or incomplete must update the words in the same pull request, never later.

- **Privacy policy:** anything that collects, stores, shares or shows player details. For example adverts, analytics, cookies, crash reports, push notifications, a new login method, a new outside service, or a change to where data is kept or for how long.
- **Terms of Use:** anything that changes what players can do or agree to. For example buying things, adverts, chat, trading, friends, leaderboards, prizes, age limits or banning.
- The words live in `src/ui/Legal.tsx`. The game panels and the `/terms` and `/privacy` pages both use them. Say only what the game really does.
- Change the "Last updated" date on the page that changed.
- If the change matters to players, also set `LEGAL_VERSION` in `src/core/player.ts` to the new date, so everyone is asked to agree again. Fixing a typo doesn't need that.
- Add a line to `CHANGELOG.md` under "For players".
- Tell the owner in plain words what changed and why. For adverts, payments, children or anything unclear, say it needs a proper legal check before it goes live.

## Never break these

- **Saves:** players keep their farm through every update. If the shape of a save changes, raise its `v`, extend `upgrade` in `src/core/engine.ts`, and test an old save.
- **Map:** saves point at `src/core/data/world.json` by position. Don't reorder or regenerate it.
- **Server decides:** the browser says what the player did, never what they have. Rules go in `src/core`, which the server shares. `firestore.rules` stays closed to browser writes.
- **Database:** use only the `(default)` Firestore database.
- **Secrets:** never commit `.env.local`, service account keys or anyone's personal details.
- **Fair play:** no loot boxes, energy limits, pay to win or player attacks.
- **Same start:** every player begins on the same island, and other land stays hidden until level 2.

## Art and design

- `design/README.md` is the style guide. Read it before drawing or styling anything.
- `design/tokens.json` holds every colour. Add new ones there with a usage note, not loose in code.
- Models are code in `tools/art/models.js`. After changing one, run `npm run art -- <name>`, which also updates `design/textures`. Never edit the pictures by hand.
- Everything must fit its grid squares. The art build stops if something spills over.
- All art is original. Don't copy from other games.
- After a visual change, run `npm run design` and update the Claude design system from `.design/project`: https://claude.ai/artifact/Gjesy2Qa2rd2K5LN4DU7cf. Read what is there first and keep any edits the owner made on the page.

## Writing

- British English, short sentences, casual and clear. No em dashes anywhere.
- The author and publisher is always AWD Labs. Don't credit Claude in the game, files, commits or metadata.
- Put balance numbers in `src/core/data/*.json`, not in code.
