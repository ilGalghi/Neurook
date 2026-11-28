# ♟️ Neurook

A modern chess app with an on-device Stockfish engine, opening/endgame theory and an optional AI tutor. Built with React + TypeScript and a Material 3 / Material You design; runs on Android (Capacitor), desktop (Electron) and the web.

![Neurook screenshot](./docs/images/screenshot.png)

## ✨ Features

- **Play vs Stockfish 18** – runs on-device (WebAssembly, offline), from beginner (≈800) to full strength; play White, Black or random. Games are saved automatically.
- **Live analysis** – evaluation bar, win probability, best-move arrow, engine main line, position facts (material, mobility, hanging pieces) and adjustable hint strength.
- **Move annotations** – `??` `?` `?!` `!?` `!` `!!` judged on lost win probability (Lichess-style).
- **Game report** – accuracy, average centipawn loss, worst mistake, win-probability graph, engine re-analysis of every move and a chat with the AI coach about the game.
- **Theory tab** – current opening and book moves with animated lines, a suggested attack/defence for your level, the openings still possible for you and your opponent (updated move by move, with transpositions) and the endgames still reachable with the material left, with animated demos (3,800+ lines from the Lichess openings dataset, CC0).
- **AI tutor (Google Gemini, optional)** – answers grounded on Stockfish data; moves you mention are checked with the engine.
- **Home** – continue your game, rating trend, recent form, rating goal, opening and endgame of the day.
- **Profile** – rating history, statistics, losses by phase, stats by colour, achievements, saved AI coach reports.
- **Material You** – wallpaper colours on Android 12+, dynamic colour palettes, light/dark theme, board themes, Italian, English & Spanish (follows the device language).

## 🚀 Getting started

Requirements: [Node.js](https://nodejs.org/) 20+.

```bash
git clone https://github.com/ilGalghi/Neurook.git
cd Neurook
npm install
npm run dev        # Vite dev server + Electron window
```

| Script | What it does |
|--------|--------------|
| `npm run dev` | Development (web on http://localhost:5173 + Electron) |
| `npm run build` | Type-check and production build (`dist/`, `dist-electron/`) |
| `npm run lint` | ESLint |
| `npm run android:sync` | Build and copy the web app into the Android project |
| `npm run android:open` | Open the Android project in Android Studio |
| `npm run android:release` | Build the signed release AAB for the Play Store (asks for the upload keystore password) |

**AI features (optional):** paste your [Gemini API key](https://aistudio.google.com/app/apikey) during onboarding or in **Settings → AI**. The key stays on the device.

## 📚 Documentation

| Document | Content |
|----------|---------|
| [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) | Stack, project structure, engine, theory, AI, conventions |
| [docs/ANDROID.md](docs/ANDROID.md) | Android build, Capacitor workflow, Play Store checklist |
| [docs/TODO.md](docs/TODO.md) | Roadmap |
| [docs/privacy-policy.md](docs/privacy-policy.md) | Privacy policy (IT/EN) |
| [CHANGELOG.md](CHANGELOG.md) | Release history |

## 📁 Repository layout

```
├── src/          # React app (components, hooks, lib, locales)
├── public/       # Static files served as-is (Stockfish WASM, sounds, web icons)
├── electron/     # Electron main process and preload
├── native/       # Local Capacitor plugin (Android haptics, Material You colors)
├── assets/       # Source images for app icons / splash (Capacitor assets)
├── scripts/      # Maintenance scripts (openings data, icons)
└── docs/         # Documentation
```

## 🔒 Privacy

No accounts, no ads, no tracking. Games and stats stay on the device; AI requests go directly from the device to Google with your own key. See the [privacy policy](./docs/privacy-policy.md).

## 📝 License

This project is licensed under the **GNU Affero General Public License v3.0** (see [`LICENSE`](LICENSE)): you can use, study, modify and share it, but any distributed version — and any modified version offered to users over a network, such as a hosted web app — must make its complete source code available under the same license.

It includes Stockfish, licensed under GPLv3 (compatible with the AGPLv3: sections 13 of both licenses allow combining them). Opening data from [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) is CC0. The sound effects are synthesized by `scripts/make-sounds.py` and released under CC0.

## 🙏 Acknowledgments

- [Stockfish](https://stockfishchess.org/) and [stockfish.js](https://github.com/nmrugg/stockfish.js) – chess engine
- [chess.js](https://github.com/jhlywa/chess.js) – chess logic
- [react-chessboard](https://github.com/Clariity/react-chessboard) – chessboard component
- [Lichess chess-openings](https://github.com/lichess-org/chess-openings) – openings dataset
- [Material Design 3](https://m3.material.io/) – design system
