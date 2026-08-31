import Foundation
import SwiftUI

/// What occupies a single grid cell.
enum PlotContent {
    case plot(state: PlotState, crop: Crop?)
    case building(name: String, systemImage: String, status: ProcessingStatus)
}

struct FarmCell: Identifiable {
    let id: UUID = UUID()
    var content: PlotContent
}

/// The core tile-based grid, per the brief's `LazyVGrid`-based field layout.
/// A top-down grid of plots and crafting buildings; tapping a plot selects
/// it (for plant/water/harvest actions the host screen wires up), tapping a
/// ready crop harvests it directly, tapping a building opens its detail.
struct FarmGridView: View {
    var cells: [FarmCell]
    var columns: Int = 6
    @Binding var selectedCellID: FarmCell.ID?
    var onHarvest: (FarmCell.ID) -> Void = { _ in }
    var onSelect: (FarmCell.ID) -> Void = { _ in }
    var onTapBuilding: (FarmCell.ID) -> Void = { _ in }

    private var gridColumns: [GridItem] {
        Array(repeating: GridItem(.flexible(), spacing: VFMetrics.spacingXS), count: columns)
    }

    var body: some View {
        LazyVGrid(columns: gridColumns, spacing: VFMetrics.spacingXS) {
            ForEach(cells) { cell in
                switch cell.content {
                case .plot(let state, let crop):
                    PlotTileView(state: state, isSelected: selectedCellID == cell.id) {
                        if let crop {
                            CropView(crop: crop) { onHarvest(cell.id) }
                                .padding(4)
                        }
                    }
                    .onTapGesture { onSelect(cell.id) }

                case .building(let name, let icon, let status):
                    CraftingBuildingView(name: name, systemImage: icon, status: status) {
                        onTapBuilding(cell.id)
                    }
                }
            }
        }
    }
}

#Preview {
    FarmGridView(
        cells: [
            FarmCell(content: .plot(state: .empty, crop: nil)),
            FarmCell(content: .plot(state: .tilled, crop: nil)),
            FarmCell(content: .plot(state: .watered, crop: Crop(type: .wheat, stage: .seedling))),
            FarmCell(content: .plot(state: .watered, crop: Crop(type: .wheat, stage: .growing))),
            FarmCell(content: .plot(state: .watered, crop: Crop(type: .wheat, stage: .ready))),
            FarmCell(content: .building(name: "Mill", systemImage: "circle.grid.cross.fill", status: .idle))
        ],
        columns: 3,
        selectedCellID: .constant(nil)
    )
    .padding()
    .background(VFColor.grassGradient)
}
