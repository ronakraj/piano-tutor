# Piano Tutor — iPad app

The whole Piano Tutor app, running on the iPad from files inside the app. Nothing is online: no website, no Web MIDI Browser. It connects to the piano over Bluetooth with Apple's own MIDI system.

## Install
1. Install **Swift Playgrounds** from the App Store (free).
2. Save `PianoTutor.swiftpm.zip` to Files, tap it to unzip, then tap `PianoTutor.swiftpm` — it opens in Swift Playgrounds.
3. Tap ▶ **Run**. Allow Bluetooth when asked.
4. Tap **Connect piano**. Apple's Bluetooth MIDI screen opens: tap **FP-10**, wait for "Connected", then **Done**.

To keep it on the Home Screen: in Swift Playgrounds open the app's menu (…) → **Add to Home Screen**.

## Move your progress across (once)
Progress doesn't copy over by itself — the app keeps its own storage.
1. In the old app (Web MIDI Browser): ☰ → **Back up progress** → **Save backup file** → Save to Files.
2. In this app: ☰ → **Back up progress** → **Restore from a file** → pick that file.

## Updating
Claude rebuilds `PianoTutor.swiftpm.zip` after each change. Unzip the new one and open it; your progress stays (it's tied to the app, not the files). If Swift Playgrounds asks, choose **Replace**.

## For Claude
`Resources/web/` is a copy of the web app. After changing the web app run `node tests/sync-ios.mjs` (the regression tests fail if the copy is stale). The page gets Web MIDI from `Resources/native-midi.js` + `MIDIBridge.swift`.
