#!/usr/bin/env node
/**
 * Play Store graphics: localized phone screenshots (1080×1920) and the feature
 * graphic (1024×500) for it / en / es, written to store/<lang>/ (gitignored).
 *
 * The app runs in headless Chromium at a phone viewport with demo data injected
 * in localStorage (profile, a game in progress, a finished game with its report).
 * The tutor screenshot asks Gemini a real question: set GEMINI_API_KEY (or have it
 * in .env); without a key that screenshot is skipped.
 *
 * Usage:
 *   npm i --no-save playwright && npx playwright install chromium
 *   npx vite --port 5199 &            # dev server
 *   node scripts/store-graphics.cjs [http://localhost:5199/] [it,en,es]
 */
const fs = require('fs');
const path = require('path');
const { chromium } = require('playwright');
const { Chess } = require('chess.js');

const ROOT = path.join(__dirname, '..');
const URL = process.argv[2] || 'http://localhost:5199/';
const LANGS = (process.argv[3] || 'it,en,es').split(',');
const OUT = path.join(ROOT, 'store');
const RAW = path.join(OUT, 'raw');
const VIEWPORT = { width: 412, height: 780 };
const SCALE = 3;
const KEY = process.env.GEMINI_API_KEY
    || (fs.existsSync(path.join(ROOT, '.env')) && (fs.readFileSync(path.join(ROOT, '.env'), 'utf8').match(/^GEMINI_API_KEY=(.*)$/m) || [])[1]?.trim())
    || null;
const EXE = process.env.CHROMIUM_PATH || undefined;

/* ── Captions ─────────────────────────────────────────────────────────────── */

const TEXT = {
    it: {
        tagline: 'Scacchi contro Stockfish,\ncon un tutor AI',
        shots: [
            ['Gioca contro Stockfish 18', 'Dal principiante alla forza massima, anche offline'],
            ['Un tutor AI per ogni mossa', 'Risposte basate sui dati del motore'],
            ['Capisci i tuoi errori', 'Precisione, annotazioni e grafico della partita'],
            ['Aperture e finali', 'Oltre 3.800 linee di teoria e il tuo repertorio'],
            ['Segui i tuoi progressi', 'Rating, statistiche per apertura e traguardi'],
            ['Material You', 'I colori del tuo sfondo, tema chiaro e scuro'],
        ],
        question: 'Qual è il piano migliore per il Bianco in questa posizione? Rispondi in 2-3 frasi.',
    },
    en: {
        tagline: 'Chess against Stockfish,\nwith an AI tutor',
        shots: [
            ['Play against Stockfish 18', 'From beginner to full strength, even offline'],
            ['An AI tutor for every move', 'Answers grounded on engine data'],
            ['Understand your mistakes', 'Accuracy, annotations and the game graph'],
            ['Openings and endgames', '3,800+ theory lines and your own repertoire'],
            ['Track your progress', 'Rating, stats by opening and achievements'],
            ['Material You', 'Your wallpaper colours, light and dark theme'],
        ],
        question: "What is White's best plan in this position? Answer in 2-3 sentences.",
    },
    es: {
        tagline: 'Ajedrez contra Stockfish,\ncon un tutor IA',
        shots: [
            ['Juega contra Stockfish 18', 'De principiante a máxima potencia, sin conexión'],
            ['Tutor IA para cada jugada', 'Respuestas basadas en los datos del motor'],
            ['Entiende tus errores', 'Precisión, anotaciones y gráfico de la partida'],
            ['Aperturas y finales', 'Más de 3.800 líneas de teoría y tu repertorio'],
            ['Sigue tu progreso', 'Rating, estadísticas por apertura y logros'],
            ['Material You', 'Los colores de tu fondo, tema claro y oscuro'],
        ],
        question: '¿Cuál es el mejor plan para las blancas en esta posición? Responde en 2-3 frases.',
    },
};

/* ── Demo data ────────────────────────────────────────────────────────────── */

const DAY = 864e5;
const now = Date.now();

