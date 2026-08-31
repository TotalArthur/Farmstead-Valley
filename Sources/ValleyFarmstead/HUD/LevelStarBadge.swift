import SwiftUI

/// Level indicator: a star badge with a progress ring, matching the
/// "level progress star" called out in the brief. Tapping it is meant to
/// open a level/XP detail card (wired by the caller via `onTap`).
struct LevelStarBadge: View {
    var level: Int
    /// 0...1 progress toward the next level.
    var progress: Double
    var onTap: () -> Void = {}

    var body: some View {
        Button(action: onTap) {
            ZStack {
                Circle()
                    .stroke(VFColor.woodDark, lineWidth: 4)
                    .frame(width: 40, height: 40)

                Circle()
                    .trim(from: 0, to: max(0.02, min(progress, 1)))
                    .stroke(VFColor.star, style: StrokeStyle(lineWidth: 4, lineCap: .round))
                    .rotationEffect(.degrees(-90))
                    .frame(width: 40, height: 40)
                    .animation(.easeOut(duration: 0.3), value: progress)

                ZStack {
                    Image(systemName: "star.fill")
                        .font(.system(size: 26))
                        .foregroundStyle(VFColor.star)
                    Text("\(level)")
                        .font(VFTypography.counter(12))
                        .foregroundStyle(VFColor.ink)
                        .offset(y: 1)
                }
            }
        }
        .buttonStyle(.plain)
        .accessibilityLabel("Level \(level), \(Int(progress * 100)) percent to next level")
    }
}

#Preview {
    LevelStarBadge(level: 14, progress: 0.62)
        .padding()
        .background(VFColor.woodGradient)
}
