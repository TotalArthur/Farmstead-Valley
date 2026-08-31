import SwiftUI

/// Main HUD: a fixed top bar over a painted wood-plank panel containing —
/// left to right — the energy meter, coin and gem counters, and the level
/// progress star. Sits above game content; safe-area padding is applied
/// by the caller (`FarmHomeView`) since the bar should extend under the
/// status bar / notch.
struct TopHUDBar: View {
    var resources: PlayerResources
    var onTapLevel: () -> Void = {}
    var onAddCoins: () -> Void = {}
    var onAddGems: () -> Void = {}

    var body: some View {
        HStack(spacing: VFMetrics.spacingM) {
            EnergyMeter(current: resources.energy, maximum: resources.maxEnergy)

            Spacer(minLength: VFMetrics.spacingS)

            ResourcePill(
                iconSystemName: "dollarsign",
                iconColor: VFColor.coin,
                iconShadow: VFColor.coinShadow,
                value: resources.coins,
                onAdd: onAddCoins
            )

            ResourcePill(
                iconSystemName: "diamond.fill",
                iconColor: VFColor.gem,
                iconShadow: VFColor.gemShadow,
                value: resources.gems,
                onAdd: onAddGems
            )

            LevelStarBadge(level: resources.level, progress: resources.levelProgress, onTap: onTapLevel)
        }
        .padding(.horizontal, VFMetrics.spacingM)
        .frame(height: VFMetrics.hudHeight)
        .background(VFColor.woodGradient)
        .overlay(alignment: .bottom) {
            Rectangle()
                .fill(VFColor.woodDark)
                .frame(height: 2)
        }
    }
}

#Preview {
    VStack(spacing: 0) {
        TopHUDBar(resources: .preview)
        Spacer()
    }
    .background(VFColor.grassGradient)
}
