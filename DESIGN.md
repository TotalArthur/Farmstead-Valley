# Valley Farmstead — UI/UX & Art Direction

Senior UI/UX game design spec for the SwiftUI farming simulator described in
the brief: tile-based grid farming, an energy-driven session loop, wheat →
flour → bread style processing chains, and a social/asynchronous market.

## 1. Art direction

**Reference:** `image_1f940f.jpg` (isometric farm-village illustration
attached to this task).

### 1.1 Reading the reference

The brief's "grounded, not ultra-cartoonish" language is about **rendering
technique**, not saturation. The reference itself is vivid and cheerful —
bright lawn green, punchy cyan water, saturated barn red — but it earns a
more grounded feel than a flat cartoon style through:

- **Real volume.** Every surface (grass, dirt, water, rooftops) is shaded
  with a highlight/base/shadow value ramp, not a single flat fill.
- **Drop shadows with weight.** Trees, buildings, and props cast soft
  shadows onto the ground plane, which is what makes the isometric layout
  read as physically grounded rather than a sticker sheet.
- **Density of incidental detail.** Planting rows inside wheat plots, wood
  grain on fences, individual roof shingles, path texture — detail that
  rewards a closer look without adding new hues.
- **Restrained character scale.** Characters and animals are small relative
  to the environment and roughly naturalistic in proportion (not big-head
  chibi), so the *farm* is the hero, not the avatar.

**Design consequence:** color and shading are treated as a system —
3-stop ramps per surface — encoded directly in `VFColor.swift`, rather than
single flat colors. This is what lets programmatic placeholder shapes in
this repo (and, later, real painted assets) sit in the same visual family.

### 1.2 Palette

| Role | Highlight | Base | Shadow |
|---|---|---|---|
| Grass | `#9ACD4E` | `#7EB53F` | `#558B2F` |
| Conifer / tree mass | `#4E8A45` | `#3E7440` | `#2F5D34` |
| Path | `#D8B47A` | `#C49A5F` | `#A87B48` |
| Tilled soil | `#A0703F` | `#8B5E3C` | `#6B4429` |
| Water | `#6FD2EA` | `#48BEDC` | `#2E9BC0` |
| Rock | `#C9BCA3` | `#B5A88E` | `#8F846D` |

Watered soil: `#5A3A26` (darker, slightly cooler than dry shadow — reads as
"just watered" at a glance).

Crop / harvest accents: wheat `#F2D75A`, sprout green `#8FC44C`, leaf green
`#5FA038`, lavender `#9B7BC4`, berry red `#C94236`, pumpkin/carrot orange
`#E8863A`.

Structures: barn red `#C0392B` (shadow `#A8322A`), fence/trim white
`#FAF7EC`.

UI chrome intentionally sits *outside* the terrain palette so HUD/dock/cards
read as physical objects placed over the world, not part of the world:
warm parchment (`#FBF1DC`/`#E9D8B4`) for cards, painted barn-wood brown
(`#9C6A46` → `#7A4B32` → `#5C3722`) for the HUD bar and dock.

Resource semantics: energy green `#63C15B`, coin gold `#F2C230`, gem cyan
`#5FC9E8`, level star `#FFD34D`.

### 1.3 Typography

Rounded system font (`design: .rounded`) throughout — chunky and friendly
without a novelty display face:

- Display `28pt / heavy` — big numeric callouts, level-up moments.
- Title `20pt / bold` — sheet headers, row titles.
- Counter `16pt / bold` — HUD currency figures (tabular-feeling via
  `.contentTransition(.numericText())` for count-up animation).
- Body `15pt / medium` — sheet copy.
- Caption `12pt / semibold` — labels under dock icons, tile sub-labels.

### 1.4 Iconography

SF Symbols are used as placeholders for every icon in this repo (dock,
resource pills, goods) — chosen for silhouette clarity, swappable 1:1 for
final hand-painted icons without touching layout code. Filled (`.fill`)
variants only, matching the reference's solid, weighted shapes rather than
thin outlined icons.

## 2. Main HUD (`TopHUDBar`)

Fixed top bar, `56pt` tall, painted wood-plank background (`VFColor.woodGradient`)
with a 2pt shadow seam along the bottom edge to separate it from the field.

Layout, left → right:

1. **Energy meter** — segmented pips (not a smooth gradient bar) so a
   player can see "this action costs 2 pips" before tapping. Bolt icon,
   glow on the icon to signal it's the pacing resource.
2. **Spacer**
3. **Coin pill** — icon + numeric + inline "+" to open the store.
4. **Gem pill** — same pattern, premium currency, cyan.
5. **Level progress star** — circular progress ring around a star badge;
   tapping opens level/XP detail.

Resource pills share one component (`ResourcePill`) so adding a new
currency later is a one-line addition, not a new bespoke view.

## 3. Navigation (`FloatingDock`)