/** Légal's mate, played as White: a short game with a brilliancy and a blunder for the report. */
const reportGame = () => {
    const san = ['e4', 'e5', 'Nf3', 'd6', 'Bc4', 'Bg4', 'Nc3', 'g6', 'Nxe5', 'Bxd1', 'Bxf7+', 'Ke7', 'Nd5#'];
    const cp = [25, 30, 28, 35, 50, 45, 70, 65, 310, 330];
    const mate = { 10: 3, 11: 2, 12: 1 };
    const notes = { 7: ['?', 'Bg7'], 8: ['!!'], 9: ['??', 'Nxe5'] };
    const chess = new Chess();
    const moves = san.map((s, i) => {
        const fenBefore = chess.fen();
        const m = chess.move(s);
        const [annotation, bestMoveSan] = notes[i] || [];
        return {
            moveIndex: i, san: m.san, playedMoveUci: m.from + m.to, fenBefore, color: m.color,
            cpBefore: cp[i] ?? 0, ...(mate[i] ? { mateBefore: mate[i] } : {}),
            ...(annotation ? { annotation } : {}), ...(bestMoveSan ? { bestMoveSan } : { engineAgreed: true, bestMoveSan: m.san }),
        };
    });
    return { moves, fen: chess.fen(), pgn: chess.pgn() };
};

/** A Ruy Lopez in progress, White to move. */
const ongoingGame = () => {
    const chess = new Chess();
    for (const s of ['e4', 'e5', 'Nf3', 'Nc6', 'Bb5', 'a6', 'Ba4', 'Nf6', 'O-O', 'Be7', 'Re1', 'b5', 'Bb3', 'd6', 'c3', 'O-O']) chess.move(s);
    return { fen: chess.fen(), pgn: chess.pgn() };
};

const demoStorage = () => {
    const report = reportGame();
    const ongoing = ongoingGame();
    const openings = ['Italian Game', 'Ruy Lopez', 'Sicilian Defense', "Queen's Gambit Declined", 'French Defense', 'Caro-Kann Defense'];
    const results = 'WWLWDWLWWLWWDWLWWWLWWLWW'.split('');
    let rating = 1080;
    const ratingHistory = [{ rating, timestamp: now - 40 * DAY, result: 'draw' }];
    const gameHistory = [];
    results.forEach((r, i) => {
        const result = r === 'W' ? 'win' : r === 'L' ? 'loss' : 'draw';
        rating += result === 'win' ? 17 : result === 'loss' ? -11 : 2;
        const timestamp = now - (results.length - i) * 1.5 * DAY;
        const last = i === results.length - 1;
        ratingHistory.push({ rating, timestamp: last ? now - 3600e3 : timestamp, result, opponentDifficulty: 6 + (i % 4), ...(last ? { sessionId: 'game_report' } : {}) });
        gameHistory.push({
            timestamp, result, difficulty: 6 + (i % 4), accuracy: 68 + ((i * 7) % 25), blunders: result === 'loss' ? 2 : i % 2,
            totalMoves: 50 + ((i * 13) % 40), playerColor: i % 2 ? 'b' : 'w', opening: openings[i % openings.length],
            ...(result === 'loss' ? { lossPhase: ['middlegame', 'tactical', 'endgame'][i % 3] } : {}),
        });
    });
    const wins = results.filter(r => r === 'W').length;
    const losses = results.filter(r => r === 'L').length;
    const stats = {
        playerName: 'Alex', avatarId: 'knight', avatarColor: 'purple', hasCompletedOnboarding: true,
        gamesPlayed: results.length, wins, losses, draws: results.length - wins - losses,
        currentRating: rating, bestRating: rating + 6, currentStreak: 2, longestStreak: 4,
        averageAccuracy: 79, totalAccuracy: 79 * results.length, blunderlessStreak: 2, maxBlunderlessStreak: 5,
        phaseLosses: { opening: 1, middlegame: 3, endgame: 2, tactical: 1 },
        ratingHistory, gameHistory, defaultDifficulty: 8,
        repertoire: [
            { name: 'Ruy Lopez', owner: 'w', box: 2, due: now + 2 * DAY, addedAt: now - 20 * DAY, reviews: 4, lastReviewed: now - 2 * DAY, lastPerfect: true },
            { name: 'Sicilian Defense: Najdorf Variation', owner: 'b', box: 1, due: now - 3600e3, addedAt: now - 20 * DAY, reviews: 3, lastReviewed: now - 3 * DAY, lastPerfect: true },
            { name: 'Slav Defense', owner: 'b', box: 0, due: now - 3600e3, addedAt: now - 5 * DAY, reviews: 1, lastReviewed: now - DAY, lastPerfect: false },
        ],
    };
    const sessions = [
        { id: 'game_ongoing', fen: ongoing.fen, pgn: ongoing.pgn, difficulty: 8, playerColor: 'w', isComplete: false, createdAt: now - 1800e3, updatedAt: now - 600e3 },
        { id: 'game_report', fen: report.fen, pgn: report.pgn, difficulty: 7, playerColor: 'w', isComplete: true, result: 'win', createdAt: now - 7200e3, updatedAt: now - 3600e3, reportData: report.moves },
    ];
    return {
        caissa_player_stats: JSON.stringify(stats),
        caissa_game_sessions: JSON.stringify(sessions),
        review_prompt: JSON.stringify({ status: 'done', askAtWins: 0 }),
        chess_muted: 'true',
    };
};

