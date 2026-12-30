# Piano Tutor for iPad (native fallback)

A small native app to fall back on if Web MIDI Browser ever stops working. It talks to the piano with Apple's own CoreMIDI, so it needs no special browser.

**What it does:** connects to the FP-10 over Bluetooth (Apple's pairing screen), lists every book song, shows the next notes for each hand, waits for you to play them, and counts mistakes per bar. The iPad stays awake while it's open.

**What it doesn't do (yet):** draw sheet music, the coach, Free mode, warm-ups, progress history. The web app is still the main app.

## Install on the iPad
1. Install **Swift Playgrounds** from the App Store (free).
2. Get the `PianoTutor.swiftpm` folder onto the iPad: download the repo as a ZIP from GitHub in Safari, unzip it in Files, then open `ios/PianoTutor.swiftpm` with Swift Playgrounds.
3. Tap ▶ Run. The first time, allow Bluetooth.
4. Tap **Connect a Bluetooth piano**, pick FP-10, tap Connect.

## Updating the songs
`Resources/songs.json` is exported from the web app's songs, so the two never drift apart:

```
node tests/export-songs.mjs
```

This code was written without an iPad or Swift compiler to hand, so expect to fix a small error or two the first time Swift Playgrounds builds it.
