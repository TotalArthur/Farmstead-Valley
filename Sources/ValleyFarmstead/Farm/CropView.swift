import SwiftUI

/// Renders a planted crop at its current `GrowthStage`. This is a
/// programmatic stand-in for final painted crop art (a cluster of tapered
/// capsules scaled by `heightFraction`, colored by blending seedling green
/// toward the crop's ripe color) — it establishes the silhouette and
/// motion language real art should match: narrow + green early, full +
/// saturated + gently bobbing when ready to harvest.
struct CropView: View {
    var crop: Crop
    var onHarvest: (() -> Void)? = nil

    @State private var bob = false

    var body: some View {
        GeometryReader { proxy in
            let side = min(proxy.size.width, proxy.size.height)
            let height = side * crop.stage.heightFraction

            VStack {
                Spacer(minLength: 0)
                blades(height: height, side: side)
                    .offset(y: crop.stage.isHarvestable && bob ? -3 : 0)
                    .animation(
                        crop.stage.isHarvestable
                            ? .easeInOut(duration: 1.1).repeatForever(autoreverses: true)
                            : .default,
                        value: bob
                    )
            }
            .frame(width: proxy.size.width, height: proxy.size.height, alignment: .bottom)
        }
        .onAppear { bob = true }
        .onTapGesture {
            if crop.stage.isHarvestable {
                onHarvest?()
            }
        }
        .accessibilityLabel("\(crop.type.displayName), \(crop.stage.label)")
    }

    @ViewBuilder
    private func blades(height: CGFloat, side: CGFloat) -> some View {
        let bladeCount = 3
        let color = crop.stage.isHarvestable ? crop.type.ripeColor : VFColor.sproutGreen.opacity(0.9)

        HStack(alignment: .bottom, spacing: side * 0.06) {
            ForEach(0..<bladeCount, id: \.self) { index in
                Capsule()
                    .fill(color)
                    .frame(width: side * 0.14, height: height * (index == 1 ? 1.0 : 0.75))
            }
        }
        .shadow(color: crop.stage.isHarvestable ? color.opacity(0.5) : .clear, radius: 4)
    }
}

#Preview {
    HStack(spacing: 12) {
        ForEach(GrowthStage.allCases, id: \.self) { stage in
            PlotTileView(state: .tilled) {
                CropView(crop: Crop(type: .wheat, stage: stage))
                    .padding(6)
            }
        }
    }
    .padding()
    .background(VFColor.grassGradient)
}
