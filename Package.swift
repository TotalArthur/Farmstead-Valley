// swift-tools-version: 5.9
import PackageDescription

let package = Package(
    name: "ValleyFarmstead",
    defaultLocalization: "en",
    platforms: [
        .iOS(.v17)
    ],
    products: [
        .library(
            name: "ValleyFarmstead",
            targets: ["ValleyFarmstead"]
        )
    ],
    targets: [
        .target(
            name: "ValleyFarmstead"
        ),
        .testTarget(
            name: "ValleyFarmsteadTests",
            dependencies: ["ValleyFarmstead"]
        )
    ]
)
