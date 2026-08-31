import SwiftUI

/// A processing-chain building (mill, bakery, dairy, etc.) placed on the
/// grid like any other tile, per the brief's "wheat → flour → bread"
/// chains. Rendered as a small painted structure with a status ribbon
/// showing whether it's idle, actively processing, or has finished output
/// waiting to be collected.
enum ProcessingStatus {
    case idle
    case processing(progress: Double)
    case finished
}

struct CraftingBuildingView: View {
    var name: String
    var systemImage: String
    var status: ProcessingStatus
    var onTap: () -> Void = {}

    var body: some View {
        Button(action: onTap) {
            ZStack {
                RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                    .fill(VFColor.grassGradient)

                VStack(spacing: 4) {
                    ZStack {
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(VFColor.barnRedShadow)
                            .offset(y: 3)
                        RoundedRectangle(cornerRadius: 8, style: .continuous)
                            .fill(VFColor.barnRed)
                        Image(systemName: systemImage)
                            .font(.system(size: 20, weight: .bold))
                            .foregroundStyle(VFColor.fenceWhite)
                    }
                    .frame(width: 40, height: 40)

                    Text(name)
                        .font(VFTypography.caption())
                        .foregroundStyle(VFColor.ink)
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                }
                .padding(6)

                statusBadge
                    .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .topTrailing)
                    .padding(4)
            }
        }
        .buttonStyle(.plain)
        .aspectRatio(1, contentMode: .fit)
    }

    @ViewBuilder
    private var statusBadge: some View {
        switch status {
        case .idle:
            EmptyView()
        case .processing(let progress):
            ZStack {
                Circle().stroke(VFColor.woodDark, lineWidth: 3)
                Circle()
                    .trim(from: 0, to: max(0.03, progress))
                    .stroke(VFColor.energy, style: StrokeStyle(lineWidth: 3, lineCap: .round))
                    .rotationEffect(.degrees(-90))
            }
            .frame(width: 18, height: 18)
        case .finished:
            Image(systemName: "checkmark.seal.fill")
                .font(.system(size: 18))
                .foregroundStyle(VFColor.success)
                .background(Circle().fill(.white).padding(1))
        }
    }
}

#Preview {
    HStack(spacing: 12) {
        CraftingBuildingView(name: "Mill", systemImage: "circle.grid.cross.fill", status: .idle)
        CraftingBuildingView(name: "Bakery", systemImage: "flame.fill", status: .processing(progress: 0.4))
        CraftingBuildingView(name: "Bakery", systemImage: "flame.fill", status: .finished)
    }
    .padding()
    .background(VFColor.grassGradient)
}
