import type { GoogleGenAI } from '@google/genai';
import { Chess, type Square } from 'chess.js';
import { quickEvaluate } from '@/lib/engine/analysisEngine';
import { isAiAllowed } from '@/lib/age';

/* ──────────────────────────────── Models ──────────────────────────────── */

/**
 * Stable aliases maintained by Google: they always point to the current model.
 * Chat uses Flash-Lite (fast, generous free quota); analysis uses Flash.
 */
export const DEFAULT_CHAT_MODEL = 'gemini-flash-lite-latest';
export const DEFAULT_ANALYSIS_MODEL = 'gemini-flash-latest';
/** Tried in order when a model is overloaded, out of quota or unavailable. */
const FALLBACK_CHAIN = ['gemini-flash-latest', 'gemini-2.5-flash', 'gemini-flash-lite-latest', 'gemini-2.5-flash-lite'];

/** Only text-generation models are useful here (no image, audio, TTS, live, agents…). */
const NON_TEXT_MODEL = /image|banana|tts|audio|live|embedding|transcribe|robotics|computer-use|native|omni|lyria|genie|veo|imagen|antigravity|deep-research|customtools|decision|aqa|learnlm/i;
export const isTextModel = (id: string) => /^(gemini|gemma)/.test(id) && !NON_TEXT_MODEL.test(id);

export interface GeminiModelOption {
    value: string;
    label: string;
}

/** Used until the live list is fetched with the user's key. */
export const FALLBACK_MODELS: GeminiModelOption[] = [
    { value: 'gemini-flash-lite-latest', label: 'Gemini Flash-Lite (latest)' },
    { value: 'gemini-flash-latest', label: 'Gemini Flash (latest)' },
    { value: 'gemini-pro-latest', label: 'Gemini Pro (latest)' },
    { value: 'gemini-2.5-flash', label: 'Gemini 2.5 Flash' },
    { value: 'gemini-2.5-flash-lite', label: 'Gemini 2.5 Flash-Lite' },
];

const MODELS_CACHE_KEY = 'GEMINI_MODELS_CACHE';

export const getCachedModels = (): GeminiModelOption[] => {
    try {
        const cached = JSON.parse(localStorage.getItem(MODELS_CACHE_KEY) || 'null');
        if (Array.isArray(cached) && cached.length) return mergeModels(cached.filter((m: GeminiModelOption) => isTextModel(m.value)));
    } catch { /* ignore */ }
    return FALLBACK_MODELS;
};

const mergeModels = (models: GeminiModelOption[]) => {
    const seen = new Set<string>();
    return [...FALLBACK_MODELS, ...models].filter(m => (seen.has(m.value) ? false : (seen.add(m.value), true)));
};

/* ──────────────────────────────── Errors ──────────────────────────────── */

export type AiErrorCode = 'age' | 'no_key' | 'invalid_key' | 'quota' | 'overloaded' | 'model' | 'network' | 'blocked' | 'unknown';

/** Language instruction for the model, with local chess terminology when asked. */
const answerLanguage = (language: string, withTerms = false): string => {
    const code = language.split('-')[0];
    if (code === 'it') return withTerms ? 'ITALIAN, using Italian chess terminology (e.g. Re, Donna, Torre, Alfiere, Cavallo, pedone; arrocco)' : 'ITALIAN';
    if (code === 'es') return withTerms ? 'SPANISH, using Spanish chess terminology (e.g. Rey, Dama, Torre, Alfil, Caballo, peón; enroque)' : 'SPANISH';
    return 'ENGLISH';
};

export class AiError extends Error {
    code: AiErrorCode;
    constructor(code: AiErrorCode, message?: string) {
        super(message || code);
        this.code = code;
    }
}

const toAiError = (e: unknown): AiError => {
    if (e instanceof AiError) return e;
    const msg = String((e as { message?: string })?.message ?? e);
    const status = Number((e as { status?: number })?.status ?? msg.match(/\b(4\d\d|5\d\d)\b/)?.[1] ?? 0);
    if (/api key not valid|API_KEY_INVALID|permission denied|unauthenticated/i.test(msg) || status === 401 || status === 403) return new AiError('invalid_key', msg);
    if (status === 429 || /quota|rate limit|RESOURCE_EXHAUSTED/i.test(msg)) return new AiError('quota', msg);
    if (status === 503 || status === 500 || /overloaded|UNAVAILABLE/i.test(msg)) return new AiError('overloaded', msg);
    if (status === 404 || /not found|is not supported/i.test(msg)) return new AiError('model', msg);
    if (/failed to fetch|networkerror|network|load failed|ERR_INTERNET/i.test(msg)) return new AiError('network', msg);
    if (/SAFETY|blocked/i.test(msg)) return new AiError('blocked', msg);
    return new AiError('unknown', msg);
};

