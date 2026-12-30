import SwiftUI

struct SongListView: View {
    @EnvironmentObject var midi: MIDIListener
    @State private var pairing = false
    var body: some View {
        NavigationStack {
            List {
                Section("Piano") {
                    Text(midi.sources.isEmpty ? "No piano found yet" : midi.sources.joined(separator: ", "))
                        .foregroundStyle(midi.sources.isEmpty ? .secondary : .primary)
                    Button("Connect a Bluetooth piano") { pairing = true }
                }
                Section("Songs") {
                    ForEach(SongLibrary.all) { song in
                        NavigationLink(song.title) { PracticeView(song: song) }
                    }
                }
            }
            .navigationTitle("Piano Tutor")
            .sheet(isPresented: $pairing, onDismiss: { midi.connectAll() }) { BluetoothMIDIView() }
        }
    }
}

/// Typing-game practice: shows the next notes, waits for them, counts mistakes per bar.
struct PracticeView: View {
    let song: Song
    @EnvironmentObject var midi: MIDIListener
    @State private var index = 0
    @State private var pressed: Set<Int> = []
    @State private var mistakes: [Int: Int] = [:]
    @State private var flash: String?

    var step: Step? { index < song.steps.count ? song.steps[index] : nil }

    var body: some View {
        VStack(spacing: 28) {
            if let step {
                Text("Bar \(step.bar) of \(song.bars)").font(.headline).foregroundStyle(.secondary)
                HStack(spacing: 40) {
                    hand("Right hand", step.notes.filter { $0.hand == "R" })
                    hand("Left hand", step.notes.filter { $0.hand == "L" })
                }
                ProgressView(value: Double(index), total: Double(song.steps.count)).padding(.horizontal, 60)
                if let flash { Text(flash).foregroundStyle(.red) }
            } else {
                Text("Well done!").font(.largeTitle)
                let total = mistakes.values.reduce(0, +)
                Text(total == 0 ? "No mistakes." : "\(total) mistakes. Hardest bars: " +
                     mistakes.sorted { $0.value > $1.value }.prefix(3).map { "\($0.key)" }.joined(separator: ", "))
                Button("Play again") { index = 0; mistakes = [:] }.buttonStyle(.borderedProminent)
            }
        }
        .padding()
        .navigationTitle(song.title)
        .onAppear { midi.onNote = handle }
        .onDisappear { midi.onNote = nil }
    }

    func hand(_ label: String, _ notes: [NoteEvent]) -> some View {
        VStack {
            Text(label).font(.caption).foregroundStyle(.secondary)
            Text(notes.isEmpty ? "–" : notes.map(\.name).joined(separator: " "))
                .font(.system(size: 64, weight: .semibold, design: .serif))
        }
    }

    func handle(_ note: Int) {
        guard let step else { return }
        let want = Set(step.notes.map(\.midi))
        if want.contains(note) {
            pressed.insert(note); flash = nil
            if pressed.isSuperset(of: want) { pressed = []; index += 1 }
        } else {
            mistakes[step.bar, default: 0] += 1
            flash = "Not that one – look for \(step.notes.map(\.name).joined(separator: " + "))"
        }
    }
}
