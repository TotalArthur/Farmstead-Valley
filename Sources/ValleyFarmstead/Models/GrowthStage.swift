import SwiftUI

/// Growth progression for a planted crop. Every crop type implements at
/// least these three stages per the brief; a given `CropType` may report
/// more (see `CropType.stageCount`) by interpolating additional frames
/// between `.sprout` and `.mature`, but the seedling → growing → ready
/// silhouette below is the shared read across all crops so players can
/// recognize "this plot is ready" at a glance regardless of crop type.
enum GrowthStage: Int, CaseIterable, Comparable {
    case seedling
    case growing
    case ready

    static func < (lhs: GrowthStage, rhs: GrowthStage) -> Bool {
        lhs.rawValue < rhs.rawValue
    }

    /// Relative height of the crop silhouette at this stage, as a fraction
    /// of the tile's planting area. Used to scale the painted crop asset.
    var heightFraction: CGFloat {
        switch self {
        case .seedling: 0.35
        case .growing: 0.7
        case .ready: 1.0
        }
    }

    /// Whether the crop visibly "glows"/bobs to invite a tap-to-harvest.
    var isHarvestable: Bool {
        self == .ready
    }

    var label: String {
        switch self {
        case .seedling: "Seedling"
        case .growing: "Growing"
        case .ready: "Ready to harvest"
        }
    }
}
