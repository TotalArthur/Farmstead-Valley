import Foundation
import SwiftUI

struct InventoryGood: Identifiable {
    let id = UUID()
    var name: String
    var systemImage: String
    var quantity: Int
    var isRaw: Bool
}

/// Inventory card sheet: a grid of raw and crafted goods, grouped so
/// players can see a full "wheat → flour → bread" processing chain at a
/// glance (raw goods first, crafted goods after).
struct InventorySheetView: View {
    var goods: [InventoryGood]

    private var raw: [InventoryGood] { goods.filter(\.isRaw) }
    private var crafted: [InventoryGood] { goods.filter { !$0.isRaw } }

    private let columns = Array(repeating: GridItem(.flexible(), spacing: VFMetrics.spacingS), count: 4)

    var body: some View {
        VStack(alignment: .leading, spacing: VFMetrics.spacingL) {
            section(title: "Raw Goods", goods: raw)
            section(title: "Crafted Goods", goods: crafted)
        }
    }

    private func section(title: String, goods: [InventoryGood]) -> some View {
        VStack(alignment: .leading, spacing: VFMetrics.spacingS) {
            Text(title)
                .font(VFTypography.title(16))
                .foregroundStyle(VFColor.ink)

            LazyVGrid(columns: columns, spacing: VFMetrics.spacingS) {
                ForEach(goods) { good in
                    VStack(spacing: 4) {
                        ZStack(alignment: .bottomTrailing) {
                            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                                .fill(.white.opacity(0.6))
                                .aspectRatio(1, contentMode: .fit)
                            Image(systemName: good.systemImage)
                                .font(.system(size: 22))
                                .foregroundStyle(VFColor.woodBase)
                                .frame(maxWidth: .infinity, maxHeight: .infinity)
                            Text("x\(good.quantity)")
                                .font(VFTypography.caption(10))
                                .padding(4)
                                .background(Capsule().fill(VFColor.woodDark))
                                .foregroundStyle(.white)
                                .padding(4)
                        }
                        Text(good.name)
                            .font(VFTypography.caption(11))
                            .foregroundStyle(VFColor.inkMuted)
                            .lineLimit(1)
                            .minimumScaleFactor(0.7)
                    }
                }
            }
        }
    }
}

#Preview {
    CardSheetContainer(title: "Inventory", systemImage: "shippingbox.fill") {
        InventorySheetView(goods: [
            InventoryGood(name: "Wheat", systemImage: "leaf.fill", quantity: 24, isRaw: true),
            InventoryGood(name: "Carrot", systemImage: "carrot.fill", quantity: 9, isRaw: true),
            InventoryGood(name: "Flour", systemImage: "circle.grid.cross.fill", quantity: 6, isRaw: false),
            InventoryGood(name: "Bread", systemImage: "takeoutbag.and.cup.and.straw.fill", quantity: 3, isRaw: false)
        ])
    }
}
