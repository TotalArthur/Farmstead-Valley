import SwiftUI

/// App entry point. `ValleyFarmstead` is built as a Swift Package library
/// target so its views can be previewed and reused independently; a thin
/// iOS app target would import this module and present `ValleyFarmsteadRootView`.
public struct ValleyFarmsteadRootView: View {
    public init() {}

    public var body: some View {
        FarmHomeView()
            .preferredColorScheme(.light)
    }
}

#Preview {
    ValleyFarmsteadRootView()
}
