import SwiftUI

/// The main game screen: sky/grass background, the tile grid filling the
/// scrollable field area, the fixed `TopHUDBar`, and the `FloatingDock`
/// anchored above the bottom safe area. Dock taps present the four card
/// sheets as native half-sheets via `.cardSheet`.
struct FarmHomeView: View {
    @State private var resources = PlayerResources.preview
    @State private var activeDestination: DockDestination?
    @State private var selectedCellID: FarmCell.ID?
    @State private var cells: [FarmCell] = FarmHomeView.sampleCells

    var body: some View {
        ZStack {
            VFColor.grassGradient.ignoresSafeArea()

            VStack(spacing: 0) {
                TopHUDBar(resources: resources)

                ScrollView {
                    FarmGridView(
                        cells: cells,
                        columns: 6,
                        selectedCellID: $selectedCellID,
                        onHarvest: harvest,
                        onSelect: { selectedCellID = $0 }
                    )
                    .padding(VFMetrics.spacingM)
                }
            }

            VStack {
                Spacer()
                FloatingDock(active: activeDestination) { destination in
                    activeDestination = destination
                }
                .padding(.bottom, VFMetrics.spacingM)
            }
        }
        .cardSheet(
            isPresented: Binding(
                get: { activeDestination == .market },
                set: { if !$0 { activeDestination = nil } }
            ),
            title: "Market",
            systemImage: "cart.fill"
        ) {
            MarketSheetView(listings: [])
        }
        .cardSheet(
            isPresented: Binding(
                get: { activeDestination == .inventory },
                set: { if !$0 { activeDestination = nil } }
            ),
            title: "Inventory",
            systemImage: "shippingbox.fill"
        ) {
            InventorySheetView(goods: [])
        }
        .cardSheet(
            isPresented: Binding(
                get: { activeDestination == .quests },
                set: { if !$0 { activeDestination = nil } }
            ),
            title: "Quests",
            systemImage: "scroll.fill"
        ) {
            QuestsSheetView(orders: [])
        }
        .cardSheet(
            isPresented: Binding(
                get: { activeDestination == .social },
                set: { if !$0 { activeDestination = nil } }
            ),
            title: "Social",
            systemImage: "person.2.fill"
        ) {
            SocialSheetView(neighbors: [])
        }
    }

    private func harvest(cellID: FarmCell.ID) {
        guard resources.spendEnergy(1) else { return }
        guard let index = cells.firstIndex(where: { $0.id == cellID }) else { return }
        if case .plot(let state, _) = cells[index].content {
            cells[index].content = .plot(state: state, crop: nil)
        }
    }

    private static var sampleCells: [FarmCell] {
        var result: [FarmCell] = []
        result.append(FarmCell(content: .plot(state: .watered, crop: Crop(type: .wheat, stage: .ready))))
        result.append(FarmCell(content: .plot(state: .watered, crop: Crop(type: .wheat, stage: .growing))))
        result.append(FarmCell(content: .plot(state: .watered, crop: Crop(type: .carrot, stage: .seedling))))
        result.append(FarmCell(content: .plot(state: .tilled, crop: nil)))
        result.append(FarmCell(content: .plot(state: .empty, crop: nil)))
        result.append(FarmCell(content: .building(name: "Mill", systemImage: "circle.grid.cross.fill", status: .idle)))
        while result.count < 24 {
            result.append(FarmCell(content: .plot(state: .empty, crop: nil)))
        }
        return result
    }
}

#Preview {
    FarmHomeView()
}
