# Fret & Key

An offline multi-instrument music studio built for **iOS 12.5.8 (Safari 12)** and modern browsers. Play a touch-responsive **piano**, **guitar**, **bass guitar**, and **drum kit** with custom on-device audio synthesis, live note and waveform feedback, and automatic `localStorage` persistence—no internet connection or external audio samples required.

## Features

- **Four Playable Instruments**
  - **Piano** — Multi-touch keyboard with glissando sliding, 3 synthesized tones (*Grand*, *Electric*, *Felt*), octave shifting (`C2`–`C6`), configurable white key count (`10`, `14`, `18`, `22`), sustain **Hold** toggle, and desktop keyboard play (`A`–`L` + sharp keys).
  - **Guitar** — 6-string touch-responsive rosewood fretboard with Karplus-Strong plucked-string synthesis (*Acoustic*, *Clean*, *Drive*), vibrating string animations, quick chord voicings (`G`, `C`, `D`, `Em`, `Am`, `F`, `E`, `A`, `Dm`), right-edge swipeable **Strum** bar, and alternate tunings (*Standard*, *Drop D*, *DADGAD*, *Open G*).
  - **Bass Guitar** — 4-string fretboard with reinforced sub-fundamental synthesis (*Finger*, *Pick*, *Flat*), generous touch spacing, root/octave shapes, right-edge pluck/strum bar, and tunings (*Standard*, *Drop D*, *Eb Standard*).
  - **Drum Kit & Rhythm Looper** — 8 custom-illustrated touch pads (*Kick*, *Snare*, *Hi-Hat*, *Open Hat*, *Low Tom*, *High Tom*, *Clap*, *Crash*) across 3 synthesized kits (*Studio*, *808*, *Tight*), desktop shortcuts (`Q`–`R` / `A`–`F`), and a 16-step rhythm looper with *Rock*, *Pop*, *Funk*, and *Lo-Fi* presets that keeps playing while you switch instruments to jam.
- **Visual & Audio Feedback**
  - Live hardware-style `<canvas>` oscilloscope waveform and output level meter.
  - Real-time note name, detected chord symbol, and frequency (`Hz`) readout.
  - Scale Guide highlighter (*Major*, *Minor*, *Pentatonic*, *Blues* with amber root notes) across piano, guitar, and bass.
- **Studio Tools**
  - Master volume slider, mute toggle, room reverb, note sustain control, and synthesized metronome (`40`–`200 BPM`).
  - **Chord Progression Builder** — Play, loop, create, and save 4–8 chord sequences through your active instrument tone (includes *Pop I–V–vi–IV*, *Blues Shuffle*, and *Jazz ii–V–I* starters).
  - **Reference Pitch Tuner** — Steady offline sine/triangle reference tones for concert pitch (`A4`, `C4`) and every open string in your current guitar and bass tuning.
- **Offline Storage & Backup**
  - Automatically saves settings, drum patterns, chord progressions, and recorded takes to `localStorage`.
  - Built-in recorder with looping playback, rename/delete controls, and **Export JSON / Import JSON** backup for your saved takes.
- **iOS 12.5.8 & PWA Ready**
  - ES2015 / Safari 12 build target, native multi-touch listeners (no Pointer Events dependency), Safari-12-safe unlayered CSS, and an ES5-compatible service worker using network-first caching with offline fallback.
  - Full icon set including iOS `apple-touch-icon` sizes (`120×120`, `152×152`, `167×167`, `180×180`), favicons, `192×192` / `512×512` PWA icons, and a padded maskable icon.

## Installing on iOS 12.5.8

1. Open the hosted app URL once in **Safari** on your iPhone or iPad.
2. Tap the **Share** button (square with upward arrow) in the Safari toolbar.
3. Scroll and tap **Add to Home Screen**, then tap **Add**.
4. Launch **Fret & Key** from your home screen—it opens full-screen and runs completely offline.

## Local Development

```bash
npm install
npm run dev
```

Build and type-check for production:

```bash
npm run lint
npm run build
npm run preview
```

During `npm run build`, a Vite plugin automatically injects all compiled asset filenames into `dist/sw.js` with a fresh cache version stamp so offline precaching stays in sync.

## Project Structure

- `src/lib/audioEngine.ts` — Offline Web Audio API synthesizer (piano, Karplus-Strong guitar/bass, 8-voice drum kit, reverb, compressor, reference tuner, metronome).
- `src/lib/music.ts` — Note/frequency math, piano layout, tunings, chord detection, scale guide, and chord voicing helpers.
- `src/lib/storage.ts` — Safari-safe `localStorage` persistence and JSON import validation.
- `src/components/PianoKeyboard.tsx` — Multi-touch glissando piano keyboard.
- `src/components/Fretboard.tsx` — Multi-touch guitar & bass fretboard with vibrating strings and strum pad.
- `src/components/DrumKitView.tsx` — 8-pad drum kit with custom vector icons and 16-step rhythm looper.
- `src/components/WaveformDisplay.tsx` — Real-time oscilloscope, chord readout, and level meter.
- `src/components/TunerAndChordsSheet.tsx` — Chord progression builder and reference pitch tuner.
- `src/components/TakesDrawer.tsx` — Saved recordings manager with loop playback and JSON export/import.
- `src/components/SoundSheet.tsx` — Reverb, sustain, tempo, tuning, scale guide, and offline storage settings.
- `public/sw.js` — ES5-compatible service worker for offline playback on iOS 12.5.8.
