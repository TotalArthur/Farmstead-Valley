import Foundation
import SwiftUI

/// A plantable crop type. Colors are pulled from `VFColor`'s harvest
/// accents so every crop reads as part of the same painted palette rather
/// than arbitrary per-crop art.
enum CropType: String, CaseIterable, Identifiable {
    case wheat
    case carrot
    case lavender
    case pumpkin
    case berry

    var id: String { rawValue }

    var displayName: String {
        rawValue.capitalized
    }

    /// Base color at the "ready" growth stage; earlier stages blend toward
    /// `VFColor.sproutGreen` so every crop starts life looking like a
    /// green seedling and ripens into its distinct harvest color.
    var ripeColor: Color {
        switch self {
        case .wheat: VFColor.wheatRipe
        case .carrot: VFColor.pumpkinOrange
        case .lavender: VFColor.lavender
        case .pumpkin: VFColor.pumpkinOrange
        case .berry: VFColor.berryRed
        }
    }

    /// Energy cost to plant one plot of this crop.
    var plantEnergyCost: Int {
        switch self {
        case .wheat, .carrot: 1
        case .lavender, .berry: 2
        case .pumpkin: 3
        }
    }

    /// Energy cost to harvest one plot of this crop.
    var harvestEnergyCost: Int {
        1
    }

    /// Real-world growth duration, driving how a plot advances through
    /// `GrowthStage` over time.
    var growthDuration: TimeInterval {
        switch self {
        case .wheat: 60 * 30
        case .carrot: 60 * 45
        case .lavender: 60 * 90
        case .berry: 60 * 60
        case .pumpkin: 60 * 180
        }
    }
}

/// A crop instance planted in a specific plot.
struct Crop: Identifiable {
    let id: UUID
    var type: CropType
    var stage: GrowthStage
    var plantedAt: Date

    init(id: UUID = UUID(), type: CropType, stage: GrowthStage = .seedling, plantedAt: Date = .now) {
        self.id = id
        self.type = type
        self.stage = stage
        self.plantedAt = plantedAt
    }
}
