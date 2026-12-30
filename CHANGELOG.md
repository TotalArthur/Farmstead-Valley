# Update log

Newest first. The version at the top matches `package.json` and what players see in Settings.

## 0.0.2 (2026-12-30)

### For players
- A welcome screen where you can create an account, log in or play as a guest
- Accounts have a farmer name, an email and a strong password, or you can use Google
- Guests can save the farm they already have to an account at any time, then open it on any device
- A quick walkthrough shows new players round the farm. You can see it again from Settings
- Forgotten passwords can be reset by email
- Sign out, or delete your farm and account for good, from Settings
- A small dot on the menu reminds guests to save their farm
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