/* ── Capture ──────────────────────────────────────────────────────────────── */

const sleep = (ms) => new Promise(r => setTimeout(r, ms));

async function capture(browser, lang) {
    const dir = path.join(RAW, lang);
    fs.mkdirSync(dir, { recursive: true });
    const shot = async (page, n) => page.screenshot({ path: path.join(dir, `${n}.png`) });
    const newPage = async (extra = {}) => {
        const ctx = await browser.newContext({ viewport: VIEWPORT, deviceScaleFactor: SCALE, locale: { it: 'it-IT', en: 'en-US', es: 'es-ES' }[lang], colorScheme: extra.theme === '"dark"' ? 'dark' : 'light' });
        await ctx.addInitScript(([data]) => {
            if (sessionStorage.getItem('__demo')) return;
            sessionStorage.setItem('__demo', '1');
            localStorage.clear();
            for (const [k, v] of Object.entries(data)) localStorage.setItem(k, v);
        }, [{ ...demoStorage(), ...(KEY ? { GEMINI_API_KEY: KEY } : {}), ...extra }]);
        const page = await ctx.newPage();
        await page.goto(URL);
        await page.waitForSelector('nav');
        await sleep(1200);
        return page;
    };
    const nav = (page, i) => page.locator('nav button').nth(i).click();
    const scrollChess = (page, y) => page.evaluate((y) => document.getElementById('chess-container').scrollTo(0, y), y);

    // 1. Game with live analysis
    let page = await newPage();
    await nav(page, 1);
    await page.locator('[data-resume]:visible').first().click();
    await sleep(6000); // engine evaluation and best-move arrow
    await scrollChess(page, 80);
    await sleep(500);
    await shot(page, 1);

    // 4. Theory tab (same game)
    await page.getByRole('tab').nth(1).click();
    await sleep(1500);
    await scrollChess(page, 470);
    await sleep(500);
    await shot(page, 4);

    // 2. Tutor answer (real Gemini call)
    if (KEY) {
        await page.getByRole('tab').nth(2).click();
        await page.locator('#ai-tutor-container input').fill(TEXT[lang].question);
        await page.keyboard.press('Enter');
        await page.waitForSelector('.m3-typing', { timeout: 5000 }).catch(() => {});
        await page.waitForFunction(() => !document.querySelector('.m3-typing'), null, { timeout: 90000 });
        await sleep(800);
        await scrollChess(page, 10000);
        await page.evaluate(() => { const c = document.querySelector('#ai-tutor-container .overflow-y-auto .overflow-y-auto'); if (c) c.scrollTop = c.scrollHeight; });
        await sleep(400);
        await shot(page, 2);
    } else {
        console.warn('No GEMINI_API_KEY: tutor screenshot skipped');
    }
    await page.context().close();

    // 3. Game report, 5. Profile
    page = await newPage();
    await nav(page, 2);
    await sleep(1000);
    await shot(page, 5);
    await page.locator('[data-report]:visible').first().click();
    await sleep(1500);
    await page.getByText(/Nxe5/).first().scrollIntoViewIfNeeded().catch(() => {});
    await page.evaluate(() => document.querySelector('[role="dialog"] .overflow-y-auto')?.scrollTo(0, 0));
    await sleep(500);
    await shot(page, 3);
    await page.context().close();

    // 6. Home, dark theme
    page = await newPage({ theme: '"dark"' });
    await sleep(800);
    await shot(page, 6);
    await page.context().close();
}

/* ── Compose ──────────────────────────────────────────────────────────────── */

