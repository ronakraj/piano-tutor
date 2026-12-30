// swift-tools-version: 5.9
// Swift Playgrounds app package. Open this folder in Swift Playgrounds on the iPad (or Xcode on a Mac).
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
            displayVersion: "0.1",
            bundleVersion: "1",
            appIcon: .placeholder(icon: .music),
            accentColor: .presetColor(.brown),
            supportedDeviceFamilies: [.pad],
            supportedInterfaceOrientations: [.portrait, .landscapeRight, .landscapeLeft],
            capabilities: [.bluetoothAlways(purposeString: "Piano Tutor connects to your piano over Bluetooth MIDI.")]
        )
    ],
    targets: [
        .executableTarget(name: "AppModule", path: ".", resources: [.process("Resources")])
    ]
)
