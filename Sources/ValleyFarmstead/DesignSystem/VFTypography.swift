import SwiftUI

/// Typography scale. Headline/title weights lean toward a rounded display
/// face (via `.rounded` design) to match the "chunky, friendly, painted"
/// tone without tipping into a bubbly/cartoon typeface.
enum VFTypography {
    static func display(_ size: CGFloat = 28) -> Font {
        .system(size: size, weight: .heavy, design: .rounded)
    }

    static func title(_ size: CGFloat = 20) -> Font {
        .system(size: size, weight: .bold, design: .rounded)
    }

    static func counter(_ size: CGFloat = 16) -> Font {
        .system(size: size, weight: .bold, design: .rounded)
    }

    static func body(_ size: CGFloat = 15) -> Font {
        .system(size: size, weight: .medium, design: .rounded)
    }

    static func caption(_ size: CGFloat = 12) -> Font {
        .system(size: size, weight: .semibold, design: .rounded)
    }
}

/// Standard spacing / sizing constants so HUD, dock, and cards stay visually
/// consistent across screens.
enum VFMetrics {
    static let hudHeight: CGFloat = 56
    static let dockHeight: CGFloat = 72
    static let dockIconSize: CGFloat = 52
    static let cardCornerRadius: CGFloat = 28
    static let pillCornerRadius: CGFloat = 18
    static let tileCornerRadius: CGFloat = 10
    static let strokeWidth: CGFloat = 3

    static let spacingXS: CGFloat = 4
    static let spacingS: CGFloat = 8
    static let spacingM: CGFloat = 12
    static let spacingL: CGFloat = 20
    static let spacingXL: CGFloat = 28
}
