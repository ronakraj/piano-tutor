import SwiftUI

@main
struct PianoTutorApp: App {
    @StateObject private var midi = MIDIListener()
    var body: some Scene {
        WindowGroup {
            SongListView().environmentObject(midi)
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }   // keep the iPad awake
        }
    }
}
