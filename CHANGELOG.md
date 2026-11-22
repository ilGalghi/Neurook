# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.6.0] - 2026-11-22

### Added
- **Guess my ELO**: a fifth option in onboarding for players who don't know their level. It starts a calibration game against Stockfish level 5 (≈1225 ELO) with the best-move arrow and hints turned off; at the end the app estimates the rating from the moves (accuracy and average centipawn loss in positions that were still open, plus the result against the opponent's strength), sets it as the starting rating and adapts the opponent level. It uses Stockfish, so it works offline and without a Gemini key. Until the game is played, Home shows a card to start or resume it and the rating reads "?".
- **Personal repertoire with spaced repetition**: in onboarding (for every level except Beginner) you pick the openings you play with White and Black. Home shows how many are due and opens the review: you play your side of each line from memory, the opponent's moves are played for you, and a wrong move shows the book move with an arrow. Perfect lines come back after 1, 2, 4, 8, 16 and then 32 days; lines with mistakes come back after 10 minutes. The repertoire can be edited at any time in Profile (with per-line state and "review now") and from the Theory tab ("Add to repertoire" on every main opening).
- **Stats per opening**: a Profile card with games, wins/draws/losses, score and average accuracy for every opening family played. Games are recorded with their opening from this version on.

### Changed
- **Opening names translated** into Italian and Spanish in Theory, Analysis, the game top bar, Home, reports, chat and notifications (e.g. "Difesa Siciliana: Variante Najdorf", "Defensa Siciliana: Variante Najdorf"). Proper names stay as they are; the AI still receives the original English names.

## [0.5.3] - 2026-11-22

### Changed
- **Home on wide screens**: from 1024 px the Home uses up to 1152 px in two columns — continue-game card, opening and endgame of the day and other games on the left; rating, recent form, rating goal and quick access on the right — instead of a narrow single column with empty space on both sides. Phones and tablets keep the single column in the same order as before.

## [0.5.2] - 2026-11-22

### Fixed
- **Desktop window could be shrunk until it disappeared**: the Electron window now has a minimum size of 360×600, the smallest layout the app is designed for (a small phone in portrait).

## [0.5.1] - 2026-11-22

### Fixed
- **Avatar picker**: the selection ring around the chosen color was clipped at the edges of the dialog.

## [0.5.0] - 2026-11-22

### Added
- **Spanish**: the whole interface, the opening explanations (all 58 main lines), the move-annotation messages and the AI tutor's answers (with Spanish chess terminology: Rey, Dama, Torre, Alfil, Caballo) are now available in Spanish.
- **"System" language** (default): the app follows the device language and keeps following it if you change it later. Supported languages are Italian, English and Spanish; any other device language falls back to English.

### Changed
- **Language picker is now a drop-down** in Settings: System (with the detected language shown), Italiano, English, Español. Picking a language fixes it until you switch back to System.
- Move-annotation messages (toast and chat) and the "Analyze game" question moved from hardcoded IT/EN strings to the translation files.

### Fixed
- **Language frozen at the first launch**: the detected language was saved as if it had been chosen, so changing the phone's language later had no effect. The detected language is no longer saved; existing installs go back to following the device once.

## [0.4.4] - 2026-11-22

### Changed
- **License: GPLv3 → AGPLv3** (`LICENSE`, formerly `COPYING.txt`). Same freedoms and the same copyleft as before, plus one more obligation: whoever offers a modified version to users over a network (for example a hosted copy of the web app) must make its source code available too. Stockfish stays GPLv3, which is compatible with the AGPLv3. The app's footer now reads AGPL-3.0; the source code link is in Settings → GitHub repository.

## [0.4.3] - 2026-11-22

### Fixed
- **Win-probability graph zig-zagging up and down**: a position's evaluation was only stored when Stockfish finished its search. Moving before that (common on phones, where searches are slower) left the position without an evaluation, which the report treated as 0, i.e. 50%: the graph jumped back to 50% on every player move. Partial results at each depth are now stored too, tied to the exact position (FEN), so the deepest evaluation reached is kept.
- **Positions without an evaluation** (e.g. moves of a game resumed from before the analysis existed) no longer count as 50%: the graph carries the previous value forward, and accuracy, average loss and the coach's key moments skip them. Stockfish's accuracy no longer shows 0% when data is missing.

### Repository
- Commit messages and changelog in English from this version on, ahead of making the repository public.

## [0.4.2] - 2026-11-22

### Changed
- **Violet as the app color**: the default palette is now the icon's violet (`#4A2A9E`), first in the color picker in Settings. This applies on the web, desktop and Android up to version 11; on Android 12+ the default stays "System (wallpaper)", which falls back to violet only when the wallpaper color is unavailable. Users who had picked the old violet (`#6750A4`) move to the new one automatically; users on green keep it. The "Classic" board stays green.

## [0.4.1] - 2026-11-22

### Changed
- **New icon**: a rook (Material Symbol `chess_rook`) in cream on violet `#4A2A9E`, in the same IconKitchen / Material 3 style as LapisCalc but with a different color so the two apps aren't confused. Violet stands out from other chess apps (green, black/white or wood) and hints at AI. Updated the adaptive and monochrome (themed) Android icon, splash, favicon, web/desktop icons and the 512 px Play Store icon.

