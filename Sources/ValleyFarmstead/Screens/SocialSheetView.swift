import Foundation
import SwiftUI

struct Neighbor: Identifiable {
    let id = UUID()
    var name: String
    var level: Int
    var hasGift: Bool
    var farmIsVisitable: Bool
}

/// Social card sheet: friends/neighbors list, the entry point to visiting
/// another farm, sending gifts, and (in combination with `MarketSheetView`)
/// the asynchronous trading loop.
struct SocialSheetView: View {
    var neighbors: [Neighbor]
    var onVisit: (Neighbor) -> Void = { _ in }
    var onGift: (Neighbor) -> Void = { _ in }

    var body: some View {
        VStack(spacing: VFMetrics.spacingS) {
            ForEach(neighbors) { neighbor in
                row(neighbor)
            }
        }
    }

    private func row(_ neighbor: Neighbor) -> some View {
        HStack(spacing: VFMetrics.spacingM) {
            ZStack {
                Circle().fill(VFColor.woodLight)
                Text(String(neighbor.name.prefix(1)))
                    .font(VFTypography.title(16))
                    .foregroundStyle(.white)
            }
            .frame(width: 44, height: 44)

            VStack(alignment: .leading, spacing: 2) {
                Text(neighbor.name)
                    .font(VFTypography.title(15))
                    .foregroundStyle(VFColor.ink)
                Text("Level \(neighbor.level)")
                    .font(VFTypography.caption())
                    .foregroundStyle(VFColor.inkMuted)
            }

            Spacer()

            if neighbor.hasGift {
                Button { onGift(neighbor) } label: {
                    Image(systemName: "gift.fill")
                        .foregroundStyle(VFColor.berryRed)
                }
            }

            ChunkyButton(fill: VFColor.grassBase, shadow: VFColor.grassShadow) {
                onVisit(neighbor)
            } label: {
                Text("Visit")
                    .font(VFTypography.caption(12))
                    .foregroundStyle(.white)
            }
            .disabled(!neighbor.farmIsVisitable)
            .opacity(neighbor.farmIsVisitable ? 1 : 0.5)
        }
        .padding(VFMetrics.spacingS)
        .background(
            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                .fill(.white.opacity(0.5))
        )
    }
}

#Preview {
    CardSheetContainer(title: "Social", systemImage: "person.2.fill") {
        SocialSheetView(neighbors: [
            Neighbor(name: "Wren", level: 22, hasGift: true, farmIsVisitable: true),
            Neighbor(name: "Otto", level: 9, hasGift: false, farmIsVisitable: true)
        ])
    }
}
