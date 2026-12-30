# Update log

Newest first. The version at the top matches `package.json` and what players see in Settings.

## 0.0.6 (2026-12-30)

### Behind the scenes
- New project rule: anything that affects the terms or privacy policy must update them in the same change

## 0.0.5 (2026-12-30)

### For players
- The Terms of Use and Privacy Policy fill the screen and scroll, on phones, tablets and computers. The X stays in reach
- Fixed: long panels ran off the bottom of small screens. Now every panel scrolls

## 0.0.4 (2026-12-30)

### For players
- The login screens sit over a busy, finished farm that goes from sunset to night and round to morning, with lanterns, fireflies and smoking chimneys

### Behind the scenes
- That farm lives in `src/client/showfarm.ts` and its lighting in `src/game/evening.ts`. It is only for show and never saved

## 0.0.3 (2026-12-30)

### For players
- Farming is hands on. Tap ripe crops, pick up the scythe and sweep it over them. Pick up a seed and drag it across as many plots as you like
- Feed animals one by one by carrying the feed over them
- An egg, milk or truffle shows above each animal that has something for you. Carry the basket over to collect it
- Whatever you pick up stays under your finger, so you always know what you are holding. Tap a tool once to keep it in hand
- Carry something to the edge of the screen and the farm slides along
- Dottie the hen shows new players what to do, with an arrow and a hand on the real farm
- Tidier Settings

### Behind the scenes
- `feed` and `gather` can name single animals. Older versions of the game still work

## 0.0.2 (2026-12-30)

### For players
- A welcome screen where you can create an account or log in. You now need an account to play
- Accounts have a farmer name, an email and a strong password, or you can use Google
- Already playing? Make an account and your farm comes with you. Then open it on any device
- Forgotten passwords can be reset by email
- Sign out, or delete your farm and account for good, from Settings
- Terms of Use and a Privacy Policy, which open inside the game

### Behind the scenes
- The server refuses moves meant for a different farm, so changing login can't mix two farms up
- Each farmer name belongs to one player. The server checks it and hands it back when an account is deleted
- Deleting an account removes the login, farm and farmer name together
- Players with an account are asked to agree again if the terms change. That date is `LEGAL_VERSION` in `src/core/player.ts`

### Known gaps
- The terms and privacy policy need a contact address, and a proper legal check, before a public launch
- Farmer names are not checked for rude words yet
- Guest farms that get left behind are not cleaned up yet

## 0.0.1 (2026-12-30)

First alpha.

### For players
- Plant, harvest, feed animals, make goods and fill truck orders
- 6 crops, 3 animals, 4 production buildings and Farmhouse levels 1 to 10
- Move buildings, plots and decorations anywhere that fits
- Lay boardwalk or stone paths, clear trees and rocks, and place 15 decorations
- Everyone starts on the same small island. More land appears at level 2, and each level earns a permit to claim some
- Farms save online to a guest account
- The game version now shows in Settings

### Behind the scenes
- Updates no longer mix new code with old saved artwork on the first visit
- Palette, textures and components now live in `design/`, ready for a Claude design system
- Project rules for updates are in `CLAUDE.md`

### Known gaps
- No Google or email login yet, so clearing the browser loses the farm (added in 0.0.2)
- Not tested on a physical phone, and prices and timers are first guesses