### Repository
- `scripts/make-icons.py` generates every icon from a single Material Symbol, with a small SVG rasterizer built on Pillow (no new dependencies); `scripts/android-icons.py` reads the background color from the generated icons.
- Removed `assets/exported-icons/` (old IconKitchen export); the Play Store icon is now `assets/play-store-512.png`.

## [0.4.0] - 2026-11-22

The app has a new name: **Caissa Node / CaissaChess becomes Neurook** (*neuro*, as in neural network, + *rook*: chess + artificial intelligence). The name was checked on TMview, the Play Store and Google before choosing it.

### Changed
- **App name "Neurook"** everywhere: window title, Home, onboarding, Settings, IT/EN texts, AI tutor prompts, exported PGN header (`[Event "Neurook"]`, `neurook-….pgn` files), README and docs.
- **Android app ID `com.ilgalghi.neurook`** (was `com.ilgalghi.caissa`), changed now because it can no longer be changed after the first Play Store release. On the phone it installs as a new app: the old "CaissaChess" has to be uninstalled manually and its data is not carried over.
- **Native plugin renamed** to `neurook-native` (`NeurookNative`, Java package `com.ilgalghi.neurook.nativeplugin`).

### Notes
- The old internal identifiers that hold user data are kept on purpose: the `caissa_*` `localStorage` keys (games and profile) and the desktop app's `app://caissa` origin, so nothing is lost on web and desktop.
- GitHub repository renamed to `ilGalghi/Neurook` (old links redirect automatically).

## [0.3.4] - 2026-11-22

Second round of testing on a phone: better use of the space above the board and truncated rows in Settings.

### Changed
- **Top bar of the game screen on phones and tablets**: it now holds the back arrow to "My games", the name of the current opening (or "Starting position") and the move number, or the result once the game is over. The arrow was removed from the toolbar below the board, where it remains only on desktop.
- **Horizontal evaluation at the top**: on phones and tablets the vertical evaluation bar next to the board is replaced by a card at the top with the numeric evaluation, win probability and a horizontal bar. The board now uses the full width and the empty space above it shrinks; it still sits low, within thumb reach.

### Fixed
- **Settings, truncated texts**: item descriptions wrap onto two lines instead of being cut with "…" (e.g. "Haptic feedback for all interactions").
- **Settings, API key**: the "Change API key" button no longer runs off the screen; the masked key shrinks instead.

### Repository
- Added `CLAUDE.md` with the project's commands, conventions and commit/release rules.

## [0.3.3] - 2026-11-22

First test on a real phone: Android fixes.

### Added
- **System Material You colors**: on Android 12+ the default palette is "System (wallpaper)", which uses the phone's wallpaper color like the system apps. It is read again when you return to the app, so it follows wallpaper changes. Fixed palettes remain available in Settings.
- **Native plugin `caissa-native`** (`native/caissa-native/`): a small Capacitor plugin in Java for system haptics and wallpaper colors.

### Changed
- **Real haptic feedback**: on Android `@capacitor/haptics` spun the vibration motor with fixed waveforms (up to 100 ms), felt as strong buzzes. The app now uses system haptic feedback (`performHapticFeedback`), short and tuned by the manufacturer:
  - a light tick when a piece moves;
  - a firmer click for captures;
  - "drag start" when a piece is picked up;
  - "reject" for check and game over, "confirm" for a win;
  - a light tap on buttons, at most one every 80 ms.
  It respects the system "Touch feedback" setting. `@capacitor/haptics` was removed.
- **Board lower on phones**: the board block (opponent, board, player, controls) fills the first screen and is pushed down, within thumb reach like on Lichess. The Analysis/Theory/Tutor/Moves tabs are reached by scrolling. Nothing changes on desktop.
- **App icon**: icons generated by `@capacitor/assets` added an extra margin (tiny knight). The new `scripts/android-icons.py` generates full-bleed adaptive icons, the monochrome layer for Android 13+ themed icons, and legacy icons.

### Repository
- **Repository reorganized**:
  - documentation lives in `docs/`:
    - `ARCHITECTURE.md` merges and updates the old `CONTEXT.md` and `GEMINI.md`;
    - `ANDROID.md` replaces `TO_CAPACITOR.md`, which described a migration that was already complete;
    - `TODO.md` merges `TODO.md` and `proposte.md`, without the items already done;
    - the screenshot is in `docs/images/`;
  - the root only holds code, configuration, README, CHANGELOG and license.
- `dist-electron/` is no longer versioned (build output, now in `.gitignore` and ignored by ESLint).
- The exported Android/iOS icons (`public/logo/android`, `public/logo/ios`), unused by the app but copied into every build, were moved to `assets/exported-icons/`.
- README rewritten: current features, scripts, documentation index, data licenses. New `npm run android:sync` and `npm run android:open` scripts.

## [0.3.2] - 2026-11-22

### Added
- **Copy PGN everywhere**: a "Copy PGN" button (to the clipboard, with confirmation) next to "Download PGN" in the **Games in progress** list in Play (which had no export before), on the Home cards, in the Moves tab and in the Game report. On Android only "Copy" is shown, because file downloads are awkward in the WebView.

### Changed
- Thumbnails of games in progress on the Play screen are oriented from the player's side.

## [0.3.1] - 2026-11-22

