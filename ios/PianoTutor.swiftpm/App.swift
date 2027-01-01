import SwiftUI

// The whole Piano Tutor web app runs inside this app, from files bundled with it.
// Nothing is loaded from the internet, and Bluetooth MIDI goes through Apple's CoreMIDI.
@main
struct PianoTutorApp: App {
    var body: some Scene {
        WindowGroup {
            PianoWebView()
                .ignoresSafeArea(.container, edges: .bottom)
                .onAppear { UIApplication.shared.isIdleTimerDisabled = true }   // keep the iPad awake
        }
    }
}

struct PianoWebView: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebController { WebController() }
    func updateUIViewController(_ vc: WebController, context: Context) {}
}
