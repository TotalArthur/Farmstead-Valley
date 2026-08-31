# Valley Farmstead

A UI/UX and art-direction implementation for a SwiftUI farming simulator:
tile-based grid farming, an energy-driven session loop, processing chains
(e.g. wheat → flour → bread), and an asynchronous social marketplace.

This repo currently contains the **design system and screen scaffolding**
as a Swift Package (`ValleyFarmstead` library target) — see
[`DESIGN.md`](DESIGN.md) for the full art-direction and UX spec, including
the palette derived from the project's reference image, component
inventory, and known gaps.

## Structure

```
Package.swift
Sources/ValleyFarmstead/
  DesignSystem/   Colors, typography, spacing, and shared components
                  (ChunkyButton, ResourcePill, EnergyMeter, CardSheet)
  HUD/            Top HUD bar (energy, currencies, level star)
  Navigation/      Floating bottom dock (Market/Inventory/Quests/Social)
  Farm/            Tile grid, plot states, crop growth stages, buildings
  Models/          GrowthStage, Crop/CropType, PlayerResources
  Screens/         Market/Inventory/Quests/Social card sheets, FarmHomeView
  App/             ValleyFarmsteadRootView entry point
Tests/ValleyFarmsteadTests/
DESIGN.md          Full art-direction & UX spec
```

## Opening the project

This is a Swift Package, not an `.xcodeproj`. Open the folder in Xcode
(File → Open… → select the folder containing `Package.swift`) and it will
resolve as an SPM package; each view has a `#Preview` for isolated
iteration. To use it inside a full iOS app target, add this package as a
local dependency and present `ValleyFarmsteadRootView()`.

**Note:** this package was authored in a sandbox without a Swift toolchain
available, so it has not yet been compiled or run in a Simulator/Preview.
Build it in Xcode before relying on it — see `DESIGN.md` § 7 for details.
