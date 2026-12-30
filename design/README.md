Farmstead Valley is a small farming game on a sunny island, made by AWD Labs. Everything looks chunky, low-poly and hand-cut, like painted wooden toys on a table. Keep it bright, simple and a bit funky.

## Voice

- Talk to the player as "you", in short plain sentences. Use British English.
- Say what to do, then why if it helps: "Tap a flag on the map to choose where your farm grows."
- Name the thing and the number. "You need 40 more coins." beats "Insufficient funds."
- Sentence case everywhere. Names of places and buildings keep capitals: Feed Mill, North Shore.
- No em dashes, no emoji, and no exclamation marks in instructions.
- Never pressure a player. There are no countdown sales, loot boxes or guilt.

## Colour

- `cream` is the panel, `paper` is anything sitting on it, and `ink` is the text on both.
- `green` is the one main action on a screen. `pink` means close, spend gems or remove. `blue` is for settings. `plain` is cancel.
- `wood` frames panels and fills dock buttons. `sea` is the page behind everything.
- A selected item gets a `selected` fill and a `green` outline, never colour alone.
- Tokens starting `art-` are for illustrations only. Don't use them for text or buttons.
- White labels on `green`, `blue`, `pink` and `wood` are below normal text contrast. Keep them in `button`, `dock` or `dock-main` with a dark text shadow, and never use those colours for small text.
- `soft` is for quiet notes on `cream`. On `paper` or `locked` it is a little too faint for anything important.

## Type

- Lilita One (`title`, `button`, `dock`) is for names, titles and labels of a few words.
- Baloo 2 (`body`, `note`, `small`, `counter`) is for everything a player reads.
- Nothing is smaller than 13px.

## Shape and layout

- Buttons have a solid lower lip (`lip`) in the darker shade of their colour. Pressing one moves it down 3px.
- Form fields are white with a `soft` outline, 48px tall, with the label above. Problems show in `red` right above the button.
- Account screens are one centred card. Signed out, a finished farm drifts behind it from sunset to morning with no veil over it. Back sits top left, panels close at the top right.
- The guide never dims or blocks the farm. Dottie says one short line, a red arrow points at the next thing to touch, and a hand shows a drag.
- Tools pop up beside what was tapped, and are carried under the finger at 84px. Dragging does the work, tapping only chooses.
- The Google button stays white with Google's own mark. Don't recolour it.
- Interface shadows are hard and flat, like `lip-shadow`. Only an open panel gets a soft one, `panel-shadow`.
- A long panel is split with `tabs`, five at most, one word each. Build and Settings work this way.
- Anything about a place on the map opens in a tray at the bottom, so the place stays in view.
- Resting a mouse on something shows a small label with its name and a progress bar. It never holds anything a phone player can't also get by tapping.
- Every panel fits the screen and scrolls inside, with its title and X always in view. Long reads fill the whole screen, with lines no wider than 720px.
- Corners are generous: `round-m` on buttons, `round-l` on rows and cells, `round-panel` on panels.
- Anything tappable is at least `tap` in both directions.
- One main action sits bottom right, within thumb reach. Counters sit top right and the level star top left, with Tasks under it. Tapping the star opens the exact XP.
- Motion is quick and springy, around 0.2 seconds, and stops when the device or the Less movement setting asks for it.

## Drawing the world

- The camera is isometric. One grid square is 160 by 96 pixels, and one unit up is 90.51 pixels.
- Build shapes from a few big facets. No outlines, gradients, gloss or fine texture.
- Light comes from the upper right in three hard steps. Faint brush blotches of about 5% keep flat faces from looking dead.
- Shadows are `shadow`, hard edged and multiplied over the ground. Never use grey or black.
- The darkest colour allowed is `art-dark`, and the lightest is `art-white`.
- Mix `art-wood`, `art-wood2` and `art-wood3` plank by plank, and nudge each plank slightly out of line.
- Grass is a soft checker of `art-grass` and `art-grassDark` with an `art-grassRim` edge. Land ends in a chunky sand cliff with a thin `foam` ring.
- The farmhouse and pens cover 3 by 3 squares, other buildings 2 by 2, and plots, trees and decorations 1 by 1. Nothing may spill past its squares at ground level.
- The Farmhouse has ten looks and the silo and barn five. The first is a ruin: bare rafters, gaps in the boards, weeds. Each one adds something you can point at, such as a porch, a wing or a tower. Keep every window clear of the roofs in front of it.
- Every building has a second picture facing the other way, made by swapping its two sides so the door, windows and light stay right.
- Unclaimed land has a thin `cream` outline, brighter if it can be claimed now. The piece being looked at is filled with `fits` and edged in `gold`.
- The city over the bridge is narrow town houses in mixed `art-` colours with striped awnings. Chunky `art-white` clouds hide its far side. Keep it west of the bridge, so the farm island can grow the other three ways.
- Unclaimed land sits under `haze` at half strength, and its trees are tinted `far`.

## Icons

- Icons are the same models as the world, turned to face the light. Don't mix in line icons or emoji.
- Icons are 152px art with 4px of room, used between 22px and 72px.
- Food has to be known at a glance at 32px: show the cut slice, the kernels or the crumb, and use rounder shapes than buildings do.
- Show new things as a picture with its name under it, never as a list of words.
- Gems are one solid `art-magenta` stone. No pale tips or sparkles.
- An icon always sits beside a word or a number unless it is a counter.

## Logo

There isn't a drawn logo yet. Set "Farmstead Valley" in `splash` or `title`.
