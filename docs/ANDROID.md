# Android (Capacitor) — build e pubblicazione

Neurook è una web app React impacchettata per Android con [Capacitor](https://capacitorjs.com/) (`appId: com.ilgalghi.neurook`, vedi `capacitor.config.ts`). La cartella `android/` è generata da Capacitor e **non è nel repository** (è in `.gitignore`).

## Prerequisiti

- Node.js 20+
- Android Studio (Android SDK, Platform Tools) e JDK 17+

## Prima configurazione

```bash
npm install
npm run build                 # produce dist/ (e dist-electron/, ignorata da Capacitor)
npx cap add android           # crea la cartella android/ (solo la prima volta)
npx @capacitor/assets generate --android --splashBackgroundColor '#ffffff' --splashBackgroundColorDark '#141218'   # splash
python3 scripts/android-icons.py   # icone del launcher (dopo @capacitor/assets, che le sovrascrive)
```

Le immagini sorgente sono in `assets/` e si rigenerano con `python3 scripts/make-icons.py`: icona in stile IconKitchen, simbolo Material `chess_rook` crema (`#ECE7D6`) su viola (`#4A2A9E`). Lo script produce i livelli dell'icona adattiva, logo, icona da 512 px per il Play Store (`assets/play-store-512.png`), splash e icone web/desktop (`public/logo/web/`); colori e simbolo sono costanti in cima al file. `@capacitor/assets` non è tra le dipendenze (si usa con `npx`) e serve solo per lo splash: le sue icone adattive aggiungono un margine extra che rimpicciolisce il simbolo. `scripts/android-icons.py` (richiede Pillow) genera invece icone adattive a tutta superficie, il livello **monocromatico** per le icone a tema di Android 13+ e le icone legacy.

## Ciclo di sviluppo

```bash
npm run android:sync          # build + copia dist/ in android/
npm run android:open          # apre il progetto in Android Studio
```

`android:open` cerca Android Studio da solo (`scripts/open-android.mjs`), nell'ordine:
1. la variabile `CAPACITOR_ANDROID_STUDIO_PATH`;
2. snap (`/snap/bin/android-studio`);
3. `~/android-studio`, `/opt/android-studio` o JetBrains Toolbox.

Il percorso predefinito di Capacitor su Linux punta a una revisione fissa dello snap e smette di funzionare a ogni aggiornamento di Android Studio. Se Android Studio è installato altrove: `export CAPACITOR_ANDROID_STUDIO_PATH=/percorso/android-studio/bin/studio.sh`.

Da Android Studio: collega un telefono (debug USB) o avvia un emulatore e premi **Run**.

## Note tecniche

- **Stockfish 18 Lite** (`public/stockfish/`, ~7 MB) gira in un Web Worker WebAssembly single-thread: non servono header COOP/COEP e funziona offline.
- I percorsi degli asset sono relativi (`base: './'` in `vite.config.ts`), quindi funzionano sia in Capacitor sia in Electron.
- **Tasto Indietro**: gestito con `@capacitor/app` (`src/lib/backHandler.ts`): chiude dialog e schermate a tutto schermo, poi torna alla Home, poi mette l'app in background.
- **Plugin nativo `neurook-native`** (`native/neurook-native/`, installato come dipendenza `file:`): piccolo plugin Capacitor dell'app.
  - `haptic()` usa il feedback aptico di sistema (`View.performHapticFeedback`: tick, click, conferma, rifiuto) invece di far vibrare il motore. È calibrato dal produttore e rispetta l'impostazione di sistema "Feedback al tocco".
  - `getSystemColors()` legge il colore dello sfondo (Material You, Android 12+), usato dalla palette "Sistema".
- **Gradle da terminale** richiede JDK 21: `JAVA_HOME=~/.jdks/jbr-21* ./gradlew assembleDebug` (il JBR integrato nello snap di Android Studio è Java 25, non supportato da Gradle 8.14).
- **Rete**: serve `android.permission.INTERNET` solo per le funzioni AI (Gemini).
- **PGN**: su Android l'export copia negli appunti (i download di file nella WebView sono scomodi).
- **Dati**: profilo, partite e impostazioni sono in `localStorage` della WebView; vedi il TODO su `@capacitor/preferences`.

## Checklist Play Store

1. Aggiornare `versionCode` / `versionName` in `android/app/build.gradle` (allineati a `package.json`).
2. Creare un keystore di upload e configurare la firma (Android Studio → *Build → Generate Signed Bundle*).
3. Generare l'**AAB** di release.
4. Pubblicare la [privacy policy](privacy-policy.md) su un URL pubblico e inserirlo nella scheda.
5. **Sicurezza dei dati**: nessun dato raccolto dallo sviluppatore; le richieste AI (posizione, domande, statistiche) vanno direttamente a Google con la chiave dell'utente.
6. Testare su dispositivo reale: Android 15 edge-to-edge, tasto Indietro, suoni dopo il background, rotazione.