### Fixed
- **Stockfish sometimes stopped responding** (depth stuck, "Best move: …", the engine no longer moved). It happened when moving while Stockfish was still computing the hint. The single-threaded WASM build of Stockfish **drops a `go` received while the previous search is still stopping**: the cancelled search's `bestmove` arrived (and was correctly discarded), but the new search's never did.
  - After a `stop`, the following commands (`setoption`, `position`, `go`) are **queued and sent only once the cancelled search has answered**, with a 1.5 s safety limit.
  - **Watchdog**: if a search doesn't answer within its expected time plus 4 s, it is restarted automatically (up to 3 attempts).
  - Verified with an automated game with rapid moves, repeated several times: the engine always answers.

## [0.3.0] - 2026-11-22

### Added
- **Redesigned Home**:
  - greeting based on the time of day;
  - a highlighted "**Continue your game**" card with the latest game in progress (mini board oriented from your side, level, color, moves played) and Resume / New game buttons;
  - a **rating** card with the trend of the latest games (sparkline and ± change) and personal best;
  - a **Recent form** card: last 10 W/L/D results, current streak, average accuracy and wins;
  - a progress bar towards the **rating goal**;
  - **Opening of the day** (changes daily): animated mini board, explanation and a "Try it as White/Black" button that immediately starts a game with that color;
  - **Endgame of the day**, animated and with the technique to use;
  - a carousel with the other games in progress and quick access to profile, history and settings.
- **Game report**:
  - **statistics**: your and Stockfish's accuracy, average centipawn loss, how many of your moves match the engine's, count of blunders/mistakes/inaccuracies, **worst mistake** (tap to open the move), opening played, number of moves and level;
  - **win-probability graph** (0–100%, your perspective) replacing the centipawn graph clipped at ±8; red/orange dots on your `??`/`?`, a vertical line on the selected move, tap the graph to open a move;
  - the **move inspector** opens **below the selected move's row** (it used to be at the top, out of sight) and scrolls into view. Each move is **re-analyzed by full-strength Stockfish**: evaluation before → after, win probability lost, best move with arrow and main line, or "Stockfish's first choice";
  - **chat with the coach about the game**: free questions about the whole game with PGN, statistics, key moments evaluated by Stockfish and the selected move, if any; suggested questions.
- **Analysis tab**:
  - best move in standard notation (Bb5, not f1b5), also in the bar below the board;
  - **Stockfish's main line**;
  - a **Position facts** card computed without the engine: material (+/−), pieces captured by you and the opponent, game phase, legal moves for you and the opponent, **hanging pieces** (attacked and undefended, or attacked by a lower-value piece), available checks and opening.
- **Theory**:
  - tapping a theory move makes the animated card show **the whole line** that follows (the most frequent continuation in the database, up to 8 plies), with name and explanation; it closes with the X or when the position changes;
  - an **"SF" badge** on theory moves, openings and the suggested attack/defense when they match Stockfish's recommended move, so you can see which opening the engine picks too.
- **Export confirmations**: "Game PGN copied to clipboard / saved to downloads / shared", from Home, the Moves tab and the Game report.
- **Chat**: openings announced with ⚪/⚫ for White and Black.
- **Help** rewritten for the current features, with new Profile and Customization sections.

### Changed
- **Annotations based on win probability** (like Lichess) instead of centipawns: inaccuracy when losing ≥ 5%, mistake ≥ 10%, blunder ≥ 15%. Losing material in an already lost position is no longer a blunder: for example 24.Kg1 at −11.9 → −15.8 is no longer marked `??`.
- **AI explanations consistent with annotations**: in the report the AI receives the evaluation just recomputed by Stockfish and the **verdict computed** by the app (with the instruction not to contradict it); "Analyze last move" does the same. Before, the AI used a different source and could say "great move" about a move marked `??`. If the engine's move is unknown, the AI no longer claims the move played was its first choice.

### Fixed
- **PGN export on desktop**: `isAndroid()` was true everywhere, because the Capacitor core is always loaded, so on desktop the PGN was copied instead of downloaded. The check now uses the actual platform.
- "Starting position" label clipped in the animated mini boards.

## [0.2.1] - 2026-11-22

