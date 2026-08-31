import SwiftUI

/// Central color palette for Valley Farmstead.
///
/// Derived from the art-direction reference (`image_1f940f.jpg`): a dense
/// isometric farm village rendered with soft-shaded volume and drop shadows.
///
/// Key reading of the reference: "grounded, not ultra-cartoonish" describes
/// the *rendering* (painted forms with real volume, shading, and dense
/// environmental detail) — **not** the saturation. The reference is highly
/// saturated and cheerful: bright lawn greens, punchy cyan water, saturated
/// barn red. Large surfaces stay vivid rather than muted; depth comes from
/// value contrast (highlight/base/shadow triples) instead of desaturation.
///
/// Every environment color is therefore authored as a 3-stop ramp so painted
/// forms can be shaded consistently. See `DESIGN.md` for full rationale.
enum VFColor {

    // MARK: Terrain — grass

    static let grassHighlight = Color(hex: 0x9ACD4E)
    static let grassBase = Color(hex: 0x7EB53F)
    static let grassShadow = Color(hex: 0x558B2F)

    // MARK: Terrain — conifer / tree masses

    static let pineHighlight = Color(hex: 0x4E8A45)
    static let pineBase = Color(hex: 0x3E7440)
    static let pineShadow = Color(hex: 0x2F5D34)

    // MARK: Terrain — soil, paths, tilled plots

    static let pathHighlight = Color(hex: 0xD8B47A)
    static let pathBase = Color(hex: 0xC49A5F)
    static let pathShadow = Color(hex: 0xA87B48)

    static let soilHighlight = Color(hex: 0xA0703F)
    static let soilBase = Color(hex: 0x8B5E3C)
    static let soilShadow = Color(hex: 0x6B4429)
    /// Freshly watered soil reads darker and slightly cooler.
    static let soilWatered = Color(hex: 0x5A3A26)

    // MARK: Terrain — water & rock

    static let waterHighlight = Color(hex: 0x6FD2EA)
    static let waterBase = Color(hex: 0x48BEDC)
    static let waterShadow = Color(hex: 0x2E9BC0)

    static let rockHighlight = Color(hex: 0xC9BCA3)
    static let rockBase = Color(hex: 0xB5A88E)
    static let rockShadow = Color(hex: 0x8F846D)

    // MARK: Crops & harvest accents

    static let wheatRipe = Color(hex: 0xF2D75A)
    static let wheatBase = Color(hex: 0xE3C13C)
    static let sproutGreen = Color(hex: 0x8FC44C)
    static let leafGreen = Color(hex: 0x5FA038)
    static let lavender = Color(hex: 0x9B7BC4)
    static let berryRed = Color(hex: 0xC94236)
    static let pumpkinOrange = Color(hex: 0xE8863A)

    // MARK: Structures — barns, fences, roofs

    static let barnRed = Color(hex: 0xC0392B)
    static let barnRedShadow = Color(hex: 0xA8322A)
    static let fenceWhite = Color(hex: 0xFAF7EC)

    // MARK: UI chrome — HUD bar, dock, card sheets

    /// Warm parchment for card sheets and modal backgrounds.
    static let parchment = Color(hex: 0xFBF1DC)
    static let parchmentShadow = Color(hex: 0xE9D8B4)

    /// Barn-wood brown for HUD and dock chrome — reads as a painted wooden
    /// plank against the vivid terrain without competing with it.
    static let woodLight = Color(hex: 0x9C6A46)
    static let woodBase = Color(hex: 0x7A4B32)
    static let woodDark = Color(hex: 0x5C3722)

    static let cream = Color(hex: 0xFFF8E8)
    static let ink = Color(hex: 0x3E2C22)
    static let inkMuted = Color(hex: 0x6B5646)

    // MARK: Semantic / resource colors

    static let energy = Color(hex: 0x63C15B)
    static let energyTrack = Color(hex: 0x2E4A28)
    static let coin = Color(hex: 0xF2C230)
    static let coinShadow = Color(hex: 0xB5860F)
    static let gem = Color(hex: 0x5FC9E8)
    static let gemShadow = Color(hex: 0x2C8FB0)
    static let star = Color(hex: 0xFFD34D)

    static let danger = Color(hex: 0xC94F3D)
    static let success = Color(hex: 0x5FA84B)

    // MARK: Gradients

    /// Vertical wood grain for the HUD bar and dock.
    static var woodGradient: LinearGradient {
        LinearGradient(
            colors: [woodLight, woodBase, woodDark],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    /// Card-sheet background.
    static var parchmentGradient: LinearGradient {
        LinearGradient(
            colors: [cream, parchment],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    /// Base ground fill behind the plot grid.
    static var grassGradient: LinearGradient {
        LinearGradient(
            colors: [grassHighlight, grassBase, grassShadow],
            startPoint: .top,
            endPoint: .bottom
        )
    }

    /// Soil fill for an untilled plot tile.
    static var soilGradient: LinearGradient {
        LinearGradient(
            colors: [soilHighlight, soilBase, soilShadow],
            startPoint: .top,
            endPoint: .bottom
        )
    }
}

extension Color {
    init(hex: UInt32, opacity: Double = 1) {
        let red = Double((hex & 0xFF0000) >> 16) / 255
        let green = Double((hex & 0x00FF00) >> 8) / 255
        let blue = Double(hex & 0x0000FF) / 255
        self.init(red: red, green: green, blue: blue, opacity: opacity)
    }
}