/** Errors worth retrying with another model. */
const isRetryable = (e: AiError) => e.code === 'overloaded' || e.code === 'model' || e.code === 'quota';

/* ───────────────────────── Position grounding helpers ───────────────────────── */

const PIECE_NAMES: Record<string, string> = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };

/**
 * Convert a FEN string into a human-readable board description, so the model
 * doesn't have to parse FEN (a frequent source of hallucinations).
 * @param moveTargetSquare if provided, lists the pieces that can reach that square.
 */
export function describeFen(fen: string, moveTargetSquare?: string): string {
    try {
        const chess = new Chess(fen);
        const board = chess.board();
        const pieces: Record<string, string[]> = { w: [], b: [] };
        const values: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
        let wMat = 0, bMat = 0;

        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const sq = board[rank][file];
                if (!sq) continue;
                const squareName = String.fromCharCode(97 + file) + (8 - rank);
                pieces[sq.color].push(`${PIECE_NAMES[sq.type]} ${squareName}`);
                if (sq.type !== 'k') {
                    if (sq.color === 'w') wMat += values[sq.type] || 0;
                    else bMat += values[sq.type] || 0;
                }
            }
        }

        const lines: string[] = [];
        lines.push(`Side to move: ${chess.turn() === 'w' ? 'White' : 'Black'}`);
        lines.push(`White pieces: ${pieces.w.join(', ')}`);
        lines.push(`Black pieces: ${pieces.b.join(', ')}`);
        if (chess.isCheckmate()) lines.push(`CHECKMATE: ${chess.turn() === 'w' ? 'White' : 'Black'} is checkmated.`);
        else if (chess.isCheck()) lines.push(`CHECK: the ${chess.turn() === 'w' ? 'White' : 'Black'} king is in check.`);
        if (chess.isStalemate()) lines.push('STALEMATE.');
        const diff = wMat - bMat;
        lines.push(diff === 0 ? 'Material: equal' : `Material: ${diff > 0 ? 'White' : 'Black'} is ahead by ${Math.abs(diff)} point${Math.abs(diff) > 1 ? 's' : ''}`);

        if (moveTargetSquare) {
            const attackers: string[] = [];
            for (let rank = 0; rank < 8; rank++) {
                for (let file = 0; file < 8; file++) {
                    const sq = board[rank][file];
                    if (!sq) continue;
                    const from = String.fromCharCode(97 + file) + (8 - rank);
                    if (from === moveTargetSquare) continue;
                    try {
                        // Put the piece's side on move to test its legal moves
                        const parts = fen.split(' ');
                        parts[1] = sq.color;
                        parts[3] = '-';
                        const test = new Chess(parts.join(' '));
                        if (test.moves({ verbose: true, square: from as never }).some(m => m.to === moveTargetSquare)) {
                            attackers.push(`${sq.color === 'w' ? 'White' : 'Black'} ${PIECE_NAMES[sq.type]} on ${from}`);
                        }
                    } catch { /* position invalid with flipped turn */ }
                }
            }
            if (attackers.length) lines.push(`Pieces that can reach ${moveTargetSquare}: ${attackers.join(', ')}`);
        }
        return lines.join('\n');
    } catch {
        return `FEN: ${fen}`;
    }
}

/** "Nxd4+" → "Black Knight from c6 to d4, capturing White Queen, giving check". */
export function describeMove(fen: string, san: string): string {
    try {
        const move = new Chess(fen).move(san);
        if (!move) return san;
        const color = move.color === 'w' ? 'White' : 'Black';
        if (move.flags.includes('k') || move.flags.includes('q')) {
            return `${color} castles ${move.flags.includes('k') ? 'kingside' : 'queenside'}`;
        }
        let desc = `${color} ${PIECE_NAMES[move.piece]} from ${move.from} to ${move.to}`;
        if (move.captured) desc += `, capturing ${move.color === 'w' ? 'Black' : 'White'} ${PIECE_NAMES[move.captured]}`;
        if (move.promotion) desc += `, promoting to ${PIECE_NAMES[move.promotion]}`;
        if (move.san.includes('#')) desc += ', CHECKMATE';
        else if (move.san.includes('+')) desc += ', giving check';
        return desc + moveConsequences(fen, move.san);
    } catch {
        return san;
    }
}

