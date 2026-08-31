import Foundation
import SwiftUI

struct TownOrder: Identifiable {
    let id = UUID()
    var requesterName: String
    var requestedGoodName: String
    var requestedGoodSystemImage: String
    var quantityNeeded: Int
    var quantityHave: Int
    var rewardCoins: Int
}

/// Quests card sheet: structured town orders players fulfill with raw or
/// crafted goods (ties the Processing Chains and Grid systems together —
/// an order for "bread" is what motivates running the wheat→flour→bread
/// chain in the first place).
struct QuestsSheetView: View {
    var orders: [TownOrder]
    var onFulfill: (TownOrder) -> Void = { _ in }

    var body: some View {
        VStack(spacing: VFMetrics.spacingS) {
            ForEach(orders) { order in
                orderRow(order)
            }
        }
    }

    private func orderRow(_ order: TownOrder) -> some View {
        let isComplete = order.quantityHave >= order.quantityNeeded

        return HStack(spacing: VFMetrics.spacingM) {
            Image(systemName: order.requestedGoodSystemImage)
                .font(.system(size: 26))
                .foregroundStyle(VFColor.woodBase)
                .frame(width: 40)

            VStack(alignment: .leading, spacing: 3) {
                Text("\(order.requesterName) needs \(order.requestedGoodName)")
                    .font(VFTypography.title(14))
                    .foregroundStyle(VFColor.ink)

                ProgressView(value: Double(order.quantityHave), total: Double(order.quantityNeeded))
                    .tint(isComplete ? VFColor.success : VFColor.wheatRipe)

                Text("\(order.quantityHave)/\(order.quantityNeeded) · +\(order.rewardCoins) coins")
                    .font(VFTypography.caption())
                    .foregroundStyle(VFColor.inkMuted)
            }

            Spacer()

            if isComplete {
                ChunkyButton(fill: VFColor.success, shadow: VFColor.woodDark) {
                    onFulfill(order)
                } label: {
                    Image(systemName: "checkmark")
                        .foregroundStyle(.white)
                }
            }
        }
        .padding(VFMetrics.spacingS)
        .background(
            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                .fill(.white.opacity(0.5))
        )
    }
}

#Preview {
    CardSheetContainer(title: "Quests", systemImage: "scroll.fill") {
        QuestsSheetView(orders: [
            TownOrder(requesterName: "Mayor Finch", requestedGoodName: "Bread", requestedGoodSystemImage: "takeoutbag.and.cup.and.straw.fill", quantityNeeded: 5, quantityHave: 5, rewardCoins: 200),
            TownOrder(requesterName: "Baker Nell", requestedGoodName: "Flour", requestedGoodSystemImage: "circle.grid.cross.fill", quantityNeeded: 8, quantityHave: 3, rewardCoins: 90)
        ])
    }
}
