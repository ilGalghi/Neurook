# ♟️ Caissa Node

A modern chess application with AI-powered analysis and tutoring, built with Electron, React, and TypeScript.

![Caissa Node Screenshot](./docs/screenshot.png)

## ✨ Features

- **Interactive Chessboard** - Drag and drop pieces with legal move highlighting
- **Stockfish Engine Integration** - Real-time position evaluation and **best move suggestions for the player**
- **Opponent Engine** - The Black pieces are played by **Stockfish** (running locally via WebAssembly)
- **AI Chess Tutor** - Powered by **Google Gemini** for natural language chess coaching, explanation of moves, and analysis
- **Adjustable Difficulty** - Play against the engine from ELO 800 to MAX strength
- **Dark/Light Theme** - Toggle between themes for comfortable viewing
- **Multi-language Support** - English and Italian translations

## 🚀 Getting Started

### Prerequisites

- [Node.js](https://nodejs.org/) (v18 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone https://github.com/yourusername/Caissa-Node.git
   cd Caissa-Node
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Set up environment variables:
   ```bash
   cp .env.example .env
   ```
   
   Edit `.env` and add your Gemini API key:
   ```
   VITE_GEMINI_API_KEY=your_actual_api_key_here
   ```
   
   > **Note:** Get your API key from [Google AI Studio](https://aistudio.google.com/app/apikey)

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
- **Chess Engine:** Stockfish (WebAssembly)
- **AI Tutor:** Google Gemini API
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
