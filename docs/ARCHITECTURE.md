# Architettura

Neurook è una singola web app **React 19 + TypeScript** costruita con **Vite**, distribuita come:

- **Android** con Capacitor (vedi [ANDROID.md](ANDROID.md));
- **Desktop** con Electron (`electron/`);
- **Web** (stessa build di `dist/`).

## Stack

| Area | Tecnologia |
|------|------------|
| UI | React 19, Tailwind CSS v4, design system Material 3 / Material You in `src/components/m3` |
| Colori | Generati a runtime da un colore seme con `@material/material-color-utilities` (`src/lib/theme`); seme predefinito viola `#4A2A9E` (colore dell'icona); su Android 12+ il predefinito è il colore dello sfondo |
| Icone / font | Material Symbols Rounded (SVG, `@material-symbols/svg-400`), Roboto Flex / Roboto Mono (`@fontsource-variable`) |
| Scacchi | `chess.js` (regole, FEN/PGN), `react-chessboard` (scacchiera) |
| Motore | Stockfish 18 Lite WASM single-thread (`public/stockfish/`, da `stockfish` di nmrugg, GPLv3) |
| AI | Google Gemini con `@google/genai` (caricato on-demand) |
| Grafici | `recharts` |
| i18n | `i18next` + `react-i18next`, traduzioni incluse nel bundle (`src/locales/{it,en}`) |
| Mobile | Capacitor 8 (`@capacitor/app`) + plugin locale `native/neurook-native` (aptica di sistema, colori Material You) |

## Struttura

```
src/
├── App.tsx                 # Navigazione (Home · Gioca · Profilo · Impostazioni), stato di partita e chat
├── components/
│   ├── m3/                 # Componenti Material 3 (Button, Card, Dialog, Tabs, NavigationBar/Rail…)
│   ├── Chess/              # Scacchiera, pannelli Analisi/Teoria, Riepilogo, mini-scacchiera animata
│   ├── AI/                 # Chat con il tutor
│   ├── Home/ Play/ Profile/ Settings/ Onboarding/
│   ├── ErrorBoundary.tsx   # Una schermata in errore non spegne l'app
│   └── PgnActions.tsx      # Copia / scarica PGN
├── hooks/
│   ├── useStockfish.ts     # Worker del motore (ricerche serializzate, watchdog)
│   ├── usePlayerStats.tsx  # Profilo, rating, statistiche
│   └── useGameSessions.tsx # Partite salvate
├── lib/
│   ├── ai/                 # gemini.ts (prompt "ancorati"), modelli, errori
│   ├── chess/              # eval (forza motore, classificazione mosse), aperture, finali, statistiche
│   ├── engine/             # analysisEngine.ts: seconda istanza Stockfish per l'AI e il riepilogo
│   ├── theme/              # Tema M3, ripple
│   └── audio.ts, haptics.ts, native.ts, storage.ts, exportPgn.ts, notify.ts, backHandler.ts
└── locales/                # it / en
native/neurook-native/       # Plugin Capacitor Android (Java)
scripts/                    # generate-openings.py, add-icon.py, make-icons.py, android-icons.py, open-android.mjs
docs/                       # Documentazione
```

## Motore (Stockfish)

- `useStockfish` gestisce un Web Worker. Le ricerche sono **serializzate**: prima di una nuova ricerca si invia `stop`; l'output della ricerca annullata viene scartato e i comandi successivi aspettano che abbia risposto, perché la build WASM single-thread perde un `go` ricevuto durante l'arresto. Un **watchdog** rilancia la ricerca se non arriva il `bestmove`.
- Si leggono solo le righe `multipv 1` non di tipo bound: con Skill Level attivo il motore usa il MultiPV internamente.
- Forza (`src/lib/chess/eval.ts`): `UCI_Elo` ≥ 1320, `Skill Level` sotto (livelli principianti), forza piena per MAX; ogni ricerca ha un limite di tempo.
- **Annotazioni** (`classifyMove`): si basano sulla perdita di probabilità di vittoria, come Lichess (?! ≥ 5%, ? ≥ 10%, ?? ≥ 15%).
- `analysisEngine.ts` è una seconda istanza a piena forza, usata per verificare le mosse citate in chat e per rianalizzare le mosse del riepilogo.

## Teoria

- `openingExplorer.ts`: 3.865 linee dal dataset [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0) in `openingsData.ts`, generato da `scripts/generate-openings.py` e caricato on-demand. Riconosce l'apertura in corso, le mosse di libro, le aperture ancora possibili per ciascun lato (linee esatte, trasposizioni, schemi compatibili) e la linea principale di una mossa.
- `endgames.ts`: classificazione dei finali per materiale e finali ancora raggiungibili; `endgameDemos.ts` contiene linee dimostrative generate da Stockfish.
- `openingIdeas.ts`: spiegazioni delle aperture principali e raccomandazioni per livello.

## AI (Gemini)

`src/lib/ai/gemini.ts` non passa mai solo un FEN: ogni prompt include la descrizione esplicita dei pezzi, le mosse legali, la valutazione di Stockfish dal punto di vista del giocatore (anche a parole), mossa migliore e linea principale in SAN, conseguenze calcolate delle mosse (scacchi, pezzi attaccati) e, quando serve, il verdetto calcolato dall'app. I modelli di default sono gli alias `gemini-flash-lite-latest` (chat) e `gemini-flash-latest` (analisi), con una catena di fallback; l'elenco dei modelli viene letto dall'account dell'utente. La chiave resta sul dispositivo.

## Convenzioni

- **Testi**: sempre con `t()` (IT/EN), mai stringhe fisse.
- **Stile**: solo token M3 (`bg-surface-container`, `text-on-surface-variant`, `text-title-medium`, `rounded-xl`, `shadow-elevation-1`…), niente colori fissi; gli elementi interattivi hanno la classe `state-layer`.
- **Componenti**: riusare `@/components/m3`; nuove icone con `python3 scripts/add-icon.py <nome>`.
- **Import** con alias `@/`.
- **Persistenza** con `storageService` (`src/lib/storage.ts`).
- **Errori**: fallire con garbo (motore, AI e rete non devono bloccare la partita).
