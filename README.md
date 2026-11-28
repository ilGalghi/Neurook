<div align="center">

<img src="public/logo/web/icon-192.png" width="96" alt="Neurook logo">

# Neurook

**Play chess against Stockfish 18 and understand every move.**

On-device engine, live analysis, opening and endgame theory, and an optional AI tutor.
No account, no ads, no tracking.

[![License: AGPL v3](https://img.shields.io/badge/license-AGPL--3.0-4A2A9E)](LICENSE)
![Platforms](https://img.shields.io/badge/platforms-Android%20%C2%B7%20Web%20%C2%B7%20Desktop-4A2A9E)
![Languages](https://img.shields.io/badge/languages-EN%20%C2%B7%20IT%20%C2%B7%20ES-4A2A9E)

<img src="docs/images/feature-graphic.webp" alt="Neurook — chess with an AI tutor" width="720">

</div>

## 📱 Screenshots

<p align="center">
  <img src="docs/images/phone-1.webp" width="32%" alt="Play against Stockfish 18">
  <img src="docs/images/phone-2.webp" width="32%" alt="AI tutor">
  <img src="docs/images/phone-3.webp" width="32%" alt="Game report">
</p>
<p align="center">
  <img src="docs/images/phone-4.webp" width="32%" alt="Openings and endgames">
  <img src="docs/images/phone-5.webp" width="32%" alt="Profile and statistics">
  <img src="docs/images/phone-6.webp" width="32%" alt="Material You home screen">
</p>

## ✨ Features

### ♟️ Play against Stockfish
- **Stockfish 18** running on the device (WebAssembly): works offline, from beginner (≈800 ELO) to full strength.
- Play White, Black or random; games are saved automatically and can be resumed.
- **Guess my ELO**: one calibration game estimates your level.

### 📊 Live analysis
- Evaluation bar, win probability, best-move arrow and the engine's main line.
- Position facts: material, mobility, hanging pieces; adjustable hint strength.
- Move annotations `??` `?` `?!` `!?` `!` `!!`, judged on lost win probability (Lichess-style).

### 📈 Game report
- Accuracy, average centipawn loss, worst mistake and a win-probability graph.
- Engine re-analysis of every move, PGN export and a chat with the AI coach about the game.

### 📖 Theory
- Recognizes the opening and shows book moves with animated lines (3,800+ lines from the Lichess openings dataset).
- Openings still possible for you and your opponent, updated move by move, with transpositions.
- Personal repertoire with spaced-repetition reviews.
- Endgames still reachable with the material left, with animated demos.

### 🤖 AI tutor (optional)
- Ask about the position or the game in your language; answers are **grounded on Stockfish data** (piece list, legal moves, evaluation and main line), and moves the AI mentions are checked with the engine.
- Uses **your own free Google Gemini API key**. Without it, everything else works the same.
- Available from age 18, as required by the Gemini API terms: the app asks for month and year of birth (kept on the device) and leaves the AI features off for younger players.

### 👤 Profile
- Rating history, statistics by colour and by opening, losses by game phase, achievements.
- AI analysis of your playing style.

### 🎨 Material You
- Wallpaper colours on Android 12+, dynamic palettes, light/dark theme, board themes.
- English, Italian and Spanish (follows the device language).

### 💾 Your data
- Everything stays on the device; export and import a backup file (the API key only if you ask, encrypted with a password).

## 🚀 Getting started

Requirements: [Node.js](https://nodejs.org/) 22+.

```bash
git clone https://github.com/ilGalghi/Neurook.git
cd Neurook
npm install
npm run dev        # web app on http://localhost:5173 + Electron window
```

**AI features (optional):** create a free [Gemini API key](https://aistudio.google.com/app/apikey) and paste it during onboarding or in **Settings → AI**. A step-by-step guide is [here](https://ilgalghi.github.io/app/neurook/how-to-get-api-key). The key stays on the device.

| Script | What it does |
|--------|--------------|
| `npm run dev` | Development: web app + Electron window |
| `npm run build` | Type-check and production build (`dist/`, `dist-electron/`) |
| `npm run lint` | ESLint |
| `npm run android:sync` | Build and copy the web app into the Android project |
| `npm run android:open` | Open the Android project in Android Studio |
| `npm run android:release` | Build the signed release AAB for Google Play |

### Android

The Android app is built with [Capacitor](https://capacitorjs.com/) from the same `dist/`. You need Android Studio and JDK 21; the `android/` project is generated and not in the repository. See [docs/ANDROID.md](docs/ANDROID.md) for the first setup, icons, the native plugin and the release build.

## 🛠️ Tech stack

| Area | Technology |
|------|------------|
| UI | React 19, TypeScript, Vite, Tailwind CSS with Material 3 tokens |
| Chess | [chess.js](https://github.com/jhlywa/chess.js), [react-chessboard](https://github.com/Clariity/react-chessboard) |
| Engine | [Stockfish 18](https://stockfishchess.org/) lite, single-threaded WebAssembly in a Web Worker |
| AI | Google Gemini API, called directly from the device with the user's key |
| Android | Capacitor 8 + a small local plugin (haptics, Material You colours, file picker) |
| Desktop | Electron |
| i18n | i18next (English, Italian, Spanish) |

## 📚 Documentation

| Document | Content |
|----------|---------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, project structure, engine, theory, AI, conventions |
| [docs/ANDROID.md](docs/ANDROID.md) | Android build, Capacitor workflow, release checklist |
| [docs/privacy-policy.md](docs/privacy-policy.md) | Privacy policy (IT/EN), also [online](https://ilgalghi.github.io/neurook/privacy/) |
| [CHANGELOG.md](CHANGELOG.md) | Release history |

## 📁 Repository layout

```
├── src/          # React app (components, hooks, lib, locales)
├── public/       # Static files served as-is (Stockfish WASM, sounds, web icons)
├── electron/     # Electron main process and preload
├── native/       # Local Capacitor plugin (Android haptics, Material You colours, file picker)
├── assets/       # Source images for the app icon and splash screen
├── scripts/      # Maintenance scripts (openings data, icons, sounds, licenses, store graphics, release)
└── docs/         # Documentation and README images
```

## 🔒 Privacy

No accounts, no ads, no analytics. Games and statistics stay on the device; AI requests go directly from the device to Google with your own key, and only when you use the AI features. See the [privacy policy](https://ilgalghi.github.io/neurook/privacy/).

## 📝 License

Neurook is free software, licensed under the **GNU Affero General Public License v3.0** (see [`LICENSE`](LICENSE)): you can use, study, modify and share it, but any distributed version — and any modified version offered to users over a network, such as a hosted web app — must make its complete source code available under the same license.

Third-party components:
- **Stockfish** — GPLv3 (compatible with the AGPLv3: section 13 of both licenses allows combining them).
- **Opening data** from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) — CC0.
- **Sound effects** — original, synthesized by `scripts/make-sounds.py`, CC0.

The full list of dependencies and their licenses is in the app, under **Settings → Open source licenses**.

## 🙏 Acknowledgments

- [Stockfish](https://stockfishchess.org/) and [stockfish.js](https://github.com/nmrugg/stockfish.js) — chess engine
- [chess.js](https://github.com/jhlywa/chess.js) — chess logic
- [react-chessboard](https://github.com/Clariity/react-chessboard) — chessboard component
- [Lichess chess-openings](https://github.com/lichess-org/chess-openings) — openings dataset
- [Material Design 3](https://m3.material.io/) — design system
