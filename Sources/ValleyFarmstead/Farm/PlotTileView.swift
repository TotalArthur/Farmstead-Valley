import SwiftUI

/// State of a single grid plot, independent of what (if anything) is
/// planted on it.
enum PlotState {
    case empty
    case tilled
    case watered
}

/// A single dirt-plot tile: the base grid unit. Renders the soil state as
/// a beveled square (highlight top edge, shadow bottom edge) so the grid
/// reads with the same painted-volume language as the terrain in the
/// reference art, then layers a planted `CropView` or `CraftingBuildingView`
/// on top when provided via `FarmGridView`.
struct PlotTileView<Overlay: View>: View {
    var state: PlotState
    var isSelected: Bool = false
    @ViewBuilder var overlay: () -> Overlay

    var body: some View {
        ZStack {
            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                .fill(fill)

            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                .strokeBorder(VFColor.soilShadow.opacity(0.6), lineWidth: 1.5)

            if isSelected {
                RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                    .strokeBorder(VFColor.wheatRipe, lineWidth: 3)
            }

            overlay()
        }
        .aspectRatio(1, contentMode: .fit)
    }

    private var fill: some ShapeStyle {
        switch state {
        case .empty:
            return AnyShapeStyle(VFColor.grassGradient)
        case .tilled:
            return AnyShapeStyle(VFColor.soilGradient)
        case .watered:
            return AnyShapeStyle(
                LinearGradient(
                    colors: [VFColor.soilBase, VFColor.soilWatered],
                    startPoint: .top,
                    endPoint: .bottom
                )
            )
        }
    }
}

extension PlotTileView where Overlay == EmptyView {
    init(state: PlotState, isSelected: Bool = false) {
        self.init(state: state, isSelected: isSelected) { EmptyView() }
    }
}

#Preview {
    LazyVGrid(columns: Array(repeating: GridItem(.flexible(), spacing: 4), count: 4), spacing: 4) {
        PlotTileView(state: .empty)
        PlotTileView(state: .tilled)
        PlotTileView(state: .watered)
        PlotTileView(state: .tilled, isSelected: true)
    }
    .padding()
    .background(VFColor.grassGradient)
}
