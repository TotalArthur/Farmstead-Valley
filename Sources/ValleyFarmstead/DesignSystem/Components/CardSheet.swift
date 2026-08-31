import SwiftUI

/// Shared chrome for every modal opened from the floating dock (Market,
/// Inventory, Quests, Social). Wraps content in a parchment card with a
/// title header and a close affordance, and is meant to be presented via
/// `.cardSheet(...)` below so every destination maps cleanly onto a native
/// iOS half-sheet.
struct CardSheetContainer<Content: View>: View {
    var title: String
    var systemImage: String
    @Environment(\.dismiss) private var dismiss
    @ViewBuilder var content: () -> Content

    var body: some View {
        VStack(spacing: 0) {
            header
            Divider()
                .overlay(VFColor.parchmentShadow)
            ScrollView {
                content()
                    .padding(VFMetrics.spacingL)
            }
        }
        .background(VFColor.parchmentGradient)
        .presentationDetents([.medium, .large])
        .presentationDragIndicator(.visible)
        .presentationCornerRadius(VFMetrics.cardCornerRadius)
        .presentationBackground(VFColor.parchment)
    }

    private var header: some View {
        HStack(spacing: VFMetrics.spacingS) {
            Image(systemName: systemImage)
                .font(.title2)
                .foregroundStyle(VFColor.woodBase)
            Text(title)
                .font(VFTypography.title(22))
                .foregroundStyle(VFColor.ink)
            Spacer()
            Button {
                dismiss()
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .font(.title2)
                    .foregroundStyle(VFColor.inkMuted)
            }
        }
        .padding(.horizontal, VFMetrics.spacingL)
        .padding(.vertical, VFMetrics.spacingM)
    }
}

/// Convenience modifier: presents `content` as a card-style half-sheet
/// bound to `isPresented`. This is the one entry point `FloatingDock`
/// destinations and any future modal should use, so every card-based
/// sheet in the app stays visually and behaviorally consistent.
extension View {
    func cardSheet<SheetContent: View>(
        isPresented: Binding<Bool>,
        title: String,
        systemImage: String,
        @ViewBuilder content: @escaping () -> SheetContent
    ) -> some View {
        sheet(isPresented: isPresented) {
            CardSheetContainer(title: title, systemImage: systemImage) {
                content()
            }
        }
    }
}