### Added
- **Animated mini boards in Theory**: every opening (tap its row) and every endgame shows a small board that replays the line move by move, like a GIF: from/to squares highlighted, current move, play/pause and restart; it pauses by itself when not visible. Openings come with an **explanation of the idea** (IT/EN) for all 58 main lines.
- **Endgames with a demonstration**: Queen/Rook/two Bishops/Bishop and Knight vs King, King and pawn, Queen vs Rook, Queen vs pawn on the seventh and the **Lucena position** (with the "bridge") have a demo line generated by Stockfish 18 playing itself (depth 18); the other endgames show an example position.
- **Suggested attack / Suggested defense**: a card at the top of Theory with the recommended opening for your color and rating (e.g. Italian or London System below 1400, Ruy Lopez and Catalan higher up; Caro-Kann, Queen's Gambit Declined, Nimzo-Indian… as Black), chosen among those still possible, with animation, explanation and a "Next step" button that shows the move on the board.
- **Setups still possible**: when the game leaves the exact lines (e.g. 1.e3 or 1.d3), openings stay listed if the pieces of the side playing them are still compatible with the final setup (pieces already on the right squares, pawns still advancing on the same file, at most two "extra" pawn pushes), with the missing moves. If nothing is left, a reminder of opening principles appears.
- **AI: engine check of the moves mentioned**: if you ask the chat about a move ("what if I play Nxa2?", also with Italian piece letters like Cxa2), the app analyzes it with a second Stockfish instance and passes the evaluation and best continuation to the AI, so the answer finds the real refutation instead of guessing it.
- **Ideas for upcoming versions** added to `TODO.md` (with and without AI, Play Store); items already done were checked off.

### Changed
- **Gemini models**: the new SDK used the `v1` endpoint, where the `gemini-*-latest` aliases and recent models don't exist ("model not available" error): it now uses `v1beta`. Defaults: **Gemini Flash-Lite (latest)** for chat (fast, generous free quota) and **Gemini Flash (latest)** for analysis, with a `flash-latest → 2.5-flash → flash-lite-latest → 2.5-flash-lite` fallback chain on overload (503), quota or missing model. The list in Settings shows **text models only** (image/Nano Banana, TTS, audio, Live, transcription, embedding, agent and robotics models are excluded).
- **More precise AI context**: for every move described, the app computes who gives check (discovered checks included) and which enemy pieces the moved piece attacks; the evaluation is explained in words ("the opponent is better by about 1.5 pawns") to avoid sign flips.

### Fixed
- **Theory: 0 openings available** after an unusual first move (e.g. 1.d3 or 1.e3): compatible setups for both sides now remain.
- **Wrong result saved when playing Black**: at the end of a game the session saved "win"/"loss" as if the player were always White (statistics were correct, but lobby, report and export weren't).
- **PGN export**: duplicated headers when exporting a game from Home (saved games already contain the headers) and an ELO label different from the one shown in the app (e.g. 1200 instead of 1225).

## [0.2.0] - 2026-11-22

A release focused on the app's "engines" (chess, AI, audio, platforms) and on getting ready for the Play Store, plus the new **Theory** section.

### Added
- **Theory tab (dynamic openings and endgames)**: a new tab in the game panel, next to Analysis, Tutor and Moves.
  - *Current opening*: ECO name of the deepest recognized line (e.g. "Italian Game: Two Knights Defense") and an "out of book" notice when the game leaves theory.
  - *Theory moves* for the side to move, with the name of the opening they lead to; tapping one shows a blue preview arrow on the board.
  - *Openings still possible*, split into **Yours** and **Opponent's**: at the start, as White, you see all the main ones (≈60 curated openings and defenses: Ruy Lopez, Italian, Sicilian with Najdorf/Dragon, French, Caro-Kann, Queen's Gambit, Indian defenses, Dutch, London, etc.); each move removes those no longer reachable. For each line: moves already played struck through, next move highlighted, a progress bar, a check mark once completed. **Transpositions** (same position reached with a different move order) are recognized by comparing positions, not just sequences.
  - *Endgames*: classification of the current endgame by material (Queen/Rook vs King, two Bishops, Bishop and Knight, King and pawn, Queen vs Rook, Queen vs pawn on the seventh, pawn/Rook/Queen/Knight endgames, opposite- or same-colored Bishops, Bishop vs Knight, Rook vs minor piece, insufficient material) with a technical tip for each (opposition, rule of the square, Lucena/Philidor, etc.), and the list of endgames **still reachable** with the remaining material, split into "you can win with…", "the opponent can win with…" and "other endgames". The list shrinks as pieces are captured.
  - Database: 3,865 lines from the [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) dataset (CC0, public domain), loaded on demand in a separate chunk; it can be regenerated with `scripts/generate-openings.py`.
- **"Play" lobby**: the Play tab now shows the open game or, if there isn't one, a screen to start a new one (level + White / Black / **Random**) or resume those in progress. Before, "Play" without a game showed an unsaved board. The board toolbar has a "My games" button to go back to the lobby.
- **Persistent AI profile analysis**: the AI coach's reports are saved on the device (last 5) with **generation date and time** and the number of games analyzed; they stay visible after a restart, while regenerating and on errors. A notice appears when there are new games since then, plus chips to reread previous reports.
- **Android Back button** (`@capacitor/app`): first closes dialogs and full-screen views, then goes back to Home, then sends the app to the background.
- **Per-screen error boundary**: a rendering error shows a recovery screen (Retry / Home) instead of leaving the app black.
- **Privacy policy** (`docs/privacy-policy.md`, IT/EN) and a link in Settings, required for the Play Store listing; an **Engine** section in Settings (Stockfish 18, offline, GPLv3).
- Translated AI questions, model list and AI error messages (invalid key, quota, overload, model unavailable, no network, blocked response).

### Changed
- **Engine: Stockfish 10-dev (2019) → Stockfish 18 Lite** (single-threaded WASM, ≈7 MB, works without CORS headers and in the Android WebView). The game header said "Stockfish 16" but the bundled binary was from 2019.
- **Real difficulty levels**: the old engine didn't support `UCI_Elo` / `UCI_LimitStrength`, so the "ELO" levels were just Skill Level. Now: `UCI_Elo` for levels ≥ 1320, Skill Level below (beginner levels), full strength for MAX; every search also has a time limit to stay responsive on phones.
- **Hints and evaluation separated**: "hint strength" only changes the suggested move; the evaluation used for annotations, accuracy and the report always comes from a search of at least 12 plies, so it is consistent across levels.
- **AI integration rewritten** (`src/lib/ai/gemini.ts`):
  - migrated from the deprecated `@google/generative-ai` SDK to the new **`@google/genai`**;
  - every request is "anchored" to facts: explicit description of the pieces, material, check, legal moves, Stockfish's evaluation from the player's point of view, best move and **main line converted to SAN** (before, the best move was passed in UCI like `e2e4`, without the board), opening name;
  - system rules against hallucinations (don't invent pieces or moves, use the engine line for variations, say when unsure);
  - "Analyze last move" uses the position **before and after your move** with their evaluations and the engine's alternative (before, it used the position after the opponent's reply);
  - the report passes the before/after evaluations and the pawn loss for every move;
  - the chat remembers the **latest messages** of the conversation and answers in the app's language (before, the language was guessed from accents and could force English);
  - a **dynamic model list** read from the user's Gemini account, defaulting to the stable `gemini-flash-latest` aliases (the previous fixed IDs become obsolete over time); automatic fallback to another model on overload, quota or unavailable model.
- The tutor chat and game state reset when switching games; reopening a finished game makes the report available again.
- Saved finished games are limited to the latest 50 (games in progress are never deleted).
- Assets with relative paths (`base: './'`), required by the Electron build.
- Footer: "All rights reserved" replaced with GPL-3.0, consistent with the project's license.

### Fixed
- **Black screen when switching screens**: `react-chessboard` throws `Square width not found` when it animates a piece and can't find the visible square. All boards used the same id, so the report's board looked for squares in the main (hidden) one: the exception unmounted the whole app. Each board now has a unique id, animations are disabled on hidden screens and there is a per-screen error boundary.
- **Sounds sometimes not playing**: the `AudioContext` was unlocked only once: after the app went to the background it stayed suspended and `play()` waited for a `resume()` that never comes without a tap (sounds lost or played late all at once). Unlocking now stays active for the whole session, `resume()` has a timeout and, if the context doesn't restart, the sound is played with an `<audio>` element.
- **"Dirty" evaluations and annotations**: when the position changed during a search, the previous search's `bestmove` arrived and was saved as the new position's evaluation; also, with Skill Level active the engine emits `multipv 2…4` lines that overwrote the main evaluation. Searches are now serialized (`stop` + discarding stale output) and only non-bound `multipv 1` lines are used.
- **Electron preload never loaded**: `main.ts` looked for `preload.js` while the build produced CommonJS code in an `.mjs` file, so `window.ipcRenderer` didn't exist. The preload is now emitted as `preload.cjs`, with `contextIsolation` and `sandbox` on and `nodeIntegration` off.
- **Electron production build**: it was loaded from `file://` with absolute paths (`/stockfish/…`, `/sounds/…`), so engine and sounds didn't work. The build is now served from a privileged `app://` protocol with `webSecurity` on; external links open in the system browser.
- After checkmate the evaluation showed the wrong sign or "Mate 9999": it now shows "Checkmate!".
- Resuming a saved game no longer announces the already played opening again.
- In the lobby the move count also included the PGN headers.

### Removed
- Old engine files (`stockfish.js`, `stockfish.wasm`, `stockfish.wasm.js`, Stockfish 10-dev) and the unused `stockfish.js` npm dependency.
- `@google/generative-ai` (replaced by `@google/genai`), the old openings dictionary `src/lib/chess/openings.ts` (43 entries), `public/vite.svg`, `.env.example` (the Gemini key is entered in the app since 0.0.17).

## [0.1.0] - 2026-11-22

### Changed
- **Complete Material 3 / Material You redesign**: the whole interface was redesigned following the M3 guidelines, without removing features. The previous UI can be recovered from the `v0.0.18-legacy-ui` tag.
  - **Design system** in `src/components/m3`: buttons (filled / tonal / outlined / text), icon button, FAB, card, list item, chip, M3 switch, segmented button, outlined text field and select with floating label, tabs, dialog, adaptive full-screen dialog, snackbar, navigation bar (mobile) and navigation rail (tablet/desktop), progress indicators. State layer + ripple on every interactive element.
  - **Dynamic color** generated at runtime from a seed color with `@material/material-color-utilities` (Tonal Spot scheme, surface-container roles included, harmonized success/warning extra colors). Light/dark/system theme with a synced `theme-color` meta.
  - **Typography** Roboto Flex + Roboto Mono (bundled offline), M3 type scale; **icons** Material Symbols Rounded as SVG (only the ones used end up in the bundle).
  - **Game screen**: player/opponent strips around the board, vertical evaluation bar, command toolbar, review banner, tabbed panel (Analysis · AI Tutor · Moves) with a grid move list; M3 dialogs for game over, promotion and new-game confirmation.
  - **Home**, **Profile**, **Settings**, **Onboarding**, **Game report**, **Help** and **Avatar** redesigned with cards, lists and single-tint charts consistent with the theme.

### Added
- **Theme color (Material You)**: 6 palettes to choose from in Settings; the whole app recolors.
- **Board theme**: Classic, Wood, Ocean or Material You (follows the palette).
- **AI chat suggestions**: chips with suggested questions when the chat is empty.
- Working link to the GitHub repository in Settings.

### Fixed
- Hardcoded English strings translated (tutor chat, relative game times, avatar dialog, difficulty levels).
- Opening detection no longer updates state during render (moved into an effect).

### Security / Dependencies
- **0 vulnerabilities** in `npm audit` (22 before, 1 critical and 6 high).
- **Electron 39 → 45** (the binary is now downloaded on first launch, no postinstall to approve).
- **Translations bundled** (`src/locales`) instead of `i18next-http-backend`: no network requests, they work offline and are ready on first render.
- Removed unused dependencies: `electron-builder`, `@capacitor/assets` (used on demand with `npx @capacitor/assets generate`), `concurrently`, `autoprefixer` (unneeded with Tailwind v4), `i18next-http-backend`.
- `allowScripts` in `package.json`: only `esbuild` approved.

## [0.0.18] - 2026-04-25

### Added
- **Losses by phase chart**: a profile card with a horizontal bar chart (opening / middlegame / endgame / tactical). A "last 10 losses" grid with trend indicators compared to the historical average.
- **Stats by color**: a profile card with win rate and average accuracy split by White and Black, computed from the game history.
- **Rating goal**: a profile card to set an ELO target. Shows a progress bar, remaining points and "reached" state. Can be edited and removed.

## [0.0.17] - 2026-04-20

### Added
- **User API key**: the Gemini key is no longer read from `.env` but entered by the user. Saved in localStorage, never shared. Removed `VITE_GEMINI_API_KEY` from `Chessboard` and `ChatInterface`.
- **AI model selection**: a field to choose the main and analysis model among 5 options (from Gemini 3.1 Pro to Flash-Lite). Default: `gemini-2.5-flash` (chat) + `gemini-3-flash-preview` (analysis).
- **API key step in onboarding**: a third step with key input (show/hide), model selection and a "How to get an API key?" link → `ilgalghi.github.io`. Can be skipped.
- **AI section in Settings**: edit the key, select models, same guide link.
- **Differentiated haptics**: `selectionStart` on piece pickup, `Light` for a move, `Medium` for a capture, `Warning`/`Success` for game over.
- **Android VIBRATE permission**: added `android.permission.VIBRATE` to `AndroidManifest.xml`.

### Fixed
- **"Square width not found" crash**: Stockfish moved while the view was hidden (`display:none`), rendering the board at zero width. The engine now stops when the view changes and moves are blocked via `isVisibleRef`.
- **Slow engine move on return**: if Stockfish had already computed its move before the user switched screens, it is now replayed immediately on return without recomputing.
- **Missing translations**: added ~50 missing keys in EN and IT: hint strength, PGN export, review mode, phase labels, AI settings and other strings previously hardcoded in Italian.
- **Hint strength in Italian even with EN language**: `HINT_STRENGTH_LEVELS` used hardcoded Italian strings. Converted to i18n keys (`labelKey`, `descKey`, `recommendedForKey`).

### Changed
- **PGN on Android → Copy**: on Capacitor (Android) the PGN export button copies to the clipboard instead of downloading the file. The icon changes from Download to Copy.
- **Updated Gemini models**: the selectable model list updated to the 5 most recent ones (Gemini 3.1 Pro, 3 Flash, 2.5 Flash, 3.1 Flash Lite, Flash-Lite Latest).

## [0.0.16] - 2026-04-20

### Changed
- **AI analysis model**: the analysis functions (`analyzeMove` and `explainBlunder`) in the Game report now use the stronger `gemini-2.5-flash` model for better chess accuracy, keeping `flash-lite` for the quick chat.
- **Automatic AI fallback**: an automatic fallback to `gemini-2.5-flash-lite` on a 503 error (temporary API overload) of the main model, preventing crashes visible to the user.

### Fixed
- **AI hallucinations in move analysis**: fixed the AI tutor making up move explanations (confusing pieces or missing checkmates) in the Game report.
  - Added an internal move translator (`describeMove`) that turns algebraic notation (e.g. `Nxd4+`) into a descriptive physical action in English ("Black Knight moved from c6 to d4..."), removing the geometric-reasoning problem for the model.
  - The prompt now receives the full context: the whole PGN history, the piece coordinates "before" and "after" the move, and the actual punishing reply played by the opponent.
  - Added a threat analyzer (`describeFen`) that explicitly tells the AI which enemy pieces threaten the target square, preventing mix-ups between pieces of the same type.

## [0.0.15] - 2026-04-20

### Added
- **Automatic language from the device**: i18n now detects the browser/OS language on first launch (`load: 'languageOnly'` + `supportedLngs`). Removed `debug: true` from the i18n config.
- **Experience level in onboarding**: the initial setup now includes a second step with 4 selectable cards (Beginner/Casual/Intermediate/Advanced). The choice sets the profile's starting ELO (800/1200/1600/2000) and Stockfish's default difficulty. Added "Be honest" to encourage an accurate choice.
- **PGN export**: a `⬇` button in three places: the Game report, the in-game history sidebar, and the in-progress game cards on Home. Uses the Web Share API on mobile (native share sheet), file download on desktop, clipboard as a fallback. The PGN is generated with full headers (`[Event]`, `[White]`, `[Black]`, `[Result]`).
- **Report from the profile history**: `MoveReportData[]` is now saved in the session at the end of every game. Each row of the history in Profile shows a "Report" button that reopens the full report (eval graph, annotated moves, mini board, AI).

### Fixed
- **Profile ELO didn't match the level chosen in onboarding**: choosing "Beginner" still started the profile at 1200. `setInitialRating` now overwrites `currentRating`, `bestRating` and `ratingHistory` with the correct value when onboarding completes.
- **Language select in Settings**: the selector showed "English" even with an Italian browser because it compared `i18n.language === 'it'` instead of `startsWith('it')`. Fixed to handle codes like `it-IT`.

## [0.0.14] - 2026-04-20

### Added
- **Inspect moves in the report**: clicking any move in the report list opens a mini panel with the board showing the position after that move, with green (move played) and orange (engine's best move) arrows.
- **AI analysis on every move**: the AI button (✦) is now available on every move, not only on mistakes and blunders. Good, brilliant or dubious moves can be explained by Gemini with the appropriate strategic/tactical context.

### Fixed
- **Black screen when clicking "Report"**: fixed a critical crash caused by a `useMemo` declared after an early return in the `GameReport` component, violating React's Rules of Hooks. The app unmounted the whole React tree, leaving the screen completely black.
- **Game-over buttons too close together**: the "New game", "Analyze game" and "Report" buttons now use a `flex-col` layout with a uniform gap instead of individual top margins, improving readability and spacing.

## [0.0.13] - 2026-04-03

### Added
- **AI profile analysis**: a profile feature that lets Gemini analyze your game history (results, accuracy, blunders, phases where you lose) to generate a personalized coaching report with strengths, weaknesses and a specific training plan.
- **Premove**: a chess.com-style premove system: you can now queue your move while the engine is thinking. The move is highlighted in blue and executed instantly after the opponent's reply if still legal.
- **Difficulty selection before the game**: a level selector directly in the "New game" dialog. This lets you set Stockfish's strength before starting, fixing the default level (1200) issue when playing Black.

### Changed
- **Audio system overhaul**: rewrote the whole `AudioService`, migrating from HTML5 Audio to the **Web Audio API** (`AudioContext`). This fixes intermittent audio and loading delays and ensures reliable playback on all browsers and mobile devices.
- **AI coaching refinement**: optimized the Gemini prompt for profile analysis: removed hallucinated units (e.g. "meters" instead of rating points) and forbade suggesting external platforms (Chess.com/Lichess), favoring the app's built-in features instead.

### Fixed
- **Audio on mobile**: an AudioContext unlock on the user's first tap, making sounds work correctly even on systems with restrictive autoplay policies.
- **Markdown in the report**: fixed Markdown rendering in the report's AI explanations; bold text, lists and headings are now rendered properly instead of raw text.
- **Consistent text sizes**: unified font sizes in the AI reports (Profile and Report) so lists and paragraphs no longer have different sizes.

## [0.0.12] - 2026-04-03

### Added
- **Game accuracy (Accuracy %)**: an accuracy calculator based on the loss of win probability (Win%) at each move, inspired by Lichess's algorithm. It automatically computes the overall average of your moves and adds it to the profile statistics.
- **Live win probability (Win%)**: a real-time "Win %" metric in the Evaluation panel. The side bar was also rewritten to scale logarithmically (Win%), accurately reflecting real chances instead of a plain pawn count.
- **Reopen report**: a visible button at the end of the game to reopen the graph and the Game report at any time, even after closing the popup.
- **Resume from a past move**: a "Resume from here" button while reviewing the game: it deletes the following moves and lets you play on against the computer from any past position.
- **Historical data in review**: while scrolling through the history (`<` `>` arrows), the evaluation panel now shows the data (CP, Win%, Best move) saved in real time during those past moves.
- **Improved AI coach (Gemini)**: Gemini now receives the full game context: the player's color (so it stops assuming White), win probability and normalized scores, for much more accurate and relevant analysis.
- **Dynamic UI perspective**: the whole interface (CP, Win%, evaluation bar) now adapts to the player's color: positive values and the bar going up always mean the user is winning, whether playing White or Black.
- **Dynamic graph in the report**: the Game report trend graph is now flipped automatically when playing Black, keeping the view intuitive: winning up, losing down.
- **Blunder-free streak**: a tracker showing how many games in a row you played without a single blunder (`??`), with an all-time personal best (`maxBlunderlessStreak`).
- **Recurring weak spots**: the system now categorizes your losses (Opening, Middlegame, Endgame or mass Tactical errors) to show your main weakness based on how you lose.
- **Advanced stats UI**: a new Profile card that neatly collects these advanced metrics (Average accuracy, Blunder-free streak, Weakness).
- **Accuracy explanation**: a dedicated paragraph in the Help menu that transparently explains how the model reduces Accuracy based only on the real win probability.

### Fixed
- **CP/Mate flipping**: the numeric evaluation no longer changes sign every turn in a confusing way; the data in `AnalysisPanel` is now always relative to your side.
- **Paradoxical accuracy fix**: fixed the algorithm that gave 100% accuracy for mistakes made in already hopeless positions. The system now correctly recognizes the player's polarity even with an imminent checkmate.

## [0.0.11] - 2026-04-01

### Added
- **Play as Black**: choose the color (White/Black) at the start of every new game; if you pick Black, Stockfish opens as White and the board rotates automatically.
- **Game report**: a post-game modal with: result, annotation counters, eval graph over the game, list of annotated moves with inline ?!/!/!! symbols.
- **AI explains mistakes**: a ✨ button next to every `??` and `?` in the report that asks Gemini why the move was wrong and what should have been played instead.
- **Alternative move in review**: while navigating the history, orange arrow = engine's best move, green arrow = move actually played (if different).
- **Best move in SAN**: in the report, the best move is shown in standard algebraic notation (e.g. "Nxd2") instead of raw UCI coordinates.
- **Annotation explanation in Help**: a new HelpDialog section explaining the `!!`/`??` system and why following the suggestions doesn't produce `!!`.

### Fixed
- **Eval graph oscillating at the end of the game**: positions with a forced mate now use a fixed ±799cp instead of Stockfish's raw values, which oscillated at every depth change.
- **"Best move = move played" contradiction**: if the engine suggested the same move that was played, the "Best move" field is omitted from the report and from the Gemini explanation.
- **Correct undo when playing Black**: undo removed the wrong pair of moves; it now identifies the engine's move correctly based on the engine's color.
- **Annotation polarity**: the annotation system works correctly regardless of the player's color.

## [0.0.10] - 2026-03-31

### Added
- **History navigation**: ◀ ▶ buttons to step through the game on the board, with a "Review — Move X/Y" indicator.
- **Hint button (💡)**: an on-demand hint when "Show best move" is off.
- **Hint strength**: a setting for the engine strength used for hints and the arrow (Auto / Beginner / Intermediate / Advanced / Expert / Maximum).
- **Move annotations**: detection of `??` `?` `?!` `!?` `!` `!!` with a colored toast and a chat message; can be turned on/off, with three modes (Serious only, Standard, All).
- **Toast variants**: different colors per notification type.

### Fixed
- Toast didn't disappear automatically (bug: an inline `onClose` reset the timer on every render).
- Annotations were computed on a mid-analysis eval; they now use the settled value after `bestmove`.
- Annotation thresholds calibrated to remove false positives in the opening (±100/150/250cp).

## [0.0.9] - 2026-01-22
### Added
- **Analyze Game**: Added "Analyze Game" button in Game Over popup to instantly get AI feedback on the match.

### Fixed
- **Fix audio race condition**
- **Android keyboard suggestions**: Fixed missing word suggestions on Android keyboard in AI Tutor chat input by adding proper HTML input attributes (autoComplete, autoCorrect, autoCapitalize, spellCheck)

## [0.0.8] - 2026-01-22

### Added
- **Premium Homepage Design**: Redesigned homepage with subtle chess pattern background, gradient overlays, and glassmorphism effects on cards.
- **Animated New Game Button**: Primary action button with shimmer animation and amber/bronze gradient.
- **Scroll to Top**: Clicking the Home icon in the navbar now scrolls to the top when already on the homepage.
- **Quick Access to Match History**: "Games Played" section is now clickable and navigates directly to the Match History in the Profile page.

### Changed
- **Homepage Color Scheme**: Changed from bright orange to darker, more elegant amber/bronze tones.
- **Player Avatar in Header**: Homepage now displays the player's custom avatar (from Profile) instead of a generic user icon.
- **Mini Board Pieces**: Replaced inconsistent Unicode chess pieces with clean, modern SVG pieces for all game preview cards.
- **Navbar Visibility**: Sidebar and bottom navigation bar are now always visible, including on the homepage.

### Fixed
- **Bishop SVG Rendering**: Fixed bishop pieces not displaying correctly in mini board previews.


## [0.0.7] - 2026-01-21

### Added
- **Multiple Parallel Games**: Players can now have multiple games in progress simultaneously.
- **Game Sessions**: Each game is saved with its state (position, moves, AI level) and can be resumed.
- **Ongoing Games List**: Homepage displays active games with level, move count, and last played time.
- **Mini Board Preview**: Each ongoing game card shows a mini chessboard preview of the current position.
- **Resume Game**: Click any ongoing game card to continue where you left off.
- **Delete Game**: Remove games you no longer want to continue.

### Changed
- **New Game Flow**: "Play" button now starts a fresh game session instead of resuming the last state.
- **Ongoing Games Layout**: Horizontal scrollable cards with board previews for better visual discovery.
- **Help Button**: Moved from sidebar to Settings page under "About" section for cleaner navigation.


## [0.0.6] - 2026-01-21

### Added
- **Homepage**: New home screen with Play, Profile, and Settings navigation cards with premium design.
- **First-Run Onboarding**: Welcome screen on first launch that asks for the player's name with elegant animations.
- **Home Navigation**: Added Home button to both desktop sidebar and mobile bottom bar.

### Changed
- **Default View**: App now opens to the homepage instead of directly to the chessboard.
- **Navigation Flow**: Players can access the chessboard via the "Play" button from the homepage.

## [0.0.5] - 2026-01-12

### Added
- **Audio Feedback**: Added sound effects for moves, captures, checks, and game over states.
- **Haptic Feedback**: Implemented vibration feedback for mobile devices (moves, captures, game events).
- **Settings**: Added a new "Sound & Feedback" section in the Settings page to toggle audio and haptic feedback independently.
- **Platform Detection**: Smart detection to automatically disable haptic feedback toggles on desktop environments.
- **Localization**: Added missing Italian and English translations for the new settings features.

## [0.0.4] - 2026-01-12

### Added
- **System Theme Support**: Added a "System" option in settings that automatically switches the app theme based on the device's color scheme (Light/Dark).
- **Theme Selector**: Replaced the simple light/dark toggle with a full selector for Light, Dark, and System modes.

### Changed
- **Settings UI**: Improved the language and theme selectors to display localized labels and icons directly within the trigger.

### Fixed
- **Theme Persistence**: Fixed a race condition where the saved theme preference was being overwritten by the default theme on app start.
