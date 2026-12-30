import Foundation

struct NoteEvent: Codable, Hashable { let midi: Int; let name: String; let hand: String }
struct Step: Codable, Hashable { let beat: Double; let bar: Int; let notes: [NoteEvent] }
struct Song: Codable, Identifiable, Hashable { let id: String; let title: String; let bars: Int; let steps: [Step] }

enum SongLibrary {
    /// songs.json is exported from the web app with `node tests/export-songs.mjs`, so both apps share one source of truth.
    static let all: [Song] = {
        guard let url = Bundle.main.url(forResource: "songs", withExtension: "json"),
              let data = try? Data(contentsOf: url),
              let songs = try? JSONDecoder().decode([Song].self, from: data) else { return [] }
        return songs
    }()
}