/**
 * Concrete consequences of a move, computed (not guessed): who gives check
 * (incl. discovered checks) and which enemy pieces the moved piece attacks.
 */
function moveConsequences(fen: string, san: string): string {
    try {
        const chess = new Chess(fen);
        const move = chess.move(san);
        const mover = move.color;
        const enemy = mover === 'w' ? 'b' : 'w';
        const notes: string[] = [];
        if (chess.inCheck()) {
            const kingSq = chess.board().flat().find(p => p && p.type === 'k' && p.color === enemy)?.square;
            if (kingSq) {
                const checkers = chess.attackers(kingSq as Square, mover).map(sq => `${PIECE_NAMES[chess.get(sq as Square)!.type]} ${sq}`);
                const discovered = checkers.some(c => !c.endsWith(move.to));
                notes.push(`check by ${checkers.join(' and ')}${discovered ? ' (discovered check)' : ''}`);
            }
        }
        // Enemy pieces the moved piece now attacks
        const attacked: string[] = [];
        for (const p of chess.board().flat()) {
            if (!p || p.color !== enemy || p.type === 'k') continue;
            if (chess.attackers(p.square as Square, mover).includes(move.to)) attacked.push(`${PIECE_NAMES[p.type]} ${p.square}`);
        }
        if (attacked.length) notes.push(`the moved piece now attacks ${attacked.join(', ')}`);
        return notes.length ? ` [${notes.join('; ')}]` : ' [the moved piece attacks no enemy piece]';
    } catch {
        return '';
    }
}

/** UCI line ("e2e4 e7e5 g1f3") → SAN list from a FEN, stopping at the first illegal move. */
export function uciLineToSan(fen: string, uci: string | undefined, maxPlies = 8): string[] {
    if (!uci) return [];
    const out: string[] = [];
    try {
        const chess = new Chess(fen);
        for (const m of uci.trim().split(/\s+/).slice(0, maxPlies)) {
            const move = chess.move({ from: m.slice(0, 2), to: m.slice(2, 4), promotion: m[4] });
            if (!move) break;
            out.push(move.san);
        }
    } catch { /* stop at first illegal move */ }
    return out;
}

/** Numbered SAN line starting from a FEN: "12. Nf3 Nc6 13. Bb5" / "12... Nc6 13. Bb5". */
export function formatLine(fen: string, sans: string[]): string {
    const parts = fen.split(' ');
    let moveNo = Number(parts[5]) || 1;
    let white = parts[1] === 'w';
    const out: string[] = [];
    sans.forEach((san, i) => {
        if (white) out.push(`${moveNo}. ${san}`);
        else out.push(i === 0 ? `${moveNo}... ${san}` : san);
        if (!white) moveNo++;
        white = !white;
    });
    return out.join(' ');
}

export interface EngineSnapshot {
    cp?: number;
    mate?: number;
    depth?: number;
    bestMove?: string;
    pvh?: string;
}

/** Engine facts about a position, expressed from the player's perspective. */
export function describeEngine(fen: string, ev: EngineSnapshot | null | undefined, playerColor: 'w' | 'b'): string {
    if (!ev || (ev.cp === undefined && ev.mate === undefined && !ev.bestMove)) return 'Engine: no evaluation available.';
    const stm = fen.split(' ')[1] as 'w' | 'b';
    const sign = stm === playerColor ? 1 : -1; // engine scores are from the side to move
    const lines: string[] = [];
    if (ev.mate !== undefined && ev.mate !== 0) {
        const m = ev.mate * sign;
        lines.push(`Engine evaluation (player's perspective): ${m > 0 ? `the player can force mate in ${Math.abs(m)}` : `the opponent can force mate in ${Math.abs(m)}`}`);
    } else if (ev.cp !== undefined) {
        const pawns = (ev.cp * sign) / 100;
        lines.push(`Engine evaluation (player's perspective): ${pawns >= 0 ? '+' : ''}${pawns.toFixed(2)} pawns — ${evalInWords(pawns)}`);
    }
    if (ev.depth) lines.push(`Search depth: ${ev.depth}`);
    const pv = uciLineToSan(fen, ev.pvh || ev.bestMove);
    if (pv.length) {
        lines.push(`Engine best move (for ${stm === 'w' ? 'White' : 'Black'}, the side to move): ${pv[0]} — ${describeMove(fen, pv[0])}`);
        if (pv.length > 1) lines.push(`Engine main line: ${formatLine(fen, pv)}`);
    }
    return lines.join('\n');
}

