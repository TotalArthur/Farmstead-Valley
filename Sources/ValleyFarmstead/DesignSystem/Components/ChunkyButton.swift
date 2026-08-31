import SwiftUI

/// A thick, rounded, drop-shadowed button used for primary actions
/// (dock icons, sheet CTAs, plot actions). "Chunky" = generous corner
/// radius, a bold bottom-weighted shadow that reads as physical depth,
/// and a press state that nudges the button down into its shadow rather
/// than just dimming it.
struct ChunkyButton<Label: View>: View {
    var fill: Color
    var shadow: Color
    var action: () -> Void
    @ViewBuilder var label: () -> Label

    @State private var isPressed = false

    var body: some View {
        Button(action: action) {
            label()
                .padding(VFMetrics.spacingM)
                .background(
                    ZStack {
                        RoundedRectangle(cornerRadius: VFMetrics.pillCornerRadius, style: .continuous)
                            .fill(shadow)
                            .offset(y: isPressed ? 0 : 4)
                        RoundedRectangle(cornerRadius: VFMetrics.pillCornerRadius, style: .continuous)
                            .fill(fill)
                            .offset(y: isPressed ? 2 : 0)
                    }
                )
        }
        .buttonStyle(.plain)
        .simultaneousGesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in isPressed = true }
                .onEnded { _ in isPressed = false }
        )
        .animation(.spring(response: 0.2, dampingFraction: 0.6), value: isPressed)
    }
}

#Preview {
    ChunkyButton(fill: VFColor.wheatRipe, shadow: VFColor.coinShadow, action: {}) {
        Text("Harvest")
            .font(VFTypography.title(16))
            .foregroundStyle(VFColor.ink)
    }
    .padding()
}
