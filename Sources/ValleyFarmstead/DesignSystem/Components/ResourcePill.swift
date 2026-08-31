import Foundation
import SwiftUI

/// Coin / gem style counter chip used in the HUD. A tinted capsule with an
/// icon and a bold numeric readout, plus an optional "+" affordance that
/// opens the store (tapping a gem pill, for instance).
struct ResourcePill: View {
    var iconSystemName: String
    var iconColor: Color
    var iconShadow: Color
    var value: Int
    var showsAddButton: Bool = true
    var onAdd: (() -> Void)? = nil

    var body: some View {
        HStack(spacing: VFMetrics.spacingXS) {
            ZStack {
                Circle()
                    .fill(iconShadow)
                Circle()
                    .fill(iconColor)
                    .padding(2)
                Image(systemName: iconSystemName)
                    .font(.system(size: 12, weight: .bold))
                    .foregroundStyle(VFColor.ink.opacity(0.65))
            }
            .frame(width: 22, height: 22)

            Text(value.formatted())
                .font(VFTypography.counter())
                .foregroundStyle(VFColor.cream)
                .contentTransition(.numericText())
                .lineLimit(1)
                .minimumScaleFactor(0.7)

            if showsAddButton {
                Button {
                    onAdd?()
                } label: {
                    Image(systemName: "plus.circle.fill")
                        .font(.system(size: 16))
                        .foregroundStyle(VFColor.wheatRipe)
                }
            }
        }
        .padding(.horizontal, VFMetrics.spacingS)
        .padding(.vertical, 4)
        .background(
            Capsule()
                .fill(VFColor.woodDark.opacity(0.55))
        )
        .overlay(
            Capsule()
                .stroke(VFColor.woodDark, lineWidth: 1.5)
        )
    }
}

#Preview {
    HStack {
        ResourcePill(iconSystemName: "dollarsign", iconColor: VFColor.coin, iconShadow: VFColor.coinShadow, value: 12_450)
        ResourcePill(iconSystemName: "diamond.fill", iconColor: VFColor.gem, iconShadow: VFColor.gemShadow, value: 86)
    }
    .padding()
    .background(VFColor.woodGradient)
}
