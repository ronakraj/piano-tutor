import CoreMIDI
import CoreAudioKit
import SwiftUI

/// Listens to every MIDI source (USB or Bluetooth) and publishes note-on / note-off events.
final class MIDIListener: ObservableObject {
    @Published var sources: [String] = []
    @Published var held: Set<Int> = []
    var onNote: ((Int) -> Void)?

    private var client = MIDIClientRef()
    private var port = MIDIPortRef()

    init() {
        MIDIClientCreateWithBlock("PianoTutor" as CFString, &client) { [weak self] _ in
            DispatchQueue.main.async { self?.connectAll() }      // a device was added or removed
        }
        MIDIInputPortCreateWithProtocol(client, "in" as CFString, ._1_0, &port) { [weak self] list, _ in
            self?.handle(list)
        }
        connectAll()
    }

    func connectAll() {
        var names: [String] = []
        for i in 0..<MIDIGetNumberOfSources() {
            let src = MIDIGetSource(i)
            MIDIPortConnectSource(port, src, nil)
            var name: Unmanaged<CFString>?
            MIDIObjectGetStringProperty(src, kMIDIPropertyDisplayName, &name)
            names.append((name?.takeRetainedValue() as String?) ?? "MIDI source")
        }
        sources = names
    }

    private func handle(_ list: UnsafePointer<MIDIEventList>) {
        for packet in list.unsafeSequence() {
            let words = packet.words()
            for w in words {
                let status = (w >> 16) & 0xF0, note = Int((w >> 8) & 0x7F), vel = w & 0x7F
                DispatchQueue.main.async {
                    if status == 0x90 && vel > 0 { self.held.insert(note); self.onNote?(note) }
                    else if status == 0x80 || (status == 0x90 && vel == 0) { self.held.remove(note) }
                }
            }
        }
    }
}

/// Apple's own Bluetooth MIDI pairing screen (find "FP-10" and tap Connect).
struct BluetoothMIDIView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> UINavigationController {
        UINavigationController(rootViewController: CABTMIDICentralViewController())
    }
    func updateUIViewController(_ vc: UINavigationController, context: Context) {}
}