A **floating pill**, not an edge-to-edge tab bar — matches the "chunky
icon" brief and keeps the dock visually separate from both the HUD and the
field, the way a toolbar sits *on top of* a scene rather than bounding it.

- Four destinations: Market, Inventory, Quests, Social — fixed order,
  no overflow menu (all four are core loops per the brief).
- Each icon: `52pt` circle, bold SF Symbol, label underneath, badge count
  support (e.g. unread quest completions), active-state fill swaps to
  wheat-gold with a darker icon tint so the open sheet is unambiguous.
- Anchored above the bottom safe area with margin, never flush to the
  screen edge, so it always reads as a floating object over the field.

## 4. Grid assets (`PlotTileView`, `CropView`, `CraftingBuildingView`, `FarmGridView`)

`FarmGridView` is a `LazyVGrid` of `FarmCell`s, each either a farming plot
or a processing building — deliberately the same grid so buildings feel
placed *within* the field rather than pinned to a separate UI layer.

### Plot states

`empty` (grass) → `tilled` (dry soil ramp) → `watered` (darker/cooler soil
ramp). Selection state is a 3pt gold stroke, independent of plot state, so
"selected" never gets confused with "watered."

### Crop growth stages (minimum 3, per brief)

| Stage | Height | Behavior |
|---|---|---|
| `seedling` | 35% | narrow, uniformly sprout-green |
| `growing` | 70% | fuller, still green, no ripe color yet |
| `ready` | 100% | full height, crop's ripe color, gentle bob animation, tap-to-harvest glow |

`GrowthStage` is deliberately a small shared enum (not per-crop) so every
crop type reads with the same "is this ready?" silhouette language at a
glance, while `CropType` supplies the ripe color and per-crop energy costs
and grow durations — the hook point for adding more crops without touching
the stage system. The current `CropView` renders growth as scaled/colored
capsule "blades" — an explicit placeholder for painted crop art; real art
should replace the shape cluster but keep the same three size/color/motion
beats.

### Processing-chain buildings (`CraftingBuildingView`)

Same tile footprint as a plot, painted as a small barn-red structure with
an icon, so a mill or bakery slots into the grid layout unmodified. Status
ring (idle / processing with progress / finished-with-checkmark) makes
"there's something to collect" scannable across a full field without
opening a sheet.

## 5. Card-based modal sheets

Every dock destination presents through one shared entry point,
`View.cardSheet(isPresented:title:systemImage:content:)`, wrapping SwiftUI's
native `.sheet` with:

```swift
.presentationDetents([.medium, .large])
.presentationDragIndicator(.visible)
.presentationCornerRadius(VFMetrics.cardCornerRadius)
.presentationBackground(VFColor.parchment)
```

This guarantees Market, Inventory, Quests, and Social all behave and look
identically at the chrome level (parchment card, title + close button,
drag handle, half → full expansion) and any future modal (e.g. a level-up
or gift-received screen) gets the same treatment for free by reusing
`CardSheetContainer` — no destination should invent its own sheet
presentation.

## 6. Component inventory (for engineering handoff)

| Component | File | Reused by |
|---|---|---|
| `VFColor` / `VFTypography` / `VFMetrics` | `DesignSystem/` | everything |
| `ChunkyButton` | `DesignSystem/Components/ChunkyButton.swift` | Market buy, Quests fulfill, Social visit |
| `ResourcePill` | `DesignSystem/Components/ResourcePill.swift` | HUD |
| `EnergyMeter` | `DesignSystem/Components/EnergyMeter.swift` | HUD |
| `CardSheetContainer` / `.cardSheet` | `DesignSystem/Components/CardSheet.swift` | all 4 dock sheets |
| `TopHUDBar`, `LevelStarBadge` | `HUD/` | `FarmHomeView` |
| `FloatingDock`, `DockIcon` | `Navigation/` | `FarmHomeView` |
| `PlotTileView`, `CropView`, `CraftingBuildingView`, `FarmGridView` | `Farm/` | `FarmHomeView` |

## 7. Known gaps / next steps

- All crop, building, and character rendering in this repo is
  programmatic (SwiftUI shapes/SF Symbols) as a functional stand-in for
  final painted 2D art — every place a real asset should slot in is called
  out in the corresponding view's doc comment.
- No Swift toolchain was available in the environment this was authored in
  (Linux sandbox, no Xcode) — the package has **not** been compiled or run
  in a Simulator. Open `Package.swift` in Xcode and build before treating
  this as verified; see the PR description for what was checked instead
  (structural review, no `swift build`).
- Isometric perspective from the reference is not implemented — the grid
  here is top-down for `LazyVGrid` simplicity, per the brief's "2D top-down
  or isometric view" allowance. Moving to a true isometric board would mean
  swapping `FarmGridView`'s layout engine for a `Canvas`-based projection;
  the plot/crop/building view models are already decoupled from layout and
  would not need to change.
