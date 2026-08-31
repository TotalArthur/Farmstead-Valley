import SwiftUI

/// A single chunky icon in the floating dock. Large tap target, bold icon,
/// small label beneath, with an active-tab highlight ring so the currently
/// open card sheet is obvious.
struct DockIcon: View {
    var title: String
    var systemImage: String
    var badgeCount: Int = 0
    var isActive: Bool = false
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            VStack(spacing: 2) {
                ZStack {
                    Circle()
                        .fill(isActive ? VFColor.wheatRipe : VFColor.woodLight)
                        .frame(width: VFMetrics.dockIconSize, height: VFMetrics.dockIconSize)
                        .overlay(
                            Circle().stroke(VFColor.woodDark, lineWidth: 2.5)
                        )

                    Image(systemName: systemImage)
                        .font(.system(size: 22, weight: .bold))
                        .foregroundStyle(isActive ? VFColor.ink : VFColor.cream)

                    if badgeCount > 0 {
                        Text("\(badgeCount)")
                            .font(VFTypography.caption(10))
                            .foregroundStyle(.white)
                            .padding(4)
                            .background(Circle().fill(VFColor.danger))
                            .offset(x: 18, y: -18)
                    }
                }

                Text(title)
                    .font(VFTypography.caption(11))
                    .foregroundStyle(VFColor.cream)
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel(title)
    }
}

#Preview {
    HStack(spacing: 20) {
        DockIcon(title: "Market", systemImage: "cart.fill", action: {})
        DockIcon(title: "Inventory", systemImage: "shippingbox.fill", badgeCount: 3, action: {})
        DockIcon(title: "Quests", systemImage: "scroll.fill", isActive: true, action: {})
        DockIcon(title: "Social", systemImage: "person.2.fill", action: {})
    }
    .padding()
    .background(VFColor.woodGradient)
}
