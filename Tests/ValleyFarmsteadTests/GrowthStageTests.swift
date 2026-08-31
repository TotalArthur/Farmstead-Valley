import XCTest
@testable import ValleyFarmstead

/// Minimal smoke tests for the model layer. The design system itself is
/// verified visually via SwiftUI Previews (see each view file); these
/// tests cover plain logic that's easy to regress silently.
final class GrowthStageTests: XCTestCase {
    func testGrowthStageOrdering() {
        XCTAssertLessThan(GrowthStage.seedling, GrowthStage.growing)
        XCTAssertLessThan(GrowthStage.growing, GrowthStage.ready)
    }

    func testOnlyReadyStageIsHarvestable() {
        for stage in GrowthStage.allCases {
            XCTAssertEqual(stage.isHarvestable, stage == .ready)
        }
    }

    func testSpendEnergyFailsWhenInsufficient() {
        let resources = PlayerResources(energy: 1, maxEnergy: 20, coins: 0, gems: 0, level: 1, levelProgress: 0)
        XCTAssertFalse(resources.spendEnergy(2))
        XCTAssertEqual(resources.energy, 1, "Energy must not go negative or partially deduct on failure")
    }

    func testSpendEnergySucceedsAndDeducts() {
        let resources = PlayerResources(energy: 5, maxEnergy: 20, coins: 0, gems: 0, level: 1, levelProgress: 0)
        XCTAssertTrue(resources.spendEnergy(2))
        XCTAssertEqual(resources.energy, 3)
    }
}
