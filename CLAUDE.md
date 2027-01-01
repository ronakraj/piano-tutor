# Piano Tutor — notes for Claude

Raj's web app for learning piano from *Alfred's Basic Adult All-in-One Course, Book 1*, played on a Roland FP-10 over Bluetooth MIDI on an iPad (in the **Web MIDI Browser** app — Safari, Chrome and Bluefy on iOS have no Web MIDI). Raj runs it as a native iPad app (`ios/PianoTutor.swiftpm`, opened in Swift Playgrounds) so nothing needs to be public; the GitHub Pages site and the private claude.ai artifact mirror still work the same way.

## Before you edit — always
Several Claude sessions work on this repo. **Pull first, and never overwrite newer commits.**
```
git fetch origin && git status          # then rebase or reset onto origin/main before you start
```
If a push is rejected, fetch, rebase your change on top and re-test. Never force-push main.

## Layout
No build step, no dependencies. Three classic scripts share one global scope and load in this order:
| File | What's in it |
|---|---|
| `index.html` | markup + all CSS, the security policy (CSP) meta tag |
| `core.js` | helpers (`$`, `el`, note names), MusicXML parsing (`parseScore`, repeat unrolling, `.mxl` unzip), the song shorthand builder `buildXML` |
| `songs.js` | `DEMOS` (every book song, page order), `ANN` (book markings per song and bar: text, dynamics, chord names, fingering, lyrics) |
| `app.js` | everything else: rendering, MIDI, coach, Free mode, warm-ups, theory drills, insights, backup (files + automatic daily copies in IndexedDB `pianoTutorBackups`), dashboard |
| `ios/PianoTutor.swiftpm` | the iPad app Raj uses: the web app bundled in a WKWebView, Web MIDI provided by CoreMIDI (`MIDIBridge.swift` + `Resources/native-midi.js`). `Resources/web/` is a copy of the four web files |
| `tests/run.mjs` | Playwright regression suite (runs on every push via `.github/workflows/tests.yml`) |

Progress lives in `localStorage` (`pianoTutor.v1` and other `pianoTutor.*` keys). Changing the shape of saved data must keep old data loading, and `cleanImport` must still accept older backups.

## Product rules (from Raj)
- Clean, minimal interface — the cream "C" style. **Nothing may cover the music.** Coach messages sit below the score, not on it.
- Coach mode: Pause, Restart step, Skip step, Test this step. "Reset song progress" lives in the ☰ menu.
- Free mode is a plain play-through: Pause, Restart song, live tempo and steadiness. Mistakes are recorded but never drilled.
- The warm-up is offered once a day at most. Piano warm-ups never blur the music.
- The iPad must stay awake while practising.
- No emoji in the coach's messages.

## Transcribing a book song
Follow the project doc `claude/transcription-checklist.md`. In short: add it to `DEMOS` in `songs.js` in page order, write repeats out in full, add `ANN` markings for the bar they appear in, and check every bar adds up to the time signature. **Lyrics only for public-domain songs** (the site is public).

## Security rules
- Keep the CSP: scripts only from the site itself (no inline scripts, no CDNs), no outside fonts, the only outside connection is the opt-in ntfy.sh widget sync.
- Text from files, backups or song titles is untrusted: put it on the page with `textContent` or `esc()`, never raw into `innerHTML`.
- Imports go through `cleanImport` (whitelisted keys, no `__proto__`); keep the file-size limits in `core.js`.

## Testing
```
npm install --no-save playwright && npx playwright install chromium   # once
node tests/run.mjs                                                       # CHROME=/path/to/chrome to use a local Chrome
```
**After any change to the web files run `node tests/sync-ios.mjs`** — it copies them into the iPad app and rebuilds `ios/PianoTutor.swiftpm.zip` (send Raj that zip; a test fails if the copy is stale). Add a test whenever you add a feature or fix a bug. The page must be served over http (the suite does this) because the CSP blocks `file://` scripts.
