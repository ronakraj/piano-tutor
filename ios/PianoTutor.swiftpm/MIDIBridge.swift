import Foundation
import CoreMIDI

/// CoreMIDI on one side, the page's Web MIDI (via native-midi.js) on the other.
/// Ports are identified by their CoreMIDI unique ID.
final class MIDIBridge {
    var send: ((String) -> Void)?                 // runs JavaScript in the page

    private var client = MIDIClientRef()
    private var inPort = MIDIPortRef()
    private var outPort = MIDIPortRef()
    private var connected = Set<MIDIUniqueID>()
    private var sysex: [MIDIUniqueID: [UInt8]] = [:] // SysEx arrives in pieces; collected per source
    private let timebase: mach_timebase_info_data_t = { var t = mach_timebase_info_data_t(); mach_timebase_info(&t); return t }()

    init() {
        MIDIClientCreateWithBlock("PianoTutor" as CFString, &client) { [weak self] _ in
            DispatchQueue.main.async { self?.refresh() }          // a piano was connected or went away
        }
        MIDIInputPortCreateWithProtocol(client, "in" as CFString, ._1_0, &inPort) { [weak self] list, refCon in
            let uid = MIDIUniqueID(truncatingIfNeeded: Int(bitPattern: refCon))
            self?.receive(list, from: uid)
        }
        MIDIOutputPortCreate(client, "out" as CFString, &outPort)
    }

    private func uniqueID(_ obj: MIDIObjectRef) -> MIDIUniqueID {
        var id: MIDIUniqueID = 0; MIDIObjectGetIntegerProperty(obj, kMIDIPropertyUniqueID, &id); return id
    }
    private func name(_ obj: MIDIObjectRef) -> String {
        var s: Unmanaged<CFString>?
        MIDIObjectGetStringProperty(obj, kMIDIPropertyDisplayName, &s)
        return (s?.takeRetainedValue() as String?) ?? "MIDI device"
    }

    /// Listen to every source, then tell the page which ports exist.
    func refresh() {
        for i in 0..<MIDIGetNumberOfSources() {
            let src = MIDIGetSource(i), id = uniqueID(src)
            if !connected.contains(id), id != 0 {
                MIDIPortConnectSource(inPort, src, UnsafeMutableRawPointer(bitPattern: Int(id)))
                connected.insert(id)
            }
        }
        publishPorts()
    }

    func publishPorts() {
        func list(_ count: Int, _ get: (Int) -> MIDIEndpointRef) -> [[String: Any]] {
            (0..<count).map { let e = get($0); return ["id": Int(uniqueID(e)), "name": name(e)] }
        }
        let ports: [String: Any] = [
            "inputs": list(MIDIGetNumberOfSources()) { MIDIGetSource($0) },
            "outputs": list(MIDIGetNumberOfDestinations()) { MIDIGetDestination($0) }
        ]
        guard let data = try? JSONSerialization.data(withJSONObject: ports), let json = String(data: data, encoding: .utf8) else { return }
        send?("window.__nativeMIDI&&__nativeMIDI.ports(\(json))")
    }

    /// Universal MIDI Packets (MIDI 1.0 protocol) → plain MIDI bytes for the page.
    private func receive(_ list: UnsafePointer<MIDIEventList>, from uid: MIDIUniqueID) {
        var messages: [[UInt8]] = []
        for packet in list.unsafeSequence() {
            let count = Int(packet.pointee.wordCount)
            var words = [UInt32](repeating: 0, count: 64)
            withUnsafeBytes(of: packet.pointee.words) { raw in
                for i in 0..<min(64, raw.count / 4) { words[i] = raw.load(fromByteOffset: i * 4, as: UInt32.self) }
            }
            var i = 0
            while i < min(count, 64) {
                let w = words[i], type = w >> 28
                switch type {
                case 0x2:   // MIDI 1.0 channel voice: note on/off, controllers…
                    let st = UInt8((w >> 16) & 0xFF), d1 = UInt8((w >> 8) & 0x7F), d2 = UInt8(w & 0x7F)
                    messages.append((st & 0xF0 == 0xC0 || st & 0xF0 == 0xD0) ? [st, d1] : [st, d1, d2])
                    i += 1
                case 0x1:   // system real-time / common
                    messages.append([UInt8((w >> 16) & 0xFF)]); i += 1
                case 0x3:   // SysEx, up to 6 bytes per 64-bit packet
                    let w2 = i + 1 < 64 ? words[i + 1] : 0
                    let status = (w >> 20) & 0xF, n = Int((w >> 16) & 0xF)
                    let all: [UInt8] = [UInt8((w >> 8) & 0xFF), UInt8(w & 0xFF), UInt8(w2 >> 24), UInt8((w2 >> 16) & 0xFF), UInt8((w2 >> 8) & 0xFF), UInt8(w2 & 0xFF)]
                    let bytes = Array(all.prefix(min(n, 6)))
                    if status == 0 || status == 1 { sysex[uid] = [0xF0] + bytes } else { sysex[uid, default: [0xF0]] += bytes }
                    if status == 0 || status == 3 { messages.append((sysex[uid] ?? [0xF0]) + [0xF7]); sysex[uid] = nil }
                    i += 2
                case 0x4, 0x5: i += type == 0x4 ? 2 : 4
                default: i += 1
                }
            }
        }
        guard !messages.isEmpty, let data = try? JSONSerialization.data(withJSONObject: messages.map { $0.map(Int.init) }),
              let json = String(data: data, encoding: .utf8) else { return }
        DispatchQueue.main.async { self.send?("window.__nativeMIDI&&__nativeMIDI.message(\(uid),\(json))") }
    }

    /// Plain MIDI bytes from the page → a destination, optionally a few milliseconds from now (metronome clicks).
    func send(port: MIDIUniqueID, bytes: [UInt8], delayMs: Double) {
        guard !bytes.isEmpty else { return }
        var obj = MIDIObjectRef(), type = MIDIObjectType.other
        guard MIDIObjectFindByUniqueID(port, &obj, &type) == noErr, type == .destination else { return }
        let when: MIDITimeStamp = delayMs > 0
            ? mach_absolute_time() + UInt64(delayMs * 1_000_000) * UInt64(timebase.denom) / UInt64(timebase.numer)
            : 0
        let size = 64 + bytes.count
        let buffer = UnsafeMutableRawPointer.allocate(byteCount: size, alignment: 8)
        defer { buffer.deallocate() }
        let list = buffer.bindMemory(to: MIDIPacketList.self, capacity: 1)
        let packet = MIDIPacketListInit(list)
        _ = MIDIPacketListAdd(list, size, packet, when, bytes.count, bytes)
        MIDISend(outPort, MIDIEndpointRef(obj), list)
    }
}
