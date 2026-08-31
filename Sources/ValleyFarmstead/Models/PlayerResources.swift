import Observation

/// Observable player resource state driving the HUD. In the real app this
/// would be backed by a persistence/sync layer; for design purposes it is
/// a plain in-memory model so views can bind to it directly.
@Observable
final class PlayerResources {
    var energy: Int
    var maxEnergy: Int
    var coins: Int
    var gems: Int
    var level: Int
    var levelProgress: Double

    init(
        energy: Int,
        maxEnergy: Int,
        coins: Int,
        gems: Int,
        level: Int,
        levelProgress: Double
    ) {
        self.energy = energy
        self.maxEnergy = maxEnergy
        self.coins = coins
        self.gems = gems
        self.level = level
        self.levelProgress = levelProgress
    }

    /// Attempts to spend `amount` energy. Returns `false` (no-op) if the
    /// player doesn't have enough — callers should surface a "not enough
    /// energy" affordance rather than letting energy go negative.
    @discardableResult
    func spendEnergy(_ amount: Int) -> Bool {
        guard energy >= amount else { return false }
        energy -= amount
        return true
    }

    static var preview: PlayerResources {
        PlayerResources(energy: 14, maxEnergy: 20, coins: 12_450, gems: 86, level: 14, levelProgress: 0.62)
    }
}
