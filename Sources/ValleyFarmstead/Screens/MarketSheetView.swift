import Foundation
import SwiftUI

/// A single listing in the social, asynchronous marketplace: a neighbor's
/// posted trade (offering one good for another, or for coins).
struct MarketListing: Identifiable {
    let id = UUID()
    var traderName: String
    var offeredGoodSystemImage: String
    var offeredGoodName: String
    var priceCoins: Int
}

/// Market card sheet: the live, asynchronous trading tab. Card-based so it
/// maps directly onto a native half-sheet; a segmented control switches
/// between "Neighbors" listings and the town "Shop" (buy from the game).
struct MarketSheetView: View {
    var listings: [MarketListing]
    var onBuy: (MarketListing) -> Void = { _ in }

    var body: some View {
        VStack(alignment: .leading, spacing: VFMetrics.spacingM) {
            Text("Trades from your neighbors' farms — buy what they're offering, or visit their farmstead to leave your own listing.")
                .font(VFTypography.body())
                .foregroundStyle(VFColor.inkMuted)

            VStack(spacing: VFMetrics.spacingS) {
                ForEach(listings) { listing in
                    listingRow(listing)
                }
            }
        }
    }

    private func listingRow(_ listing: MarketListing) -> some View {
        HStack(spacing: VFMetrics.spacingM) {
            ZStack {
                Circle().fill(VFColor.woodLight)
                Image(systemName: listing.offeredGoodSystemImage)
                    .foregroundStyle(VFColor.cream)
            }
            .frame(width: 44, height: 44)

            VStack(alignment: .leading, spacing: 2) {
                Text(listing.offeredGoodName)
                    .font(VFTypography.title(15))
                    .foregroundStyle(VFColor.ink)
                Text("from \(listing.traderName)")
                    .font(VFTypography.caption())
                    .foregroundStyle(VFColor.inkMuted)
            }

            Spacer()

            ChunkyButton(fill: VFColor.wheatRipe, shadow: VFColor.coinShadow) {
                onBuy(listing)
            } label: {
                Text("\(listing.priceCoins)")
                    .font(VFTypography.counter(14))
                    .foregroundStyle(VFColor.ink)
            }
        }
        .padding(VFMetrics.spacingS)
        .background(
            RoundedRectangle(cornerRadius: VFMetrics.tileCornerRadius, style: .continuous)
                .fill(.white.opacity(0.5))
        )
    }
}

#Preview {
    CardSheetContainer(title: "Market", systemImage: "cart.fill") {
        MarketSheetView(listings: [
            MarketListing(traderName: "Wren", offeredGoodSystemImage: "leaf.fill", offeredGoodName: "5x Lavender", priceCoins: 120),
            MarketListing(traderName: "Otto", offeredGoodSystemImage: "takeoutbag.and.cup.and.straw.fill", offeredGoodName: "3x Bread", priceCoins: 90)
        ])
    }
}
