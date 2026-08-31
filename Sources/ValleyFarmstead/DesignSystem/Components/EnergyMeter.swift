import SwiftUI

/// Segmented energy bar for the HUD. Rendered as discrete pips (rather than
/// a smooth bar) so per-action energy costs are legible at a glance —
/// players should be able to tell "that harvest costs 2 pips" just by
/// looking, which a continuous gradient bar obscures.
struct EnergyMeter: View {
    var current: Int
    var maximum: Int
    var pipSpacing: CGFloat = 3

    var body: some View {
        HStack(spacing: VFMetrics.spacingXS) {
            Image(systemName: "bolt.fill")
                .font(.system(size: 15, weight: .bold))
                .foregroundStyle(VFColor.energy)
                .shadow(color: VFColor.energy.opacity(0.6), radius: 3)

            HStack(spacing: pipSpacing) {
                ForEach(0..<maximum, id: \.self) { index in
                    Capsule()
                        .fill(index < current ? VFColor.energy : VFColor.energyTrack)
                        .frame(width: 10, height: 14)
                }
            }
            .padding(.horizontal, VFMetrics.spacingS)
            .padding(.vertical, 5)
            .background(
                Capsule().fill(VFColor.woodDark.opacity(0.55))
            )
            .overlay(
                Capsule().stroke(VFColor.woodDark, lineWidth: 1.5)
            )

            Text("\(current)/\(maximum)")
                .font(VFTypography.caption())
                .foregroundStyle(VFColor.cream)
        }
    }
}

#Preview {
    EnergyMeter(current: 14, maximum: 20)
        .padding()
        .background(VFColor.woodGradient)
}
