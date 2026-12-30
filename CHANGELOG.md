# Update log

Newest first. The version at the top matches `package.json` and what players see in Settings.

## 0.0.2 (2026-12-30)

### For players
- Save my farm: add a Google or email login and open your farm on any device. The farm you already have stays exactly as it is
- Open my farm: sign in on a new device to carry on
- Forgotten passwords can be reset by email
- Sign out, or delete your farm and login for good, from Settings
- A small dot on the menu reminds guests to save their farm
- There is now a privacy page

### Behind the scenes
- The server refuses moves meant for a different farm, so changing login can't mix two farms up
- Deleting an account removes the login and the farm together

### Known gaps
- The privacy page needs a contact address before a public launch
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
