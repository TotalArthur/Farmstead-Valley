import SwiftUI

/// The four primary destinations reachable from the floating dock.
enum DockDestination: CaseIterable, Identifiable {
    case market
    case inventory
    case quests
    case social

    var id: Self { self }

    var title: String {
        switch self {
        case .market: "Market"
        case .inventory: "Inventory"
        case .quests: "Quests"
        case .social: "Social"
        }
    }

    var systemImage: String {
        switch self {
        case .market: "cart.fill"
        case .inventory: "shippingbox.fill"
        case .quests: "scroll.fill"
        case .social: "person.2.fill"
        }
    }
}

/// Floating bottom navigation dock, per the brief: a pill-shaped bar that
/// floats above the safe area (rather than an edge-to-edge tab bar) with
/// four chunky icons for Market, Inventory, Quests, and Social Friends.
/// Each tap opens that destination's card sheet; `active` reflects which
/// sheet (if any) is currently presented.
struct FloatingDock: View {
    var active: DockDestination?
    var badgeCounts: [DockDestination: Int] = [:]
    var onSelect: (DockDestination) -> Void

    var body: some View {
        HStack(spacing: VFMetrics.spacingL) {
            ForEach(DockDestination.allCases) { destination in
                DockIcon(
                    title: destination.title,
                    systemImage: destination.systemImage,
                    badgeCount: badgeCounts[destination] ?? 0,
                    isActive: active == destination,
                    action: { onSelect(destination) }
                )
            }
        }
        .padding(.horizontal, VFMetrics.spacingL)
        .padding(.vertical, VFMetrics.spacingS)
        .background(
            Capsule()
                .fill(VFColor.woodGradient)
                .overlay(Capsule().stroke(VFColor.woodDark, lineWidth: 2))
                .shadow(color: .black.opacity(0.25), radius: 10, y: 6)
        )
    }
}

#Preview {
    ZStack(alignment: .bottom) {
        VFColor.grassGradient.ignoresSafeArea()
        FloatingDock(active: .quests, badgeCounts: [.inventory: 2]) { _ in }
            .padding(.bottom, 24)
    }
}