const fontFace = () => {
    const file = path.join(ROOT, 'node_modules/@fontsource-variable/roboto-flex/files/roboto-flex-latin-wght-normal.woff2');
    return `@font-face { font-family: 'Roboto Flex'; font-weight: 100 1000; src: url(data:font/woff2;base64,${fs.readFileSync(file).toString('base64')}) format('woff2'); }`;
};
const dataUrl = (file) => `data:image/png;base64,${fs.readFileSync(file).toString('base64')}`;
const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/\n/g, '<br>');

const BASE_CSS = `
  * { margin: 0; box-sizing: border-box; }
  body { font-family: 'Roboto Flex', sans-serif; color: #ECE7D6; overflow: hidden;
         background: radial-gradient(120% 80% at 20% 0%, #6A45C8 0%, #4A2A9E 45%, #2A1763 100%); }
`;

const phoneHtml = (img, title, subtitle) => `<!doctype html><html><head><style>${fontFace()}${BASE_CSS}
  body { width: 1080px; height: 1920px; position: relative; }
  .cap { position: absolute; top: 96px; left: 0; right: 0; text-align: center; padding: 0 70px; }
  h1 { font-size: 74px; font-weight: 720; letter-spacing: -0.5px; line-height: 1.08; }
  p { margin-top: 22px; font-size: 38px; font-weight: 420; opacity: .82; }
  .phone { position: absolute; left: 50%; top: 370px; transform: translateX(-50%); width: 824px; padding: 12px;
           border-radius: 64px; background: #120A2B; box-shadow: 0 40px 90px rgba(10,4,30,.55), 0 0 0 2px rgba(236,231,214,.12); }
  .phone img { display: block; width: 800px; border-radius: 52px; }
</style></head><body>
  <div class="cap"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>
  <div class="phone"><img src="${dataUrl(img)}"></div>
</body></html>`;

const featureHtml = (img, tagline) => `<!doctype html><html><head><style>${fontFace()}${BASE_CSS}
  body { width: 1024px; height: 500px; position: relative; }
  .brand { position: absolute; left: 64px; top: 50%; transform: translateY(-50%); width: 520px; }
  .logo { width: 112px; height: 112px; border-radius: 28px; box-shadow: 0 12px 30px rgba(10,4,30,.45); }
  h1 { margin-top: 26px; font-size: 82px; font-weight: 760; letter-spacing: -1px; line-height: 1; }
  p { margin-top: 18px; font-size: 33px; font-weight: 430; line-height: 1.22; opacity: .86; }
  .phone { position: absolute; right: 40px; top: 46px; width: 340px; padding: 8px; border-radius: 40px; background: #120A2B;
           transform: rotate(-7deg); box-shadow: 0 30px 70px rgba(10,4,30,.6), 0 0 0 2px rgba(236,231,214,.12); }
  .phone img { display: block; width: 324px; border-radius: 32px; }
</style></head><body>
  <div class="brand"><img class="logo" src="${dataUrl(path.join(ROOT, 'assets/play-store-512.png'))}"><h1>Neurook</h1><p>${esc(tagline)}</p></div>
  <div class="phone"><img src="${dataUrl(img)}"></div>
</body></html>`;

async function compose(browser, lang) {
    const dir = path.join(OUT, lang);
    fs.mkdirSync(dir, { recursive: true });
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    let n = 0;
    for (let i = 1; i <= 6; i++) {
        const raw = path.join(RAW, lang, `${i}.png`);
        if (!fs.existsSync(raw)) continue;
        const [title, subtitle] = TEXT[lang].shots[i - 1];
        await page.setContent(phoneHtml(raw, title, subtitle));
        await page.screenshot({ path: path.join(dir, `phone-${++n}.png`) });
    }
    await page.setViewportSize({ width: 1024, height: 500 });
    await page.setContent(featureHtml(path.join(RAW, lang, '1.png'), TEXT[lang].tagline));
    await page.screenshot({ path: path.join(dir, 'feature-graphic.png') });
    await page.close();
    console.log(`${lang}: ${n} screenshots + feature graphic → store/${lang}/`);
}

(async () => {
    const browser = await chromium.launch({ executablePath: EXE });
    try {
        for (const lang of LANGS) {
            await capture(browser, lang);
            await compose(browser, lang);
        }
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exit(1); });
