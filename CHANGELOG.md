# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [0.4.3] - 2026-11-22

### Fixed
- **Grafico della probabilità di vittoria che saliva e scendeva a zig-zag**: la valutazione di una posizione veniva salvata solo quando Stockfish terminava la ricerca. Se si muoveva prima (succede spesso su telefono, dove la ricerca è più lenta), quella posizione restava senza valutazione e nel riepilogo valeva 0, cioè 50%: il grafico tornava al 50% a ogni mossa del giocatore. Ora si salvano anche i risultati parziali di ogni profondità, legati alla posizione esatta (FEN), quindi resta la valutazione più profonda raggiunta.
- **Posizioni senza valutazione** (es. mosse di una partita ripresa da prima dell'analisi): non contano più come 50%; il grafico prosegue col valore precedente e precisione, perdita media e momenti chiave per il coach le ignorano. La precisione di Stockfish non risulta più 0% quando mancano dati.

### Repository
- Messaggi di commit in inglese da questa versione, in vista della repository pubblica.

## [0.4.2] - 2026-11-22

### Changed
- **Viola come colore dell'app**: la palette predefinita è ora il viola dell'icona (`#4A2A9E`), prima voce nella scelta dei colori in Impostazioni. Vale su web, desktop e Android fino alla versione 11; su Android 12+ resta predefinita la palette "Sistema (sfondo)", che usa il viola solo se il colore dello sfondo non è disponibile. Chi aveva scelto il vecchio viola (`#6750A4`) passa automaticamente al nuovo; chi aveva il verde lo mantiene. La scacchiera "Classica" resta verde.

## [0.4.1] - 2026-11-22

### Changed
- **Nuova icona**: torre (simbolo Material `chess_rook`) color crema su sfondo viola `#4A2A9E`, nello stile IconKitchen / Material 3 già usato per LapisCalc ma con un colore diverso per non confondere le due app. Il viola si distingue dalle altre app di scacchi (verdi, bianco/nero o legno) e richiama l'AI. Aggiornate icona Android adattiva e monocromatica (icone a tema), splash, favicon, icone web/desktop e icona da 512 px per il Play Store.

### Repository
- `scripts/make-icons.py` genera tutte le icone da un unico simbolo Material, con un piccolo rasterizzatore SVG in Pillow (nessuna nuova dipendenza); `scripts/android-icons.py` legge il colore di sfondo dalle icone generate.
- Rimossa `assets/exported-icons/` (vecchio export di IconKitchen); l'icona del Play Store è ora `assets/play-store-512.png`.

## [0.4.0] - 2026-11-22

L'app cambia nome: **Caissa Node / CaissaChess diventa Neurook** (*neuro*, la rete neurale, + *rook*, la torre: scacchi + intelligenza artificiale). Nome verificato su TMview, Play Store e Google prima della scelta.

### Changed
- **Nome dell'app "Neurook"** ovunque: titolo della finestra, Home, onboarding, Impostazioni, testi IT/EN, prompt del tutor AI, intestazione dei PGN esportati (`[Event "Neurook"]`, file `neurook-….pgn`), README e documentazione.
- **ID dell'app Android `com.ilgalghi.neurook`** (prima `com.ilgalghi.caissa`), cambiato ora perché dopo la prima pubblicazione sul Play Store non si può più modificare. Sul telefono viene installata come app nuova: la vecchia "CaissaChess" va disinstallata a mano e i suoi dati non vengono trasferiti.
- **Plugin nativo rinominato** in `neurook-native` (`NeurookNative`, package Java `com.ilgalghi.neurook.nativeplugin`).

### Note
- Restano volutamente i vecchi identificativi interni che conservano i dati: le chiavi `caissa_*` della `localStorage` (partite e profilo) e l'origine `app://caissa` della versione desktop, così su web e desktop non si perde nulla.
- Repository GitHub rinominato in `ilGalghi/Neurook` (i vecchi link reindirizzano automaticamente).

## [0.3.4] - 2026-11-22

Seconda prova su telefono: spazio sopra la scacchiera usato meglio e righe tagliate nelle Impostazioni.

### Changed
- **Barra superiore della partita su telefono e tablet**: in alto ci sono ora la freccia per tornare a "Le mie partite", il nome dell'apertura in corso (o "Posizione iniziale") e il numero di mossa, oppure l'esito a partita finita. La freccia è stata tolta dalla barra degli strumenti sotto la scacchiera, dove resta solo su desktop.
- **Valutazione orizzontale in alto**: su telefono e tablet la barra di valutazione verticale accanto alla scacchiera è sostituita da una scheda in alto con valutazione numerica, probabilità di vittoria e barra orizzontale. La scacchiera usa così tutta la larghezza e lo spazio vuoto sopra di lei si riduce; resta comunque in basso, a portata di pollice.

### Fixed
- **Impostazioni, testi tagliati**: le descrizioni delle voci vanno a capo su due righe invece di essere troncate con "…" (es. "Feedback aptico per tutte le interazioni").
- **Impostazioni, chiave API**: il pulsante "Cambia API key" non esce più dallo schermo; la chiave mascherata si accorcia al suo posto.

### Repository
- Aggiunto `CLAUDE.md` con comandi, convenzioni e regole di commit/release del progetto.

## [0.3.3] - 2026-11-22

Prima prova su telefono reale: correzioni per Android.

### Added
- **Colori Material You di sistema**: su Android 12+ la palette predefinita è "Sistema (sfondo)" e usa il colore dello sfondo del telefono, come le app di sistema. Viene riletto quando si torna all'app, quindi segue i cambi di sfondo. Le palette fisse restano selezionabili nelle Impostazioni.
- **Plugin nativo `caissa-native`** (`native/caissa-native/`): piccolo plugin Capacitor in Java per l'aptica di sistema e i colori dello sfondo.

### Changed
- **Feedback aptico vero**: `@capacitor/haptics` su Android faceva vibrare il motore con forme d'onda fisse (fino a 100 ms), percepite come vibrazioni forti. Ora si usa il feedback aptico di sistema (`performHapticFeedback`), corto e calibrato dal produttore:
  - tick leggero quando si muove un pezzo;
  - click più deciso per le catture;
  - "drag start" quando si solleva un pezzo;
  - "reject" per scacco e fine partita, "confirm" per la vittoria;
  - tocco leggero sui pulsanti, limitato a uno ogni 80 ms.
  Rispetta l'impostazione di sistema "Feedback al tocco". `@capacitor/haptics` è stato rimosso.
- **Scacchiera più in basso su telefono**: il blocco della scacchiera (avversario, scacchiera, giocatore, comandi) occupa la prima schermata ed è spostato verso il basso, a portata di pollice come su Lichess. Le schede Analisi/Teoria/Tutor/Mosse si raggiungono scorrendo. Su desktop non cambia nulla.
- **Icona dell'app**: le icone generate da `@capacitor/assets` aggiungevano un margine extra (cavallo piccolo). Il nuovo `scripts/android-icons.py` genera icone adattive a tutta superficie, il livello monocromatico per le icone a tema di Android 13+ e le icone legacy.

### Repository
- **Repository riorganizzata**:
  - la documentazione è in `docs/`:
    - `ARCHITECTURE.md` unisce e aggiorna i vecchi `CONTEXT.md` e `GEMINI.md`;
    - `ANDROID.md` sostituisce `TO_CAPACITOR.md`, che descriveva una migrazione ormai completata;
    - `TODO.md` unisce `TODO.md` e `proposte.md`, senza le voci già realizzate;
    - lo screenshot è in `docs/images/`;
  - in root restano solo codice, configurazione, README, CHANGELOG e licenza.
- `dist-electron/` non è più versionata (output di build, ora in `.gitignore` e ignorata da ESLint).
- Le icone Android/iOS esportate (`public/logo/android`, `public/logo/ios`), non usate dall'app ma copiate in ogni build, sono state spostate in `assets/exported-icons/`.
- README riscritto: funzioni attuali, script, indice della documentazione, licenze dei dati. Nuovi script `npm run android:sync` e `npm run android:open`.

## [0.3.2] - 2026-11-22

### Added
- **Copia PGN ovunque**: pulsante "Copia PGN" (negli appunti, con conferma) accanto a "Scarica PGN" nella lista **Partite in corso** di Gioca (prima non c'era alcun export), nelle card della Home, nella scheda Mosse e nel Riepilogo partita. Su Android resta solo "Copia", perché i download di file sono scomodi nella WebView.

### Changed
- Miniature delle partite in corso nella schermata Gioca orientate dal lato del giocatore.

## [0.3.1] - 2026-11-22

### Fixed
- **Stockfish a volte smetteva di rispondere** (profondità ferma, "Miglior mossa: …", il motore non muoveva più). Succedeva quando si muoveva mentre Stockfish stava ancora calcolando il suggerimento. La versione WASM single-thread di Stockfish **scarta un `go` che arriva mentre la ricerca precedente si sta ancora fermando**: arrivava il `bestmove` della ricerca annullata (che veniva scartato correttamente), ma quello della nuova ricerca non arrivava mai.
  - Dopo uno `stop`, i comandi successivi (`setoption`, `position`, `go`) vengono **messi in coda e inviati solo quando la ricerca annullata ha risposto**, con un limite di sicurezza di 1,5 s.
  - **Watchdog**: se una ricerca non risponde entro il tempo previsto più 4 s, viene rilanciata automaticamente (fino a 3 tentativi).
  - Verificato con una partita automatica a mosse rapide, ripetuta più volte: il motore risponde sempre.

## [0.3.0] - 2026-11-22

### Added
- **Home ridisegnata**:
  - saluto in base all'ora del giorno;
  - card "**Continua la partita**" in evidenza, con l'ultima partita in corso (mini-scacchiera orientata dal tuo lato, livello, colore, mosse giocate) e i pulsanti Riprendi / Nuova partita;
  - card **rating** con andamento delle ultime partite (sparkline e variazione ±) e record personale;
  - card **Forma recente**: ultimi 10 risultati V/S/P, serie attuale, precisione media e vittorie;
  - barra di avanzamento dell'**obiettivo rating**;
  - **Apertura del giorno** (cambia ogni giorno): mini-scacchiera animata, spiegazione e pulsante "Provala col Bianco/Nero", che avvia subito una partita con quel colore;
  - **Finale del giorno**, animato e con la tecnica da usare;
  - carosello con le altre partite in corso e accesso rapido a profilo, cronologia e impostazioni.
- **Riepilogo partita**:
  - **statistiche**: precisione tua e di Stockfish, perdita media in centipedoni, quante tue mosse coincidono con quelle del motore, conteggio di blunder/errori/imprecisioni, **errore più grave** (toccandolo si apre la mossa), apertura giocata, numero di mosse e livello;
  - **grafico della probabilità di vittoria** (0–100%, tua prospettiva) al posto del grafico in centipedoni tagliato a ±8; punti rossi/arancioni sui tuoi `??`/`?`, linea verticale sulla mossa selezionata, tocco sul grafico per aprire la mossa;
  - l'**ispettore della mossa** si apre **sotto la riga della mossa** selezionata (prima era in alto e non si vedeva) e scorre in vista. Ogni mossa viene **rianalizzata da Stockfish a piena forza**: valutazione prima → dopo, probabilità di vittoria persa, mossa migliore con freccia e linea principale, oppure "prima scelta di Stockfish";
  - **chat con il coach sulla partita**: domande libere sull'intera partita con PGN, statistiche, momenti chiave valutati da Stockfish e la mossa eventualmente selezionata; domande suggerite.
- **Scheda Analisi**:
  - mossa migliore in notazione normale (Bb5, non f1b5), anche nella barra sotto la scacchiera;
  - **linea principale di Stockfish**;
  - card **Dati della posizione** calcolata senza motore: materiale (+/−), pezzi catturati da te e dall'avversario, fase di gioco, mosse legali tue e dell'avversario, **pezzi in presa** (attaccati e non difesi, o attaccati da un pezzo di valore minore), scacchi disponibili e apertura.
- **Teoria**:
  - toccando una mossa di teoria la card animata mostra **tutta la linea** che ne segue (la continuazione più frequente nel database, fino a 8 semimosse), con nome e spiegazione; si chiude con la X o cambiando posizione;
  - **badge "SF"** sulle mosse di teoria, sulle aperture e sull'attacco/difesa suggerita quando coincidono con la mossa consigliata da Stockfish, così si vede quale apertura sceglie anche il motore.
- **Conferme di esportazione**: "PGN della partita copiato negli appunti / salvato nei download / condiviso", da Home, scheda Mosse e Riepilogo.
- **Chat**: aperture annunciate con ⚪/⚫ per Bianco e Nero.
- **Guida** riscritta per le funzioni attuali, con le nuove voci Profilo e Personalizzazione.

### Changed
- **Annotazioni basate sulla probabilità di vittoria** (come Lichess) invece che sui centipedoni: imprecisione se si perde ≥ 5%, errore ≥ 10%, blunder ≥ 15%. Perdere materiale in una posizione già persa non è più un blunder: ad esempio 24.Kg1 a −11,9 → −15,8 non viene più segnato `??`.
- **Spiegazioni AI coerenti con le annotazioni**: nel riepilogo l'AI riceve la valutazione appena ricalcolata da Stockfish e il **verdetto calcolato** dall'app (con l'istruzione di non contraddirlo); "Analizza ultima mossa" fa lo stesso. Prima l'AI usava una fonte diversa e poteva dire "ottima mossa" su una mossa segnata `??`. Se la mossa del motore non è nota, l'AI non afferma più che la mossa giocata fosse la prima scelta.

### Fixed
- **Export PGN su desktop**: `isAndroid()` risultava vero ovunque, perché il core di Capacitor è sempre caricato, quindi su desktop il PGN veniva copiato invece di essere scaricato. Ora il controllo usa la piattaforma reale.
- Etichetta "Posizione iniziale" tagliata nelle mini-scacchiere animate.

## [0.2.1] - 2026-11-22

### Added
- **Mini scacchiere animate nella Teoria** — ogni apertura (toccando la riga) e ogni finale mostra una piccola scacchiera che riproduce la linea mossa per mossa, come una GIF: casella di partenza/arrivo evidenziate, mossa corrente, play/pausa e ricomincia; si mette in pausa da sola quando non è visibile. Le aperture hanno una **spiegazione dell'idea** (IT/EN) per tutte le 58 linee principali.
- **Finali con dimostrazione** — Donna/Torre/due Alfieri/Alfiere e Cavallo contro Re, Re e pedone, Donna contro Torre, Donna contro pedone in settima e la **posizione di Lucena** (con il "ponte") hanno una linea dimostrativa generata da Stockfish 18 contro se stesso (profondità 18); gli altri finali mostrano una posizione d'esempio.
- **Attacco suggerito / Difesa suggerita** — in cima alla Teoria una card con l'apertura consigliata per il tuo colore e il tuo rating (es. Italiana o Sistema Londra sotto 1400, Spagnola e Catalana più in alto; Caro-Kann, Gambetto di Donna rifiutato, Nimzo-Indiana… con il Nero), scelta tra quelle ancora possibili, con animazione, spiegazione e pulsante "Prossimo passo" che mostra la mossa sulla scacchiera.
- **Schemi ancora possibili** — quando la partita esce dalle linee esatte (es. 1.e3 o 1.d3) le aperture restano elencate se i pezzi del lato che le gioca sono ancora compatibili con lo schema finale (pezzi già sulle case giuste, pedoni ancora in avanzamento sulla stessa colonna, al massimo due spinte di pedone "extra"), con le mosse che mancano. Se non resta nulla compare un promemoria dei principi di apertura.
- **AI: verifica col motore delle mosse citate** — se nella chat chiedi di una mossa ("e se gioco Nxa2?", anche con lettere italiane come Cxa2), l'app la analizza con una seconda istanza di Stockfish e passa all'AI valutazione e continuazione migliore, così la risposta individua la confutazione vera invece di indovinarla.
- **Idee per le prossime versioni** aggiunte al `TODO.md` (con e senza AI, Play Store); segnate come fatte le voci già realizzate.

### Changed
- **Modelli Gemini** — il nuovo SDK usava l'endpoint `v1`, dove gli alias `gemini-*-latest` e i modelli recenti non esistono (errore "modello non disponibile"): ora usa `v1beta`. Default: **Gemini Flash-Lite (latest)** per la chat (veloce, quota gratuita ampia) e **Gemini Flash (latest)** per le analisi, con catena di fallback `flash-latest → 2.5-flash → flash-lite-latest → 2.5-flash-lite` in caso di sovraccarico (503), quota o modello assente. L'elenco nelle Impostazioni mostra **solo modelli testuali** (esclusi immagini/Nano Banana, TTS, audio, Live, trascrizione, embedding, agenti, robotica).
- **Contesto AI più preciso** — per ogni mossa descritta l'app calcola chi dà scacco (anche di scoperta) e quali pezzi nemici attacca il pezzo mosso; la valutazione è spiegata a parole ("l'avversario sta meglio di circa 1,5 pedoni") per evitare inversioni di segno.

### Fixed
- **Teoria: 0 aperture disponibili** dopo una prima mossa poco comune (es. 1.d3 o 1.e3): ora restano gli schemi compatibili per entrambi i lati.
- **Risultato salvato sbagliato giocando col Nero** — a fine partita la sessione salvava "vittoria"/"sconfitta" come se il giocatore fosse sempre il Bianco (le statistiche erano corrette, ma lobby, riepilogo ed export no).
- **Export PGN** — intestazioni duplicate esportando una partita dalla Home (le partite salvate contengono già gli header) ed etichetta ELO diversa da quella mostrata nell'app (es. 1200 invece di 1225).

## [0.2.0] - 2026-11-22

Release dedicata ai "motori" dell'app (scacchi, AI, audio, piattaforme) e alla preparazione per il Play Store, più la nuova sezione **Teoria**.

### Added
- **Scheda Teoria (aperture e finali dinamici)** — nuova scheda nel pannello di gioco, accanto ad Analisi, Tutor e Mosse.
  - *Apertura in corso*: nome ECO della linea più profonda riconosciuta (es. "Italian Game: Two Knights Defense") e avviso "fuori teoria" quando la partita esce dal libro.
  - *Mosse di teoria* per chi deve muovere, con il nome dell'apertura a cui portano; toccandone una compare una freccia blu di anteprima sulla scacchiera.
  - *Aperture ancora possibili*, divise in **Tue** e **Avversario**: all'inizio con il Bianco vedi tutte le principali (≈60 aperture e difese curate: Spagnola, Italiana, Siciliana e varianti Najdorf/Dragone, Francese, Caro-Kann, Gambetto di Donna, Indiane, Olandese, Londra, ecc.); ogni mossa elimina quelle non più raggiungibili. Per ogni linea: mosse già giocate barrate, prossima mossa evidenziata, barra di avanzamento, spunta quando è stata giocata. Le **trasposizioni** (stessa posizione con ordine di mosse diverso) sono riconosciute confrontando le posizioni, non solo le sequenze.
  - *Finali*: classificazione del finale in corso per materiale (Donna/Torre contro Re, due Alfieri, Alfiere e Cavallo, Re e pedone, Donna contro Torre, Donna contro pedone in settima, finali di pedoni/Torri/Donne/Cavalli, Alfieri di colore contrario o uguale, Alfiere contro Cavallo, Torre contro pezzo minore, materiale insufficiente) con un consiglio tecnico per ognuno (opposizione, regola del quadrato, Lucena/Philidor, ecc.), e l'elenco dei finali **ancora raggiungibili** con il materiale rimasto, divisi in "puoi vincere con…", "l'avversario può vincere con…" e "altri finali". La lista si riduce man mano che i pezzi vengono catturati.
  - Database: 3.865 linee dal dataset [lichess-org/chess-openings](https://github.com/lichess-org/chess-openings) (CC0, pubblico dominio), caricato on-demand in un chunk separato; rigenerabile con `scripts/generate-openings.py`.
- **Lobby "Gioca"** — la scheda Gioca ora mostra la partita aperta oppure, se non ce n'è una, una schermata per iniziarne una nuova (livello + Bianco / Nero / **Casuale**) o riprendere quelle in corso. Prima "Gioca" senza partita mostrava una scacchiera non salvata. Nella barra comandi della scacchiera c'è il pulsante "Le mie partite" per tornare alla lobby.
- **Analisi AI del profilo persistente** — i report del coach AI vengono salvati sul dispositivo (ultimi 5) con **data e ora di generazione** e numero di partite analizzate; restano visibili dopo il riavvio, durante la rigenerazione e in caso di errore. Avviso quando ci sono nuove partite da allora e chip per rileggere i report precedenti.
- **Tasto Indietro di Android** (`@capacitor/app`) — chiude prima dialog e schermate a tutto schermo, poi torna alla Home, poi mette l'app in background.
- **Error boundary per schermata** — un errore di rendering mostra una schermata di recupero (Riprova / Home) invece di lasciare l'app nera.
- **Privacy policy** (`docs/privacy-policy.md`, IT/EN) e link nelle Impostazioni, necessari per la scheda del Play Store; sezione **Motore** nelle Impostazioni (Stockfish 18, offline, GPLv3).
- Domande AI, elenco modelli e messaggi di errore AI tradotti (chiave non valida, quota, sovraccarico, modello non disponibile, rete assente, risposta bloccata).

### Changed
- **Motore: Stockfish 10-dev (2019) → Stockfish 18 Lite** (WASM single-thread, ≈7 MB, funziona senza header CORS e nella WebView Android). L'header della partita diceva "Stockfish 16" ma il binario incluso era del 2019.
- **Livelli di difficoltà reali** — il vecchio motore non supportava `UCI_Elo` / `UCI_LimitStrength`, quindi i livelli "ELO" erano solo Skill Level. Ora: `UCI_Elo` per i livelli ≥ 1320, Skill Level sotto (livelli principianti), forza piena per MAX; ogni ricerca ha anche un limite di tempo per restare reattiva sui telefoni.
- **Suggerimenti e valutazione separati** — la "forza del suggerimento" cambia solo la mossa consigliata; la valutazione usata per annotazioni, precisione e riepilogo viene sempre da una ricerca ad almeno 12 semimosse, quindi è coerente tra livelli diversi.
- **Integrazione AI riscritta** (`src/lib/ai/gemini.ts`):
  - migrazione dall'SDK deprecato `@google/generative-ai` al nuovo **`@google/genai`**;
  - ogni richiesta è "ancorata" ai fatti: descrizione esplicita dei pezzi, materiale, scacco, mosse legali, valutazione Stockfish dal punto di vista del giocatore, mossa migliore e **linea principale convertite in SAN** (prima la mossa migliore era passata in UCI tipo `e2e4`, senza scacchiera), nome dell'apertura;
  - regole di sistema contro le allucinazioni (non inventare pezzi o mosse, usare la linea del motore per le varianti, dire quando non si è sicuri);
  - "Analizza ultima mossa" usa la posizione **prima e dopo la tua mossa** con le relative valutazioni e l'alternativa del motore (prima usava la posizione dopo la risposta dell'avversario);
  - il riepilogo passa le valutazioni prima/dopo e la perdita in pedoni per ogni mossa;
  - la chat ricorda gli **ultimi messaggi** della conversazione e risponde nella lingua dell'app (prima la lingua veniva indovinata dagli accenti e poteva forzare l'inglese);
  - **elenco modelli dinamico** letto dall'account Gemini dell'utente, default sugli alias stabili `gemini-flash-latest` (gli ID fissi precedenti diventano obsoleti nel tempo); fallback automatico su un altro modello in caso di sovraccarico, quota o modello non disponibile.
- La chat del tutor e lo stato della partita si azzerano quando si cambia partita; riaprendo una partita conclusa il riepilogo torna disponibile.
- Le partite concluse salvate sono limitate alle ultime 50 (le partite in corso non vengono mai eliminate).
- Asset con percorsi relativi (`base: './'`), necessari per la build Electron.
- Footer: "All rights reserved" sostituito con GPL-3.0, coerente con la licenza del progetto.

### Fixed
- **Schermo nero cambiando schermata** — `react-chessboard` lancia `Square width not found` quando anima un pezzo e non trova la casella visibile. Tutte le scacchiere usavano lo stesso id, quindi la scacchiera del Riepilogo cercava le caselle in quella principale (nascosta): l'eccezione smontava l'intera app. Ora ogni scacchiera ha un id univoco, le animazioni sono disattivate a schermata nascosta e c'è un error boundary per schermata.
- **Suoni che a volte non si sentivano** — l'`AudioContext` veniva sbloccato una sola volta: dopo che l'app andava in background restava sospeso e `play()` aspettava un `resume()` che senza un tocco non arriva mai (suoni persi o riprodotti in ritardo tutti insieme). Ora lo sblocco resta attivo per tutta la sessione, `resume()` ha un timeout e, se il contesto non riparte, il suono viene riprodotto con un elemento `<audio>`.
- **Valutazioni e annotazioni "sporche"** — cambiando posizione durante una ricerca arrivava il `bestmove` della ricerca precedente, che veniva salvato come valutazione della nuova posizione; inoltre con Skill Level attivo il motore emette righe `multipv 2…4` che sovrascrivevano la valutazione principale. Ora le ricerche sono serializzate (`stop` + scarto dell'output obsoleto) e si usano solo le righe `multipv 1` non di tipo bound.
- **Preload Electron mai caricato** — `main.ts` cercava `preload.js` mentre la build produceva codice CommonJS in un file `.mjs`, quindi `window.ipcRenderer` non esisteva. Ora il preload viene emesso come `preload.cjs`, con `contextIsolation`, `sandbox` attivi e `nodeIntegration` disattivato.
- **Build Electron di produzione** — veniva caricata da `file://` con percorsi assoluti (`/stockfish/…`, `/sounds/…`), quindi motore e suoni non funzionavano. Ora la build è servita da un protocollo privilegiato `app://` con `webSecurity` attiva; i link esterni si aprono nel browser di sistema.
- Dopo lo scacco matto la valutazione mostrava il segno sbagliato o "Matto 9999": ora mostra "Scacco Matto!".
- Riprendendo una partita salvata non viene più annunciata di nuovo l'apertura già giocata.
- Nella lobby il numero di mosse contava anche le intestazioni PGN.

### Removed
- Vecchi file del motore (`stockfish.js`, `stockfish.wasm`, `stockfish.wasm.js`, Stockfish 10-dev) e dipendenza npm `stockfish.js` inutilizzata.
- `@google/generative-ai` (sostituito da `@google/genai`), vecchio dizionario aperture `src/lib/chess/openings.ts` (43 voci), `public/vite.svg`, `.env.example` (la chiave Gemini si inserisce nell'app dalla 0.0.17).

## [0.1.0] - 2026-11-22

### Changed
- **Redesign completo Material 3 / Material You** — tutta l'interfaccia è stata ridisegnata seguendo le linee guida M3, senza rimuovere funzioni. La UI precedente è recuperabile dal tag `v0.0.18-legacy-ui`.
  - **Design system** in `src/components/m3`: bottoni (filled / tonal / outlined / text), icon button, FAB, card, list item, chip, switch M3, segmented button, text field e select outlined con label flottante, tab, dialog, dialog full-screen adattivo, snackbar, navigation bar (mobile) e navigation rail (tablet/desktop), progress indicator. State layer + ripple su tutti gli elementi interattivi.
  - **Colore dinamico** generato a runtime da un colore seme con `@material/material-color-utilities` (schema Tonal Spot, ruoli surface-container inclusi, colori extra success/warning armonizzati). Tema chiaro/scuro/sistema con meta `theme-color` sincronizzato.
  - **Tipografia** Roboto Flex + Roboto Mono (bundle offline), scala tipografica M3; **icone** Material Symbols Rounded come SVG (solo quelle usate finiscono nel bundle).
  - **Schermata di gioco**: barre giocatore/avversario attorno alla scacchiera, barra di valutazione verticale, toolbar dei comandi, banner revisione, pannello a tab (Analisi · Tutor AI · Mosse) con lista mosse a griglia; dialog M3 per fine partita, promozione e conferma nuova partita.
  - **Home**, **Profilo**, **Impostazioni**, **Onboarding**, **Riepilogo partita**, **Guida** e **Avatar** ridisegnati con card, liste e grafici a tinta unica coerenti col tema.

### Added
- **Colore tema (Material You)** — 6 palette selezionabili nelle impostazioni; tutta l'app si ricolora.
- **Tema scacchiera** — Classica, Legno, Oceano o Material You (segue la palette).
- **Suggerimenti chat AI** — chip con domande suggerite quando la chat è vuota.
- Link funzionante al repository GitHub nelle impostazioni.

### Fixed
- Stringhe hardcoded in inglese tradotte (chat tutor, tempi relativi delle partite, dialog avatar, livelli di difficoltà).
- Il rilevamento delle aperture non aggiorna più lo stato durante il render (spostato in un effect).

### Security / Dependencies
- **0 vulnerabilità** su `npm audit` (prima 22, di cui 1 critica e 6 alte).
- **Electron 39 → 45** (il binario ora si scarica al primo avvio, nessun postinstall da approvare).
- **Traduzioni incluse nel bundle** (`src/locales`) al posto di `i18next-http-backend`: nessuna richiesta di rete, funzionano offline e sono pronte al primo render.
- Rimosse dipendenze inutilizzate: `electron-builder`, `@capacitor/assets` (si usa on-demand con `npx @capacitor/assets generate`), `concurrently`, `autoprefixer` (superfluo con Tailwind v4), `i18next-http-backend`.
- `allowScripts` in `package.json`: approvato solo `esbuild`.

## [0.0.18] - 2026-04-25

### Added
- **Grafico perdite per fase** — card nel profilo con barchart orizzontale (apertura / medio gioco / finale / tattico). Griglia "ultime 10 sconfitte" con indicatori trend rispetto alla media storica.
- **Statistiche per colore** — card nel profilo con win rate e accuratezza media separata per Bianco e Nero, calcolate sulla cronologia partite.
- **Obiettivo rating** — card nel profilo per impostare un traguardo ELO. Mostra barra di progressione, punti rimanenti e stato "raggiunto". Modificabile e rimovibile.

## [0.0.17] - 2026-04-20

### Added
- **API Key utente** — la chiave Gemini non viene più letta da `.env` ma inserita dall'utente. Salvata in localStorage, mai condivisa. Rimosso `VITE_GEMINI_API_KEY` da `Chessboard` e `ChatInterface`.
- **Selezione modello AI** — campo per scegliere modello principale e di analisi tra 5 opzioni (da Gemini 3.1 Pro a Flash-Lite). Default: `gemini-2.5-flash` (chat) + `gemini-3-flash-preview` (analisi).
- **Step API Key in onboarding** — terzo step con input chiave (mostra/nascondi), selezione modelli, link "Come ottenere una API key?" → `ilgalghi.github.io`. Saltabile.
- **Sezione AI nelle impostazioni** — modifica chiave, selezione modelli, stesso link guida.
- **Haptics differenziate** — `selectionStart` al pickup pezzo, `Light` per mossa, `Medium` per cattura, `Warning`/`Success` per fine partita.
- **Permesso VIBRATE Android** — aggiunto `android.permission.VIBRATE` in `AndroidManifest.xml`.

### Fixed
- **Crash "Square width not found"** — Stockfish faceva mossa mentre la view era nascosta (`display:none`), causando render del board a larghezza zero. Engine ora si ferma al cambio view e i movimenti vengono bloccati via `isVisibleRef`.
- **Mossa engine lenta al ritorno** — se Stockfish aveva già calcolato la mossa prima che l'utente cambiasse schermata, ora viene rigiocata immediatamente al ritorno senza ricalcolare.
- **Traduzioni mancanti** — aggiunte ~50 chiavi mancanti in EN e IT: hint strength, export PGN, review mode, phase labels, AI settings e altre stringhe precedentemente hardcoded in italiano.
- **Hint strength in italiano anche con lingua EN** — `HINT_STRENGTH_LEVELS` usava stringhe hardcoded in italiano. Convertito a chiavi i18n (`labelKey`, `descKey`, `recommendedForKey`).

### Changed
- **PGN su Android → Copia** — su Capacitor (Android) il pulsante export PGN copia negli appunti invece di scaricare il file. Icona cambia da Download a Copy.
- **Modelli Gemini aggiornati** — lista modelli selezionabili aggiornata ai 5 più recenti (Gemini 3.1 Pro, 3 Flash, 2.5 Flash, 3.1 Flash Lite, Flash-Lite Latest).

## [0.0.16] - 2026-04-20

### Changed
- **Modello AI Analisi** — le funzioni di analisi (`analyzeMove` e `explainBlunder`) nel Riepilogo Partita utilizzano ora il modello superiore `gemini-2.5-flash` per garantire maggiore accuratezza scacchistica, mantenendo `flash-lite` per la chat veloce.
- **Fallback AI Automatico** — implementato un sistema di fallback automatico a `gemini-2.5-flash-lite` in caso di errore 503 (sovraccarico temporaneo API) del modello principale, prevenendo crash visibili all'utente.

### Fixed
- **Allucinazioni AI Analisi Mosse** — risolto il problema per cui il tutor AI inventava le spiegazioni delle mosse (confondendo pezzi o non vedendo gli scacchi matti) nel Riepilogo Partita.
  - Aggiunto un traduttore di mosse interno (`describeMove`) che converte la notazione algebrica (es. `Nxd4+`) in un'azione fisica descrittiva in inglese ("Black Knight moved from c6 to d4..."), eliminando il problema del ragionamento geometrico per il modello.
  - Il prompt riceve ora il contesto completo: l'intera cronologia PGN, le coordinate dei pezzi "prima" e "dopo" la mossa, e l'effettiva mossa successiva di punizione giocata dall'avversario.
  - Aggiunto un analizzatore di minacce (`describeFen`) che indica esplicitamente all'AI quali pezzi nemici minacciano la casella target, impedendo scambi di identità tra pezzi dello stesso tipo.

## [0.0.15] - 2026-04-20

### Added
- **Lingua automatica dal dispositivo** — i18n rileva ora automaticamente la lingua del browser/OS al primo avvio (`load: 'languageOnly'` + `supportedLngs`). Rimosso `debug: true` dalla config i18n.
- **Onboarding livello esperienza** — il setup iniziale ora include un secondo step con 4 card selezionabili (Principiante/Casual/Intermedio/Avanzato). La scelta imposta ELO iniziale del profilo (800/1200/1600/2000) e difficoltà di default di Stockfish. Aggiunto "Sii onesto" per incoraggiare una selezione accurata.
- **Export PGN** — pulsante `⬇` in tre posti: nel Riepilogo partita, nella sidebar cronologia in-game, e sulle card partite in corso in Home. Usa Web Share API su mobile (share sheet nativo), download file su desktop, clipboard come fallback. PGN generato con headers completi (`[Event]`, `[White]`, `[Black]`, `[Result]`).
- **Riepilogo dalla cronologia profilo** — `MoveReportData[]` viene ora salvato nella sessione al termine di ogni partita. Ogni riga della cronologia nel Profilo mostra il pulsante "Riepilogo" che riapre il report completo (grafico eval, mosse annotate, mini board, AI).

### Fixed
- **ELO profilo non corrispondeva al livello scelto in onboarding** — selezionando "Principiante" il profilo partiva comunque da 1200. Ora `setInitialRating` sovrascrive `currentRating`, `bestRating` e `ratingHistory` con il valore corretto al completamento dell'onboarding.
- **Select lingua nelle impostazioni** — il selettore mostrava "English" anche con browser in italiano perché confrontava `i18n.language === 'it'` invece di `startsWith('it')`. Corretto per gestire codici come `it-IT`.

## [0.0.14] - 2026-04-20

### Added
- **Ispeziona Mosse nel Riepilogo** — Cliccando su qualsiasi mossa nella lista del riepilogo si apre un mini-pannello con la scacchiera che mostra la posizione dopo quella mossa, con frecce verde (mossa giocata) e arancione (mossa ottimale del motore).
- **Analisi AI su tutte le mosse** — Il pulsante AI (✦) è ora disponibile su ogni mossa, non solo su errori e blunder. Mosse buone, brillanti o dubbie possono essere spiegate da Gemini con contesto strategico/tattico appropriato.

### Fixed
- **Schermata nera al click su "Riepilogo"** — Risolto un crash critico causato da una `useMemo` dichiarata dopo un early return nel componente `GameReport`, in violazione delle Hook Rules di React. L'app smontava l'intero albero React rendendo la schermata completamente nera.
- **Pulsanti fine partita troppo ravvicinati** — I pulsanti "Nuova Partita", "Analizza Partita" e "Riepilogo" ora usano un layout `flex-col` con gap uniforme invece di margin-top individuali, migliorando la leggibilità e la spaziatura.

## [0.0.13] - 2026-04-03

### Added
- **Analisi Profilo AI** — Aggiunta una funzionalità nel profilo che permette a Gemini di analizzare lo storico delle tue partite (risultati, precisione, blunder, fasi di perdita) per generare un report di coaching personalizzato con punti di forza, debolezze e un piano di allenamento specifico.
- **Premove (Mossa Anticipata)** — Implementato il sistema di premove in stile chess.com: ora puoi prenotare la tua mossa mentre il motore sta pensando. La mossa viene evidenziata in blu e贼eseguita istantaneamente dopo la risposta dell'avversario se ancora legale.
- **Selezione Difficoltà Pre-Partita** — Aggiunto un selettore di livello direttamente nel dialogo "Nuova Partita". Questo permette di impostare la forza di Stockfish prima di iniziare, risolvendo il problema del livello predefinito (1200) quando si gioca con il Nero.

### Changed
- **Overhaul Sistema Audio** — Riscritto l'intero `AudioService` migrando dalle API HTML5 Audio alle **Web Audio API** (`AudioContext`). Questo risolve i problemi di audio intermittente, i ritardi di caricamento e garantisce una riproduzione affidabile su tutti i browser e dispositivi mobili.
- **Raffinamento Coaching AI** — Ottimizzato il prompt di Gemini per l'analisi del profilo: rimosse le allucinazioni sulle unità di misura (es. "metri" invece di punti rating) e vietato il suggerimento di piattaforme esterne (Chess.com/Lichess), favorendo invece l'uso delle funzionalità integrate nell'app.

### Fixed
- **Audio su Mobile** — Implementato un sistema di sblocco dell'AudioContext al primo tocco dell'utente, garantendo che i suoni funzionino correttamente anche su sistemi con politiche restrittive sull'auto-play.
- **Markdown nel Riepilogo** — Corretto il rendering Markdown nelle spiegazioni AI del riepilogo partita; ora grassetti, elenchi e intestazioni vengono visualizzati correttamente invece del testo grezzo.
- **Consistenza Dimensioni Testo** — Uniformate le dimensioni dei caratteri nei report AI (Profilo e Riepilogo) per evitare che elenchi e paragrafi abbiano dimensioni differenti.

## [0.0.12] - 2026-04-03

### Added
- **Precisione partita (Accuracy %)** — Implementato un calcolatore di precisione basato sulla perdita di Probabilità di Vittoria (Win%) ad ogni mossa, ispirato all'algoritmo di Lichess. Calcola automaticamente la media complessiva delle tue giocate e la aggiunge alle statistiche del profilo.
- **Probabilità di Vittoria (Win%) live** — Aggiunta la metrica "Win %" in tempo reale nel pannello di Valutazione. Inoltre, la barra grafica laterale è stata riscritta per scalare su base logaritmica (Win%), riflettendo accuratamente le probabilità fisiche invece di un banale conteggio di pedoni.
- **Riapertura Riepilogo** — Aggiunto un pulsante visibile a fine gioco per riaprire comodamente il grafico e il Riepilogo Partita in qualsiasi momento, anche dopo aver chiuso il popup.
- **Riprendi da mossa storica** — Aggiunto il pulsante "Riprendi da qui" durante la revisione della partita: permette di cancellare le mosse successive e ricominciare a giocare contro il computer da qualsiasi posizione passata.
- **Dati storici in Revisione** — Durante lo scorrimento della cronologia (frecce `<` `>`), il pannello di valutazione mostra ora i dati (CP, Win%, Miglior Mossa) salvati in tempo reale durante quelle specifiche mosse passate.
- **Miglioramento AI Coach (Gemini)** — Gemini riceve ora il contesto completo della partita: colore del giocatore (per smettere di assumere che sia sempre il Bianco), Probabilità di Vittoria e punteggi normalizzati per fornire analisi molto più accurate e pertinenti.
- **Prospettiva UI dinamica** — L'intera interfaccia (CP, Win%, barra valutazione) si adatta ora automaticamente al colore del giocatore: i valori positivi e la barra verso l'alto indicano sempre che l'utente sta vincendo, indipendentemente dal fatto che giochi con il Bianco o con il Nero.
- **Grafico dinamico nel Riepilogo** — Il grafico dell'andamento nel Riepilogo Partita viene ora invertito automaticamente se si gioca con il Nero, mantenendo la visualizzazione intuitiva: vittoria verso l'alto, sconfitta verso il basso.
- **Serie Senza Blunder** — Aggiunto un tracker per farti sapere quante partite di fila sei riuscito a giocare senza mai inanellare un errore gravissimo (`??`), con record personale storico (`maxBlunderlessStreak`).
- **Punti Deboli Ricorrenti** — Il sistema ora categorizza le tue sconfitte (Apertura, Medio Gioco, Finale o Errori Tattici in massa) per mostrarti qual è il tuo punto debole principale in base a come perdi.
- **Statistiche Avanzate UI** — Nuova card nel Profilo che raccoglie in modo elegante tutte queste metriche avanzate (Precisione Media, Serie Senza Blunder, Debolezza).
- **Spiegazione Accuracy** — Aggiunto un paragrafo dedicato nel menu Aiuto per illustrare trasparemente ai giocatori come il modello decurta l'Accuracy solo in base alla reale probabilità di vittoria.

### Fixed
- **Oscillazione CP/Mate** — La valutazione numerica non cambia più segno ad ogni turno in modo confusionario; ora i dati in `AnalysisPanel` sono costantemente relativi alla tua posizione.
- **Fix Precisione Paradossale** — Corretto l'algoritmo che premiava con il 100% di precisione gli errori commessi in posizioni già disperate. Ora il sistema riconosce correttamente la polarità del giocatore anche in caso di scacco matto imminente.

## [0.0.11] - 2026-04-01

### Added
- **Gioca come Nero** — selezione del colore (Bianco/Nero) all'inizio di ogni nuova partita; se si sceglie Nero, Stockfish apre con il Bianco e la scacchiera si ruota automaticamente
- **Riepilogo Partita** — modal post-partita con: risultato, contatori annotazioni, grafico dell'eval durante la partita, lista mosse annotate con simboli ?!/!/!! inline
- **AI spiega gli errori** — pulsante ✨ accanto a ogni `??` e `?` nel riepilogo che chiede a Gemini perché la mossa era sbagliata e cosa si doveva giocare invece
- **Mossa alternativa in revisione** — durante la navigazione della cronologia, freccia arancione = mossa ottimale del motore, freccia verde = mossa effettivamente giocata (se diversa)
- **Best move in SAN** — nel riepilogo, la mossa ottimale è mostrata in notazione algebrica standard (es. "Nxd2") invece di coordinate UCI grezze
- **Spiegazione annotazioni nell'aiuto** — nuova sezione in HelpDialog che spiega il sistema `!!`/`??` e perché seguire i suggerimenti non genera `!!`

### Fixed
- **Grafico eval oscillante a fine partita** — le posizioni con matto forzato usano ora ±799cp fissi invece dei valori raw di Stockfish che oscillavano ad ogni cambio di profondità
- **Contraddizione "mossa ottimale = mossa giocata"** — se il motore suggeriva la stessa mossa giocata, il campo "Mossa ottimale" viene omesso nel riepilogo e dalla spiegazione Gemini
- **Undo corretto giocando come Nero** — l'annullamento rimuoveva la coppia sbagliata di mosse; ora identifica correttamente la mossa del motore in base al colore dell'engine
- **Annotazioni polarità** — il sistema di annotazioni funziona correttamente indipendentemente dal colore scelto dal giocatore

## [0.0.10] - 2026-03-31

### Added
- **Navigazione cronologia** — pulsanti ◀ ▶ per scorrere la partita sulla scacchiera con indicatore "Revisione — Mossa X/Y"
- **Pulsante Hint (💡)** — suggerimento su richiesta quando "Mostra Mossa Migliore" è disattivato
- **Potenza mossa suggerita** — impostazione per la forza dell'engine su hint e freccia (Auto / Principiante / Intermedio / Avanzato / Esperto / Massima)
- **Annotazioni mosse** — rilevamento `??` `?` `?!` `!?` `!` `!!` con toast colorato e messaggio in chat; attivabile/disattivabile con tre modalità (Solo gravi, Standard, Tutte)
- **Varianti Toast** — colori differenziati per tipo di notifica

### Fixed
- Toast non scompariva automaticamente (bug: `onClose` inline resettava il timer ad ogni render)
- Annotazioni calcolate su eval mid-analysis; ora usa il valore settled dopo `bestmove`
- Soglie annotazioni calibrate per eliminare falsi positivi in apertura (±100/150/250cp)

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