/** Plain-words reading of an evaluation from the player's perspective. */
const evalInWords = (pawns: number) => Math.abs(pawns) < 0.3 ? 'roughly equal'
    : pawns > 0 ? `the PLAYER is better by about ${pawns.toFixed(1)} pawns`
    : `the OPPONENT is better by about ${Math.abs(pawns).toFixed(1)} pawns (the player is worse)`;

const IT_PIECES: Record<string, string> = { C: 'N', A: 'B', D: 'Q', T: 'R', R: 'K' };

/** Legal moves written in the user's text (English or Italian piece letters). */
export function findMentionedMoves(fen: string, text: string, max = 2): string[] {
    const found: string[] = [];
    const tokens = text.match(/\b(O-O(?:-O)?|0-0(?:-0)?|[KQRBNCADT]?[a-h]?[1-8]?x?[a-h][1-8](?:=?[QRBNDTAC])?)[+#]?/g) || [];
    for (const raw of tokens) {
        const candidates = [raw.replace(/0/g, 'O')];
        if (/^[CADTR]/.test(raw)) candidates.push(IT_PIECES[raw[0]] + raw.slice(1));
        for (const c of candidates) {
            try {
                const m = new Chess(fen).move(c);
                if (m && !found.includes(m.san)) { found.push(m.san); break; }
            } catch { /* not a legal move here */ }
        }
        if (found.length >= max) break;
    }
    return found;
}

const legalMovesLine = (fen: string) => {
    try {
        const moves = new Chess(fen).moves();
        return moves.length ? `Legal moves for the side to move: ${moves.join(', ')}` : 'No legal moves.';
    } catch {
        return '';
    }
};

/* ──────────────────────────────── Service ──────────────────────────────── */

export interface ChatTurn {
    role: 'user' | 'ai';
    content: string;
}

/** The Gemini SDK is loaded on demand, keeping it out of the startup bundle. */
const createClient = async (apiKey: string): Promise<GoogleGenAI> => {
    const { GoogleGenAI } = await import('@google/genai');
    // v1beta: model aliases (gemini-*-latest) and recent models are not exposed on v1.
    return new GoogleGenAI({ apiKey, apiVersion: 'v1beta' });
};

export class GeminiService {
    private apiKey: string | null = null;
    private client: Promise<GoogleGenAI> | null = null;
    private chatModel = DEFAULT_CHAT_MODEL;
    private analysisModel = DEFAULT_ANALYSIS_MODEL;
    /** Model that produced the latest answer (after fallbacks), quoted in AI content reports. */
    lastModel: string | null = null;

    init(apiKey: string, chatModel?: string, analysisModel?: string) {
        if (!apiKey) {
            console.warn("GeminiService: apiKey is empty");
            return;
        }
        if (apiKey !== this.apiKey) {
            this.apiKey = apiKey;
            this.client = null;
        }
        this.chatModel = chatModel || localStorage.getItem('GEMINI_DEFAULT_MODEL') || DEFAULT_CHAT_MODEL;
        this.analysisModel = analysisModel || localStorage.getItem('GEMINI_ANALYSIS_MODEL') || DEFAULT_ANALYSIS_MODEL;
    }

    isReady() {
        return !!this.apiKey && isAiAllowed();
    }

    private getClient(): Promise<GoogleGenAI> {
        // Gemini API terms: 18+ only (see lib/age). Checked on every call, whatever the UI shows.
        if (!isAiAllowed()) throw new AiError('age');
        if (!this.apiKey) throw new AiError('no_key');
        if (!this.client) {
            this.client = createClient(this.apiKey).catch(e => {
                this.client = null;
                throw toAiError(e);
            });
        }
        return this.client;
    }

    /** Lists the models available to this key that can generate text. Cached locally. */
    async listModels(apiKey?: string): Promise<GeminiModelOption[]> {
        try {
            if (!isAiAllowed()) throw new AiError('age');
            const ai = apiKey ? await createClient(apiKey) : await this.getClient();
            const pager = await ai.models.list({ config: { pageSize: 100 } });
            const found: GeminiModelOption[] = [];
            for await (const m of pager) {
                const id = (m.name || '').replace(/^models\//, '');
                const actions = m.supportedActions || [];
                if (!actions.includes('generateContent') || !isTextModel(id)) continue;
                found.push({ value: id, label: m.displayName || id });
            }
            // Gemini first (newest first), Gemma last
            found.sort((a, b) => (a.value.startsWith('gemma') ? 1 : 0) - (b.value.startsWith('gemma') ? 1 : 0)
                || b.value.localeCompare(a.value, undefined, { numeric: true }));
            localStorage.setItem(MODELS_CACHE_KEY, JSON.stringify(found));
            return mergeModels(found);
        } catch (e) {
            throw toAiError(e);
        }
    }

    /**
     * Generates text, trying the requested model first and falling back to the
     * other configured model and finally to Flash-Lite on overload / quota / missing model.
     */
    private async generate(prompt: string, opts: { kind: 'chat' | 'analysis'; system: string; temperature?: number }): Promise<string> {
        const ai = await this.getClient();
        const primary = opts.kind === 'analysis' ? this.analysisModel : this.chatModel;
        const candidates = [...new Set([primary, ...(opts.kind === 'analysis' ? FALLBACK_CHAIN : [this.chatModel, ...FALLBACK_CHAIN.slice(1)])])];
        let lastError: AiError | null = null;
        for (const model of candidates) {
            try {
                const res = await ai.models.generateContent({
                    model,
                    contents: prompt,
                    config: { systemInstruction: opts.system, temperature: opts.temperature ?? 0.4 },
                });
                const text = res.text?.trim();
                if (!text) throw new AiError('blocked', 'Empty response');
                window.ipcRenderer?.send('log', `Gemini ${model}: ${text.length} chars`);
                this.lastModel = model;
                return text;
            } catch (e) {
                lastError = toAiError(e);
                console.warn(`Gemini ${model} failed:`, lastError.code, lastError.message);
                if (!isRetryable(lastError)) break;
            }
        }
        throw lastError ?? new AiError('unknown');
    }

    private systemPrompt(language: string, playerColor: 'w' | 'b'): string {
        return [
            `You are an expert chess coach inside the app "Neurook". The user plays ${playerColor === 'w' ? 'White' : 'Black'} against the Stockfish engine.`,
            'Be clear, concise, constructive and honest. Explain ideas (piece activity, king safety, pawn structure, tactics), not just moves.',
            'GROUNDING RULES (very important):',
            '- The board description and the Stockfish data you receive are the ground truth. Never contradict them.',
            '- Never invent piece locations. Only mention moves that are legal in the given position.',
            '- For concrete variations, prefer the engine line provided. If you are not sure about a tactic, say so instead of guessing.',
            '- Write moves in standard algebraic notation (SAN) and put them in **bold**, e.g. **Nf3**.',
            '- Evaluations are in pawns from the player\'s perspective (+ = good for the player).',
            '- Never recommend other chess websites or apps.',
            `- Answer STRICTLY in ${answerLanguage(language, true)}.`,
        ].join('\n');
    }

    /** Explains the engine's best move in the current position. */
    async analyzeBestMove(opts: { fen: string; evaluation: EngineSnapshot | null; playerColor: 'w' | 'b'; pgn: string; openingName?: string }, language = 'en') {
        const best = uciLineToSan(opts.fen, opts.evaluation?.bestMove, 1)[0];
        if (!best) throw new AiError('unknown', 'No best move');
        const prompt = `
Task: explain why the engine's best move is strong.

Game so far (PGN): ${opts.pgn || '(start)'}
${opts.openingName ? `Opening: ${opts.openingName}\n` : ''}
Current position:
${describeFen(opts.fen, opts.evaluation?.bestMove?.slice(2, 4))}
FEN: ${opts.fen}

${describeEngine(opts.fen, opts.evaluation, opts.playerColor)}

Instructions:
1. Explain what **${best}** does (${describeMove(opts.fen, best)}): threats, plans or tactics it creates, using the engine main line when useful.
2. Mention the main idea behind it in plain words.
3. 2–4 sentences.`;
        return this.generate(prompt, { kind: 'chat', system: this.systemPrompt(language, opts.playerColor) });
    }

    /**
     * Analyzes a single move with the position before/after it, the engine
     * evaluation change and the engine's preferred alternative.
     * Used for "analyze my last move" and the game report.
     */
    async analyzeMove(opts: {
        fenBefore: string;
        fenAfter: string;
        movePlayed: string;
        annotation?: string;
        bestMoveSan?: string;
        /** Evaluation (pawns, player's perspective) before and after the move, when known. */
        evalBefore?: number;
        evalAfter?: number;
        /** True only when the engine confirmed the move as its first choice. */
        engineAgreed?: boolean;
        /** Change of the mover's win probability caused by the move (percentage points, negative = worse). */
        winChangePct?: number;
        /** Evaluation lost by the move, in pawns (when before/after are not available). */
        lostPawns?: number;
        engineLineAfter?: string;
        pgn: string;
        playerColor: 'w' | 'b';
        opponentResponse?: string;
    }, language = 'en'): Promise<string> {
        const mover = new Chess(opts.fenBefore).turn();
        const byPlayer = mover === opts.playerColor;
        const target = this.extractMoveTarget(opts.fenBefore, opts.movePlayed);
        const delta = opts.evalBefore !== undefined && opts.evalAfter !== undefined ? opts.evalAfter - opts.evalBefore : undefined;
        const severe = opts.annotation === '??' || opts.annotation === '?';
        const verdictName: Record<string, string> = { '??': 'BLUNDER', '?': 'MISTAKE', '?!': 'INACCURACY', '!?': 'interesting move', '!': 'good move', '!!': 'excellent move' };
        const verdict = opts.winChangePct !== undefined
            ? `Verdict computed by the app from the change in winning chances (${opts.winChangePct >= 0 ? '+' : ''}${opts.winChangePct.toFixed(0)}%): ${opts.annotation ? verdictName[opts.annotation] : 'NOT a significant error'}${!opts.annotation && opts.evalBefore !== undefined && Math.abs(opts.evalBefore) >= 4 ? ' (the game was already decided, so losing more pawns barely changes the result)' : ''}. Do not contradict this verdict.`
            : '';

        const prompt = `
Task: analyze one move ${byPlayer ? 'played by the user' : 'played by the opponent (Stockfish)'}.

Game (PGN) up to and including this move: ${opts.pgn}

Position BEFORE the move:
${describeFen(opts.fenBefore, target)}
FEN: ${opts.fenBefore}

Move played: **${opts.movePlayed}** — ${describeMove(opts.fenBefore, opts.movePlayed)}${opts.annotation ? ` (annotation: ${opts.annotation})` : ''}

Position AFTER the move:
${describeFen(opts.fenAfter)}
FEN: ${opts.fenAfter}
${opts.evalBefore !== undefined ? `\nEngine evaluation before: ${opts.evalBefore >= 0 ? '+' : ''}${opts.evalBefore.toFixed(2)} (player's perspective) — ${evalInWords(opts.evalBefore)}` : ''}${opts.evalAfter !== undefined ? `\nEngine evaluation after: ${opts.evalAfter >= 0 ? '+' : ''}${opts.evalAfter.toFixed(2)} — ${evalInWords(opts.evalAfter)}` : ''}${delta !== undefined ? `\nChange: ${delta >= 0 ? '+' : ''}${delta.toFixed(2)} pawns for the player` : ''}${delta === undefined && opts.lostPawns ? `\nEvaluation lost by this move: about ${opts.lostPawns.toFixed(1)} pawns` : ''}
${opts.bestMoveSan && opts.bestMoveSan !== opts.movePlayed ? `Engine's preferred move instead: **${opts.bestMoveSan}** — ${describeMove(opts.fenBefore, opts.bestMoveSan)}` : opts.engineAgreed ? 'The move played is the engine\'s first choice.' : ''}
${opts.engineLineAfter ? `Engine main line after the move: ${opts.engineLineAfter}` : ''}
${verdict}
${opts.opponentResponse ? `Next move in the game: **${opts.opponentResponse}** — ${describeMove(opts.fenAfter, opts.opponentResponse)}` : ''}

Instructions:
1. Say what **${opts.movePlayed}** does, referring to the exact pieces and squares above.
2. ${severe ? 'Explain concretely why it is a mistake: what it allows (use the next move / engine line) and what it loses.' : verdict ? 'Explain the verdict above in plain words.' : 'Judge it using the evaluation change: good, inaccurate, or a mistake, and why.'}
${opts.bestMoveSan && opts.bestMoveSan !== opts.movePlayed ? `3. Explain briefly why **${opts.bestMoveSan}** was better.` : ''}
Keep it to 3–5 sentences.`;
        return this.generate(prompt, { kind: 'analysis', system: this.systemPrompt(language, opts.playerColor) });
    }

    /** Kept for the game report: same as analyzeMove, flagged as a mistake. */
    async explainBlunder(opts: {
        fenBefore: string;
        fenAfter: string;
        movePlayed: string;
        bestMoveSan?: string;
        lostCp: number;
        pgn: string;
        playerColor: 'w' | 'b';
        opponentResponse?: string;
    }, language = 'en'): Promise<string> {
        return this.analyzeMove({
            ...opts,
            annotation: opts.lostCp >= 250 ? '??' : '?',
            lostPawns: Math.abs(opts.lostCp) / 100,
        }, language);
    }

    private extractMoveTarget(fen: string, san: string): string | undefined {
        try {
            return new Chess(fen).move(san)?.to;
        } catch {
            return undefined;
        }
    }

    /** Free chat with the tutor, grounded on the live position and the recent conversation. */
    async chat(message: string, context: {
        fen: string;
        pgn: string;
        evalData: EngineSnapshot | null;
        playerColor: 'w' | 'b';
        language: string;
        history?: ChatTurn[];
        openingName?: string;
        gameStatus?: { isOver: boolean; winner: string | null; reason: string | null };
    }) {
        const conversation = (context.history || [])
            .filter(m => m.content && !m.content.startsWith('__'))
            .slice(-8)
            .map(m => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.content}`)
            .join('\n');

        // Moves the user asks about: verify them with a real engine search instead of letting the model guess.
        const mentioned = findMentionedMoves(context.fen, message);
        const checks: string[] = [];
        for (const san of mentioned) {
            try {
                const after = new Chess(context.fen);
                after.move(san);
                const ev = await quickEvaluate(after.fen(), 14, 1500);
                // engine score is from the side to move after the move = the other side
                const stm = after.turn();
                const sign = stm === context.playerColor ? 1 : -1;
                const verdict = ev.mate !== undefined
                    ? (ev.mate * sign > 0 ? `the player can force mate in ${Math.abs(ev.mate)}` : `the opponent can force mate in ${Math.abs(ev.mate)}`)
                    : evalInWords(((ev.cp ?? 0) * sign) / 100);
                const pv = uciLineToSan(after.fen(), ev.pv, 6);
                checks.push(`- ${san}: ${describeMove(context.fen, san)}. Engine after ${san}: ${verdict}${pv.length ? `; best continuation ${formatLine(after.fen(), pv)}` : ''}${pv[0] ? ` (reply ${pv[0]}: ${describeMove(after.fen(), pv[0])})` : ''}.`);
            } catch { /* engine unavailable: skip */ }
        }

        const status = context.gameStatus?.isOver
            ? `GAME OVER — result: ${context.gameStatus.winner ? (context.gameStatus.winner === 'white' ? 'White won' : 'Black won') : 'draw'} (${context.gameStatus.reason}).`
            : 'Game in progress.';

        const prompt = `
${status}
Game (PGN): ${context.pgn || '(no moves yet)'}
${context.openingName ? `Opening: ${context.openingName}\n` : ''}
Current position:
${describeFen(context.fen)}
FEN: ${context.fen}
${legalMovesLine(context.fen)}

${describeEngine(context.fen, context.evalData, context.playerColor)}
${checks.length ? `\nEngine check of the moves mentioned by the user (trust these over your own calculation):\n${checks.join('\n')}\n` : ''}${conversation ? `\nRecent conversation:\n${conversation}\n` : ''}
User question: "${message}"

Answer the question directly and helpfully using the data above. If the user asks about the whole game, summarize the key turning points from the PGN.`;
        return this.generate(prompt, { kind: 'chat', system: this.systemPrompt(context.language, context.playerColor), temperature: 0.6 });
    }

    /**
     * Chat about a finished game (game report). Grounded on the PGN, the engine
     * evaluation of every key moment and, if any, the move the user is inspecting.
     */
    async chatAboutGame(message: string, context: {
        pgn: string;
        playerColor: 'w' | 'b';
        result: 'win' | 'loss' | 'draw';
        language: string;
        keyMoments: string[];
        stats: string;
        openingName?: string;
        selected?: { label: string; fenBefore: string; fenAfter: string; san: string };
        history?: ChatTurn[];
    }) {
        const conversation = (context.history || [])
            .filter(m => m.content && !m.content.startsWith('__'))
            .slice(-8)
            .map(m => `${m.role === 'user' ? 'User' : 'Coach'}: ${m.content}`)
            .join('\n');
        const prompt = `
Finished game. The user played ${context.playerColor === 'w' ? 'White' : 'Black'} against Stockfish and the result for the user is: ${context.result.toUpperCase()}.
${context.openingName ? `Opening: ${context.openingName}\n` : ''}PGN: ${context.pgn}

Game statistics: ${context.stats}

Key moments according to Stockfish (evaluations in pawns from the user's perspective):
${context.keyMoments.length ? context.keyMoments.join('\n') : '(no big swings)'}
${context.selected ? `
The user is currently looking at move ${context.selected.label}.
Position before it:
${describeFen(context.selected.fenBefore, this.extractMoveTarget(context.selected.fenBefore, context.selected.san))}
Move: ${describeMove(context.selected.fenBefore, context.selected.san)}
Position after it:
${describeFen(context.selected.fenAfter)}
` : ''}${conversation ? `\nRecent conversation:\n${conversation}\n` : ''}
User question: "${message}"

Answer using the data above; refer to concrete moves of the game. Be concise.`;
        return this.generate(prompt, { kind: 'chat', system: this.systemPrompt(context.language, context.playerColor), temperature: 0.5 });
    }

    /** The player's name is not sent: Google only receives game statistics. */
    async analyzeProfile(stats: {
        gamesPlayed: number;
        wins: number;
        losses: number;
        draws: number;
        currentRating: number;
        bestRating: number;
        averageAccuracy?: number;
        longestStreak: number;
        phaseLosses?: { opening: number; middlegame: number; endgame: number; tactical: number };
        gameHistory?: Array<{
            result: 'win' | 'loss' | 'draw';
            difficulty: number;
            accuracy: number;
            blunders: number;
            totalMoves: number;
            playerColor: 'w' | 'b';
            lossPhase?: string;
            reason?: string;
        }>;
    }, language = 'en'): Promise<string> {
        const recentGames = (stats.gameHistory || []).slice(-30);
        const gameSummaries = recentGames.map((g, i) => {
            const eloLabel = g.difficulty === 24 ? 'MAX' : `~${Math.floor(800 + (g.difficulty / 20) * 1700)}`;
            return `Game ${i + 1}: ${g.result.toUpperCase()} vs Stockfish ${eloLabel}, ${g.totalMoves} plies, accuracy ${g.accuracy}%, ${g.blunders} blunders, played ${g.playerColor === 'w' ? 'White' : 'Black'}${g.lossPhase ? `, lost in ${g.lossPhase}` : ''}${g.reason ? `, end: ${g.reason}` : ''}`;
        }).join('\n');

        const prompt = `
PLAYER PROFILE:
- Rating: ${stats.currentRating} (best: ${stats.bestRating})
- Record: ${stats.wins}W / ${stats.losses}L / ${stats.draws}D (${stats.gamesPlayed} games)
- Average accuracy: ${stats.averageAccuracy || 0}%
- Longest win streak: ${stats.longestStreak}
- Losses by phase: opening ${stats.phaseLosses?.opening || 0}, middlegame ${stats.phaseLosses?.middlegame || 0}, endgame ${stats.phaseLosses?.endgame || 0}, tactical ${stats.phaseLosses?.tactical || 0}

RECENT GAMES (oldest first):
${gameSummaries || 'No games recorded yet.'}

Write a coaching report with these sections:
1. **Overall assessment** — level and strengths
2. **Main weaknesses** — backed by the numbers (accuracy, blunders, loss phases)
3. **Patterns** — e.g. short vs long games, stronger opponents, White vs Black
4. **Training plan** — 3–4 concrete actions using Neurook features (AI Tutor chat, game report, move annotations, hint button, opening explorer, difficulty levels)
5. **Rating outlook** — realistic target if the plan is followed

Rules: under 400 words, use **bold** for key terms, cite actual numbers, be encouraging but honest. Ratings are rating points. Never mention other chess sites or apps.`;
        return this.generate(prompt, {
            kind: 'analysis',
            system: `You are an expert chess coach. Answer STRICTLY in ${answerLanguage(language)}.`,
            temperature: 0.5,
        });
    }
}

export const geminiService = new GeminiService();
