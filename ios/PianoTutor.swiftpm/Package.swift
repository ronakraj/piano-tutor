// swift-tools-version: 5.9
// Piano Tutor as a real iPad app. Open this folder in Swift Playgrounds on the iPad (or Xcode on a Mac) and press Run.
import PackageDescription
import AppleProductTypes

let package = Package(
    name: "Piano Tutor",
    platforms: [.iOS("17.0")],
    products: [
        .iOSApplication(
            name: "Piano Tutor",
            targets: ["AppModule"],
            bundleIdentifier: "io.github.ronakraj.pianotutor",
            displayVersion: "1.0",
            bundleVersion: "1",
            appIcon: .placeholder(icon: .music),
            accentColor: .presetColor(.brown),
            supportedDeviceFamilies: [.pad],
            supportedInterfaceOrientations: [.portrait, .portraitUpsideDown, .landscapeRight, .landscapeLeft],
            capabilities: [.bluetoothAlways(purposeString: "Piano Tutor connects to your piano over Bluetooth MIDI.")]
        )
    ],
    targets: [
        .executableTarget(
            name: "AppModule",
            path: ".",
            exclude: ["README.md"],
            resources: [.copy("Resources/web"), .copy("Resources/native-midi.js")]
        )
    ]
)
