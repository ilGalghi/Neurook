# Caissa Node - Project Context

## 1. Project Overview
**Caissa Node** is a valid desktop chess application that combines a local chess engine with cloud-based AI tutoring. It is built using **Electron**, **React**, and **TypeScript**.
The application allows users to play against the **Stockfish** chess engine (running locally via WebAssembly) and receive real-time analysis and move explanations from **Google Gemini AI**.

## 2. Tech Stack
- **Runtime**: [Electron](https://www.electronjs.org/) (Desktop wrapper)
- **Frontend Framework**: [React 19](https://react.dev/)
- **Language**: [TypeScript](https://www.typescriptlang.org/)
- **Mobile Runtime**: [Capacitor](https://capacitorjs.com/) (For Android/Play Store)
- **Build Tool**: [Vite](https://vitejs.dev/)
- **Styling**: [Tailwind CSS](https://tailwindcss.com/) v4 + custom **Material 3 / Material You** design system (`src/components/m3`, dynamic color via `@material/material-color-utilities`, Material Symbols icons, Roboto Flex)
- **State Management**: React `useState` / `useEffect` (Local state)
- **Chess Logic**:
  - `chess.js`: Move validation and game state management.
  - `react-chessboard`: UI component for the board.
  - `stockfish.js`: Chess engine (WASM) for analysis and opponent moves.
- **AI Integration**: `@google/generative-ai` (Gemini API).
- **Internationalization**: `i18next` / `react-i18next`.

## 3. Project Structure
### Root Configuration
- `package.json`: Dependencies and scripts (`dev`, `build`, `lint`).
- `vite.config.ts`: Vite configuration with Electron plugins.
- `tsconfig.json`: TypeScript configuration.
- `.env`: Environment variables (e.g., `VITE_GEMINI_API_KEY`).

### Directories
- **`electron/`**: Main process code.
  - `main.ts`: Creates the application window, handles lifecycle events, and inter-process communication (IPC).
  - `preload.ts`: Preload script (currently minimal/standard).
- **`src/`**: Renderer process code (React App).
  - `main.tsx`: Entry point.
  - `App.tsx`: Main component, layout, and view switching.
  - **`components/`**:
    - `Chess/`: Core chess components (`Chessboard.tsx`, `AnalysisPanel.tsx`).
    - `AI/`: AI interaction components (`ChatInterface.tsx`).
    - `m3/`: Material 3 component library (buttons, cards, dialogs, navigation bar/rail, text fields, switches, snackbar, tabs, icons).
  - **`hooks/`**: Custom hooks (e.g., `useStockfish.ts` for engine management).
  - **`lib/`**: Utility functions and services (e.g., `gemini.ts`).
  - **`locales/`**: i18n translation files.
- **`public/`**: Static assets.
  - `stockfish/`: Contains the Stockfish WASM binaries/scripts.
  - `locales/`: Translation JSONs.

## 4. Architecture & Data Flow
1.  **Electron Main Process**: Launches the browser window and loads the Vite app.
2.  **Renderer Process (React)**: Handles the UI and user interaction.
3.  **Stockfish Integration**:
    -   Loaded via a customized hook (`useStockfish`).
    -   Runs in a Web Worker (or main thread depending on config, but likely Worker for performance) using WASM.
    -   Communicates via UCI (Universal Chess Interface) commands (e.g., `position fen ...`, `go depth 20`).
    -   Provides best moves and evaluation scores (centipawns).
4.  **Google Gemini Integration**:
    -   Service located in `src/lib/ai/gemini.ts`.
    -   `ChatInterface.tsx` sends the current Board FEN (Forsyth-Edwards Notation) and Stockfish evaluation to Gemini.
    -   Gemini acts as a "Tutor", explaining positions and suggesting plans in natural language.

## 5. Key Features
-   **Cross-Platform**:
    -   **Desktop**: Windows/Linux/macOS via Electron.
    -   **Mobile**: Android via Capacitor (targeted for Play Store publication).
-   **Play vs Engine**: Adjustable difficulty (Elo 800 - 2500+).
-   **Analysis**: Real-time evaluation bar and "Best Move" suggestion.
-   **AI Chat**: Conversation interface to ask "Why is this a bad move?" or "What should I do?".
-   **Move History**: PGN display and move navigation (Undo/Redo).
-   **Settings**: Dark/Light mode, toggle best move arrow.

## 6. How to Run
1.  Install dependencies: `npm install`
2.  Set API Key: Create `.env` and add `VITE_GEMINI_API_KEY=...`
3.  Dev Mode: `npm run dev` (Runs Vite server + Electron)
4.  Build: `npm run build` (Produces `dist` and `dist-electron`)
