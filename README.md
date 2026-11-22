# ♟️ Caissa Node

A modern chess app with an on-device Stockfish engine, opening/endgame theory and an optional AI tutor. Built with React + TypeScript; runs on Android (Capacitor), desktop (Electron) and the web.

![Caissa Node Screenshot](./docs/screenshot.png)

## ✨ Features

- **Play vs Stockfish 18** – runs on-device (WebAssembly, offline), from beginner (≈800) to full strength; play White, Black or random
- **Live analysis** – evaluation bar, win probability, best-move arrow, engine main line, position facts (material, mobility, hanging pieces) and adjustable hint strength
- **Move annotations** – `??` `?` `?!` `!?` `!` `!!` judged on lost win probability (Lichess-style), plus a post-game report with accuracy, win-probability graph, engine re-analysis of every move and a chat with the AI coach about the game
- **Theory tab** – the current opening, book moves, the openings still possible **for you and for your opponent** (updated move by move, with transpositions) and the theoretical **endgames** still reachable with the material left, with tips (3,800+ lines from the lichess openings dataset, CC0)
- **AI Tutor (Google Gemini, optional)** – chat about the position and ask for explanations of the best move, your last move or any move of the report; answers are grounded on Stockfish data and an explicit board description
- **AI coach for your profile** – saved reports with date and history
- **Profile & stats** – rating, history, accuracy, losses by phase, stats by color, rating goal, achievements
- **Material 3 / Material You** – dynamic color palettes, light/dark/system theme, board themes, Italian & English
- **Android-ready** – Capacitor build with hardware back button, haptics and offline engine; also runs as web app and Electron desktop app

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/ilGalghi/Caissa-Node.git
   cd Caissa-Node
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. (Optional) AI features: start the app and paste your [Gemini API key](https://aistudio.google.com/app/apikey) in the onboarding or in **Settings → AI**. The key stays on the device.

### Running the App

**Development mode:**
```bash
npm run dev
```

**Build for production:**
```bash
npm run build
```

## 🏗️ Tech Stack

- **Frontend:** React 19, TypeScript, Vite
- **Desktop:** Electron
- **Chess Logic:** chess.js
- **Chessboard UI:** react-chessboard
- **Chess Engine:** Stockfish 18 Lite (WebAssembly, single-threaded)
- **AI Tutor:** Google Gemini API (`@google/genai`)
- **Mobile:** Capacitor (Android)
- **Styling:** Tailwind CSS v4 + Material 3 / Material You (dynamic color, Material Symbols, Roboto Flex)
- **i18n:** i18next

## 📁 Project Structure

```
Caissa-Node/
├── electron/           # Electron main process
│   ├── main.ts
│   └── preload.ts
├── public/             # Static assets
│   └── stockfish/      # Stockfish WASM files
├── src/
│   ├── components/
│   │   ├── AI/         # AI Chat interface
│   │   ├── Chess/      # Chessboard & Analysis
│   │   └── m3/         # Material 3 components
│   ├── hooks/          # Custom React hooks
│   ├── lib/            # Utilities & services
│   └── locales/        # Translation files
└── ...
```

## 🔧 Configuration

| Variable | Description | Required |
|----------|-------------|----------|
| `VITE_GEMINI_API_KEY` | Google Gemini API key for AI tutoring | Optional* |

*The app works without the API key, but the AI Tutor feature will be disabled.

## 🎮 How to Play

1. **Move pieces** by dragging them to valid squares
2. **Engine plays as black** automatically after your move
3. **View evaluation** in the analysis panel (CP = centipawns, + = white advantage)
4. **Ask the AI Tutor** questions about the position in natural language
5. **Adjust difficulty** using the dropdown selector

## 📝 License

This project is licensed under the **GNU General Public License v3.0**.

It includes Stockfish components distributed under GPLv3. When redistributing binaries, make sure the corresponding complete source code is also made available under GPLv3 terms.

See `COPYING.txt` for the full license text.

## 🙏 Acknowledgments

- [Stockfish](https://stockfishchess.org/) - The powerful open-source chess engine
- [react-chessboard](https://github.com/Clariity/react-chessboard) - Beautiful React chessboard component
- [chess.js](https://github.com/jhlywa/chess.js) - Chess logic library

## 🔒 Privacy

No accounts, no ads, no tracking. Games and stats stay on the device; AI requests go directly from the device to Google with your own key. See the [privacy policy](./docs/privacy-policy.md).
