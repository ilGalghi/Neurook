#!/usr/bin/env node
/**
 * Play Store graphics: localized phone screenshots (1080×1920) and the feature
 * graphic (1024×500) for it / en / es, written to store/<lang>/ (gitignored);
 * non-English files get a language suffix (phone-1-it.png, feature-graphic-es.png).
 *
 * The app runs in headless Chromium at a phone viewport with demo data injected
 * in localStorage (profile, a game in progress, a finished game with its report).
 * The tutor screenshot asks Gemini two real questions: set GEMINI_API_KEY (or have it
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
/** COMPOSE_ONLY=1 reuses the captures in store/raw/ and only redraws the frames. */
const COMPOSE_ONLY = process.env.COMPOSE_ONLY === '1';
const OUT = path.join(ROOT, 'store');
const RAW = path.join(OUT, 'raw');
// Pixel 10 Pro screen in dp (412 × 916) minus the status and gesture bars drawn by the mockup
const STATUS_DP = 40;
const GESTURE_DP = 20;
const VIEWPORT = { width: 412, height: 916 - STATUS_DP - GESTURE_DP };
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
        questions: ['Qual è il piano migliore per il Bianco in questa posizione? Rispondi in 2-3 frasi.', 'Perché h3 e non subito d4? Rispondi in 2 frasi.'],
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
        questions: ["What is White's best plan in this position? Answer in 2-3 sentences.", 'Why h3 and not d4 right away? Answer in 2 sentences.'],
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
        questions: ['¿Cuál es el mejor plan para las blancas en esta posición? Responde en 2-3 frases.', '¿Por qué h3 y no d4 directamente? Responde en 2 frases.'],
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
    /** Scrolls the game screen so the panel tabs sit at the top (no half-cut board). */
    const scrollToTabs = (page, fit) => page.evaluate((fit) => {
        const c = document.getElementById('chess-container');
        const tabs = c.querySelector('[role="tab"]').parentElement;
        const target = tabs.getBoundingClientRect().top - c.getBoundingClientRect().top + c.scrollTop - 12;
        // `fit` (the tutor panel) takes exactly the visible height below the tabs, so the chat
        // fills the screen and its input sits right above the navigation bar
        const el = fit && document.querySelector(fit);
        if (el) el.style.height = el.style.maxHeight = el.style.minHeight = (c.clientHeight - 24) + 'px';
        c.scrollTo(0, target);
    }, fit);

    // 1. Game with live analysis
    let page = await newPage();
    await nav(page, 1);
    await page.locator('[data-resume]:visible').first().click();
    await sleep(6000); // engine evaluation and best-move arrow
    await scrollChess(page, 0);
    await sleep(500);
    await shot(page, 1);

    // 4. Theory tab (same game)
    await page.getByRole('tab').nth(1).click();
    await sleep(1500);
    await scrollToTabs(page);
    await sleep(500);
    await shot(page, 4);

    // 2. Tutor answer (real Gemini call)
    if (KEY) {
        await page.getByRole('tab').nth(2).click();
        for (const q of TEXT[lang].questions) {
            await page.locator('#ai-tutor-container input').fill(q);
            await page.keyboard.press('Enter');
            await page.waitForSelector('.m3-typing', { timeout: 5000 }).catch(() => {});
            await page.waitForFunction(() => !document.querySelector('.m3-typing'), null, { timeout: 90000 });
            await sleep(800);
        }
        await scrollToTabs(page, '#ai-tutor-container');
        await sleep(300);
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

/*
 * Pixel 10 Pro, front view, drawn to scale from its specs: body 72.0 × 152.8 mm,
 * 6.3" 20:9 display (≈65.7 × 146 mm), centred punch-hole camera, power and
 * volume keys on the right edge. The screen shows the Android status bar, the
 * capture (412 × APP_H dp) and the gesture bar: 412 × 916 dp in total.
 */
const PX = { w: 72.0, h: 152.8, r: 10.2, frame: 0.75, bezel: 3.1, screenR: 7.0 };
const STATUS_ICONS = `
  <svg viewBox="0 0 24 24"><path d="M12 21 1 9.5a16 16 0 0 1 22 0Z"/></svg>
  <svg viewBox="0 0 24 24"><path d="M2 22 22 2v20Z"/></svg>
  <svg viewBox="0 0 13 24" class="batt"><rect x="4" y="0.5" width="5" height="2.5" rx="1"/><rect x="1" y="2.5" width="11" height="21" rx="2.4"/></svg>`;

/** Phone of body width `w` px showing `img`. */
const pixelPhone = (img, w) => {
    const mm = w / PX.w;
    const dp = (PX.w - 2 * PX.bezel) * mm / VIEWPORT.width;
    return `<div class="px" style="--mm:${mm}px; --dp:${dp}px; width:${w}px; height:${PX.h * mm}px">
      <i class="key power"></i><i class="key vol"></i>
      <div class="glass"></div>
      <div class="screen">
        <div class="status"><span class="time">10:08</span><span class="icons">${STATUS_ICONS}</span></div>
        <img src="${dataUrl(img)}">
        <div class="gesture"><b></b></div>
        <i class="cam"></i>
      </div>
    </div>`;
};

const PHONE_CSS = `
  .px { position: relative; border-radius: calc(${PX.r} * var(--mm));
        background: linear-gradient(135deg, #5a5a62 0%, #1d1d22 18%, #0c0c0f 50%, #26262c 82%, #6a6a72 100%);
        box-shadow: 0 calc(10 * var(--mm)) calc(16 * var(--mm)) rgba(12,4,34,.45), 0 calc(2 * var(--mm)) calc(4 * var(--mm)) rgba(12,4,34,.35); }
  .px .glass { position: absolute; inset: calc(${PX.frame} * var(--mm)); border-radius: calc(${PX.r - PX.frame} * var(--mm)); background: #030304;
               box-shadow: inset 0 0 0 calc(.15 * var(--mm)) rgba(255,255,255,.08); }
  .px .screen { position: absolute; inset: calc(${PX.bezel} * var(--mm)); border-radius: calc(${PX.screenR} * var(--mm)); overflow: hidden;
                display: flex; flex-direction: column; background: var(--top, #fff); }
  .px .screen > img { display: block; width: 100%; height: calc(${VIEWPORT.height} * var(--dp)); }
  .px .status { height: calc(${STATUS_DP} * var(--dp)); flex: none; background: var(--top); color: var(--fg); display: flex; align-items: center;
                justify-content: space-between; padding: 0 calc(24 * var(--dp)) 0 calc(26 * var(--dp)); font-weight: 500; font-size: calc(14.5 * var(--dp)); }
  .px .icons { display: flex; align-items: center; gap: calc(5 * var(--dp)); }
  .px .icons svg { height: calc(15 * var(--dp)); fill: var(--fg); }
  .px .icons svg.batt { height: calc(17 * var(--dp)); }
  .px .gesture { flex: 1; background: var(--bottom); display: flex; align-items: center; justify-content: center; }
  .px .gesture b { width: calc(108 * var(--dp)); height: calc(4 * var(--dp)); border-radius: 99px; background: var(--fg-bottom); opacity: .85; }
  .px .cam { position: absolute; left: 50%; top: calc(20 * var(--dp)); width: calc(19 * var(--dp)); height: calc(19 * var(--dp)); transform: translate(-50%, -50%);
             border-radius: 50%; background: radial-gradient(circle at 36% 34%, #2c3350 0 12%, #0b0c12 30%, #000 70%); box-shadow: 0 0 0 calc(1.2 * var(--dp)) #111; }
  .px .key { position: absolute; right: calc(-.55 * var(--mm)); width: calc(.9 * var(--mm)); border-radius: 0 calc(.5 * var(--mm)) calc(.5 * var(--mm)) 0;
             background: linear-gradient(90deg, #121215, #4a4a52 60%, #1a1a1e); }
  .px .key.power { top: calc(36 * var(--mm)); height: calc(11 * var(--mm)); }
  .px .key.vol { top: calc(53 * var(--mm)); height: calc(23 * var(--mm)); }
`;

/** Paints the status and gesture bars with the capture's own top and bottom colours. */
const SAMPLE_JS = `
  Promise.all([...document.querySelectorAll('.px')].map(async (ph) => {
    const img = ph.querySelector('.screen > img');
    await img.decode();
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight;
    const g = c.getContext('2d'); g.drawImage(img, 0, 0);
    const at = (y) => [...g.getImageData(4, y, 1, 1).data.slice(0, 3)];
    const fg = ([r, gg, b]) => 0.2126 * r + 0.7152 * gg + 0.0722 * b > 140 ? '#1b1b1f' : '#f2f0f4';
    const top = at(2), bottom = at(c.height - 3);
    ph.style.setProperty('--top', 'rgb(' + top + ')');
    ph.style.setProperty('--bottom', 'rgb(' + bottom + ')');
    ph.style.setProperty('--fg', fg(top));
    ph.style.setProperty('--fg-bottom', fg(bottom));
  })).then(() => document.fonts.ready).then(() => {
    // Shrink the headline until it fits on one line
    const h = document.querySelector('.cap h1');
    if (h) { let size = parseFloat(getComputedStyle(h).fontSize); while (h.scrollWidth > h.clientWidth && size > 50) h.style.fontSize = (size -= 2) + 'px'; }
    document.body.dataset.ready = '1';
  });
`;

const BASE_CSS = `
  * { margin: 0; box-sizing: border-box; }
  body { font-family: 'Roboto Flex', sans-serif; color: #F3EEFF; overflow: hidden; position: relative;
         background: linear-gradient(165deg, #6B48D6 0%, #4A2A9E 48%, #26135E 100%); }
  .glow { position: absolute; border-radius: 50%; filter: blur(90px); pointer-events: none; }
  ${PHONE_CSS}
`;

const phoneHtml = (img, title, subtitle) => `<!doctype html><html><head><style>${fontFace()}${BASE_CSS}
  body { width: 1080px; height: 1920px; }
  .g1 { width: 760px; height: 760px; left: -260px; top: -200px; background: rgba(160,130,255,.45); }
  .g2 { width: 700px; height: 700px; right: -280px; bottom: 120px; background: rgba(255,170,220,.18); }
  .layout { position: absolute; inset: 0; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 64px; }
  .cap { align-self: stretch; text-align: center; padding: 0 64px; }
  h1 { font-size: 78px; font-weight: 760; letter-spacing: -1px; line-height: 1.06; white-space: nowrap; }
  p { margin-top: 20px; font-size: 37px; font-weight: 430; color: rgba(243,238,255,.8); line-height: 1.25; }
</style></head><body>
  <div class="glow g1"></div><div class="glow g2"></div>
  <div class="layout">
    <div class="cap"><h1>${esc(title)}</h1><p>${esc(subtitle)}</p></div>
    ${pixelPhone(img, 680)}
  </div>
  <script>${SAMPLE_JS}</script>
</body></html>`;

const featureHtml = (front, back, tagline) => `<!doctype html><html><head><style>${fontFace()}${BASE_CSS}
  body { width: 1024px; height: 500px; }
  .g1 { width: 520px; height: 520px; left: -160px; top: -220px; background: rgba(160,130,255,.5); }
  .g2 { width: 460px; height: 460px; right: -80px; bottom: -260px; background: rgba(255,170,220,.22); }
  .brand { position: absolute; left: 64px; top: 50%; transform: translateY(-50%); width: 500px; }
  .logo { width: 104px; height: 104px; border-radius: 26px; box-shadow: 0 12px 30px rgba(10,4,30,.45); }
  h1 { margin-top: 24px; font-size: 80px; font-weight: 780; letter-spacing: -1.5px; line-height: 1; }
  p { margin-top: 16px; font-size: 32px; font-weight: 430; line-height: 1.22; color: rgba(243,238,255,.86); }
  .back { position: absolute; left: 790px; top: 64px; transform: rotate(8deg); }
  .front { position: absolute; left: 600px; top: 40px; transform: rotate(-5deg); }
</style></head><body>
  <div class="glow g1"></div><div class="glow g2"></div>
  <div class="brand"><img class="logo" src="${dataUrl(path.join(ROOT, 'assets/play-store-512.png'))}"><h1>Neurook</h1><p>${esc(tagline)}</p></div>
  <div class="back">${pixelPhone(back, 230)}</div>
  <div class="front">${pixelPhone(front, 250)}</div>
  <script>${SAMPLE_JS}</script>
</body></html>`;

const render = async (page, html, file) => {
    await page.setContent(html);
    await page.waitForSelector('body[data-ready]');
    await page.screenshot({ path: file });
};

async function compose(browser, lang) {
    const dir = path.join(OUT, lang);
    fs.mkdirSync(dir, { recursive: true });
    // Non-English files get a language suffix (phone-1-it.png), so uploads are not mixed up
    const suffix = lang === 'en' ? '' : `-${lang}`;
    const page = await browser.newPage({ viewport: { width: 1080, height: 1920 }, deviceScaleFactor: 1 });
    let n = 0;
    for (let i = 1; i <= 6; i++) {
        const raw = path.join(RAW, lang, `${i}.png`);
        if (!fs.existsSync(raw)) continue;
        const [title, subtitle] = TEXT[lang].shots[i - 1];
        await render(page, phoneHtml(raw, title, subtitle), path.join(dir, `phone-${++n}${suffix}.png`));
    }
    await page.setViewportSize({ width: 1024, height: 500 });
    await render(page, featureHtml(path.join(RAW, lang, '1.png'), path.join(RAW, lang, '6.png'), TEXT[lang].tagline), path.join(dir, `feature-graphic${suffix}.png`));
    await page.close();
    console.log(`${lang}: ${n} screenshots + feature graphic → store/${lang}/`);
}

(async () => {
    const browser = await chromium.launch({ executablePath: EXE });
    try {
        for (const lang of LANGS) {
            if (!COMPOSE_ONLY) await capture(browser, lang);
            await compose(browser, lang);
        }
    } finally {
        await browser.close();
    }
})().catch(e => { console.error(e); process.exit(1); });
