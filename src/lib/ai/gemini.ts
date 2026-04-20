import { GoogleGenerativeAI } from "@google/generative-ai";
import { Chess } from 'chess.js';

/**
 * Convert a FEN string into a human-readable board description.
 * This helps the LLM reason about the position without having to parse raw FEN.
 * @param moveTargetSquare Optional square (e.g. 'h5') — if provided, the description
 *   will include which enemy pieces can attack that square. This prevents the model
 *   from confusing which piece delivers the threat.
 */
function describeFen(fen: string, moveTargetSquare?: string): string {
    try {
        const chess = new Chess(fen);
        const board = chess.board();

        // Material inventory
        const pieces: Record<string, string[]> = { w: [], b: [] };
        const pieceNames: Record<string, string> = { k: 'King', q: 'Queen', r: 'Rook', b: 'Bishop', n: 'Knight', p: 'Pawn' };
        const kingSquares: Record<string, string> = {};

        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const sq = board[rank][file];
                if (sq) {
                    const squareName = String.fromCharCode(97 + file) + (8 - rank);
                    pieces[sq.color].push(`${pieceNames[sq.type]} on ${squareName}`);
                    if (sq.type === 'k') kingSquares[sq.color] = squareName;
                }
            }
        }

        const lines: string[] = [];
        lines.push(`Turn: ${chess.turn() === 'w' ? 'White' : 'Black'} to move`);
        lines.push(`White pieces: ${pieces.w.join(', ')}`);
        lines.push(`Black pieces: ${pieces.b.join(', ')}`);

        if (chess.isCheck()) {
            lines.push(`CHECK: ${chess.turn() === 'w' ? 'White' : 'Black'} king is in check!`);
        }
        if (chess.isCheckmate()) {
            lines.push(`CHECKMATE: ${chess.turn() === 'w' ? 'White' : 'Black'} is checkmated!`);
        }

        // Count material values
        const values: Record<string, number> = { q: 9, r: 5, b: 3, n: 3, p: 1 };
        let wMat = 0, bMat = 0;
        for (let rank = 0; rank < 8; rank++) {
            for (let file = 0; file < 8; file++) {
                const sq = board[rank][file];
                if (sq && sq.type !== 'k') {
                    if (sq.color === 'w') wMat += values[sq.type] || 0;
                    else bMat += values[sq.type] || 0;
                }
            }
        }
        const diff = wMat - bMat;
        if (diff > 0) lines.push(`Material: White is ahead by ${diff} point${diff > 1 ? 's' : ''}`);
        else if (diff < 0) lines.push(`Material: Black is ahead by ${-diff} point${-diff > 1 ? 's' : ''}`);
        else lines.push(`Material: Equal`);

        // Show which pieces can reach the target square (attackers analysis)
        if (moveTargetSquare) {
            try {
                const attackers: string[] = [];
                // Check every piece on the board to see if it can move to the target
                for (let rank = 0; rank < 8; rank++) {
                    for (let file = 0; file < 8; file++) {
                        const sq = board[rank][file];
                        if (!sq) continue;
                        const fromSquare = String.fromCharCode(97 + file) + (8 - rank);
                        if (fromSquare === moveTargetSquare) continue;
                        // Use chess.js to check if this piece can legally move/capture there
                        const testChess = new Chess(fen);
                        // We need to check if this piece attacks the square, regardless of whose turn it is.
                        // chess.js isAttacked can do this.
                        if (testChess.isAttacked(moveTargetSquare as any, sq.color)) {
                            // Find which specific pieces of this color attack the square
                            // by trying moves to that square
                            const movesToTarget = testChess.moves({ verbose: true, square: fromSquare as any })
                                .filter((m: any) => m.to === moveTargetSquare);
                            if (movesToTarget.length > 0) {
                                attackers.push(`${sq.color === 'w' ? 'White' : 'Black'} ${pieceNames[sq.type]} on ${fromSquare}`);
                            }
                        }
                    }
                }
                if (attackers.length > 0) {
                    lines.push(`Pieces that can reach ${moveTargetSquare}: ${attackers.join(', ')}`);
                }
            } catch { /* ignore attack analysis errors */ }
        }

        return lines.join('\n');
    } catch {
        return `FEN: ${fen}`;
    }
}

/**
 * Explains a SAN move in plain English to prevent the LLM from hallucinating board geometry.
 * E.g., "Nxd4+" -> "Black Knight moved from c6 to d4, capturing White Queen"
 */
function describeMove(fen: string, san: string): string {
    try {
        const chess = new Chess(fen);
        const move = chess.move(san);
        if (!move) return san;

        const pieceNames: Record<string, string> = { p: 'Pawn', n: 'Knight', b: 'Bishop', r: 'Rook', q: 'Queen', k: 'King' };
        const color = move.color === 'w' ? 'White' : 'Black';
        const piece = pieceNames[move.piece];
        
        let desc = `${color} ${piece} moved from ${move.from} to ${move.to}`;
        
        if (move.captured) {
            const capturedColor = move.color === 'w' ? 'Black' : 'White';
            const capturedPiece = pieceNames[move.captured];
            desc += `, capturing ${capturedColor} ${capturedPiece}`;
        }
        
        if (move.flags.includes('k') || move.flags.includes('q')) {
            desc = `${color} castled ${move.flags.includes('k') ? 'kingside' : 'queenside'}`;
        }
        
        if (move.promotion) {
            desc += `, promoting to a ${pieceNames[move.promotion]}`;
        }

        if (san.includes('+')) desc += ` and delivering check`;
        if (san.includes('#')) desc += ` and delivering CHECKMATE`;

        return desc;
    } catch {
        return san; // fallback
    }
}

export class GeminiService {
    private genAI: GoogleGenerativeAI | null = null;
    private model: any = null;
    /** Stronger model used for analysis tasks (explainBlunder, analyzeMove) where accuracy is critical */
    private analysisModel: any = null;

    constructor(apiKey?: string) {
        if (apiKey) {
            this.init(apiKey);
        }
    }

    init(apiKey: string, defaultModel?: string, analysisModel?: string) {
        if (!apiKey) {
            console.warn("GeminiService: apiKey is empty");
            return;
        }
        console.log("GeminiService: Initializing with key", apiKey.substring(0, 4) + '...');
        this.genAI = new GoogleGenerativeAI(apiKey);
        this.model = this.genAI.getGenerativeModel({
            model: defaultModel || localStorage.getItem('GEMINI_DEFAULT_MODEL') || 'gemini-2.5-flash'
        });
        this.analysisModel = this.genAI.getGenerativeModel({
            model: analysisModel || localStorage.getItem('GEMINI_ANALYSIS_MODEL') || 'gemini-3-flash-preview'
        });
    }

    /**
     * Try generating content with the analysis model first.
     * If it fails (e.g. 503 overload), fall back to the lite model.
     */
    private async generateWithFallback(prompt: string): Promise<string> {
        const primary = this.analysisModel || this.model;
        if (!primary) throw new Error("API Key not set");

        try {
            const result = await primary.generateContent(prompt);
            return result.response.text();
        } catch (e: any) {
            // If analysis model failed and we have a fallback, try lite model
            if (this.analysisModel && this.model) {
                console.warn('Gemini analysis model failed, falling back to lite model:', e.message);
                try {
                    const fallbackResult = await this.model.generateContent(prompt);
                    return fallbackResult.response.text();
                } catch (fallbackError: any) {
                    console.error('Gemini fallback model also failed:', fallbackError.message);
                    throw fallbackError;
                }
            }
            throw e;
        }
    }

    private getSystemPrompt(isItalian: boolean, playerColor: 'w' | 'b' = 'w'): string {
        const colorName = isItalian ? (playerColor === 'w' ? 'Bianco' : 'Nero') : (playerColor === 'w' ? 'White' : 'Black');
        return `
        You are an elite Chess Grandmaster and Coach. Your goal is to help the user (who plays ${colorName}) improve their game.
        
        Style & Personality:
        - Constructive, encouraging, but honest about mistakes.
        - Clear and concise explanations. Avoid overly flowery language.
        - Focus on *concepts* (weak squares, piece activity, pawn structure, king safety).
        - Use standard Algebraic Notation for moves (e.g., **Nf3**, **e4**).
        - Format key terms, moves, and pieces in **bold**.
        
        Language:
        - STRICTLY answer in ${isItalian ? 'ITALIAN' : 'ENGLISH'}.
        - Use correct chess terminology for the target language.
        `;
    }

    async getAnalysis(fen: string, evalData: any, history: string[]) {
        if (!this.model) throw new Error("API Key not set");

        const prompt = `
        Act as a Chess Grandmaster Tutor. The user playing against the engine is always White. 
        Analyze this position: FEN: ${fen}
        Engine Evaluation: ${JSON.stringify(evalData)}
        History: ${history.join(' ')}
        
        Provide a concise, helpful comment on the position, pointing out plans or tactical themes.
        keep it short (max 3 sentences).
        `;

        const result = await this.model.generateContent(prompt);
        const response = await result.response;
        return response.text();
    }

    async analyzeBestMove(fen: string, bestMove: string, evalData: any, language: string = 'en') {
        if (!this.model) throw new Error("API Key not set");

        const isItalian = language.startsWith('it');
        const playerColor = evalData?.playerColor || 'w';

        const prompt = `
        ${this.getSystemPrompt(isItalian, playerColor)}

        Task: Explain the BEST MOVE suggested by the engine.
        
        Context:
        - Position FEN: ${fen}
        - Engine Best Move: ${bestMove}
        - Engine Evaluation Object: ${JSON.stringify(evalData)}
        
        Note for AI: 
        - If "winPct" is present in the Evaluation Object, it is from the perspective of the User (${playerColor}).
        - If "playerPerspectiveCp" or "playerPerspectiveMate" are present, they are positive if the User (${playerColor}) is winning.
        
        Instructions:
        1. Explain *strategically* or *tactically* why **${bestMove}** is the best move.
        2. What does it achieve? (e.g., controls center, develops piece, creates threat, improves safety).
        3. Keep it brief (2-3 sentences max).
        
        Response Pattern:
        "The best move is **${bestMove}** because..."
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            throw e;
        }
    }

    async analyzeUserMove(fen: string, lastMove: string, evalData: any, language: string = 'en') {
        if (!this.model) throw new Error("API Key not set");

        const isItalian = language.startsWith('it');
        const playerColor = evalData?.playerColor || 'w';

        const prompt = `
        ${this.getSystemPrompt(isItalian, playerColor)}

        Task: Analyze the user's LAST MOVE.

        Context:
        - Position FEN: ${fen}
        - User's Move: ${lastMove}
        - Engine Evaluation Object (after move): ${JSON.stringify(evalData)}
        
        Note for AI: 
        - If "winPct" is present, it is from User (${playerColor}) perspective.
        - If "playerPerspectiveCp" is negative, the user ${playerColor} just worsened their position or is losing.
        
        Instructions:
        1. Determine if the move was Good, Inaccurate, mistake, or Blunder based on the evaluation.
        2. Explain the consequences. Did they lose material? Weaken the king? Lose tempo?
        3. If it was a mistake, briefly mention what would have been better (conceptually).
        4. Keep it brief (2-3 sentences max).
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            throw e;
        }
    }

    async analyzeMove(opts: {
        fenBefore: string;
        fenAfter: string;
        movePlayed: string;
        annotation?: string;
        bestMoveSan?: string;
        pgn: string;
        playerColor: 'w' | 'b';
        opponentResponse?: string;
    }, language: string = 'en'): Promise<string> {
        if (!this.analysisModel && !this.model) throw new Error("API Key not set");
        const isItalian = language.startsWith('it');
        const annDescription = opts.annotation === '!!' ? 'brilliant'
            : opts.annotation === '!' ? 'a good'
            : opts.annotation === '!?' ? 'an interesting'
            : opts.annotation === '?!' ? 'a slightly dubious'
            : 'the played';

        // Extract the target square from the move for attacker analysis
        const moveTarget = this.extractMoveTarget(opts.fenBefore, opts.movePlayed);
        const boardBefore = describeFen(opts.fenBefore, moveTarget);
        const boardAfter = describeFen(opts.fenAfter);

        const moveDesc = describeMove(opts.fenBefore, opts.movePlayed);
        let opponentResponseDesc = '';
        if (opts.opponentResponse) {
            opponentResponseDesc = describeMove(opts.fenAfter, opts.opponentResponse);
        }
        let bestMoveDesc = '';
        if (opts.bestMoveSan) {
            bestMoveDesc = describeMove(opts.fenBefore, opts.bestMoveSan);
        }

        const prompt = `
${this.getSystemPrompt(isItalian, opts.playerColor)}

Task: Analyze a chess move.

Game PGN so far:
${opts.pgn}

Position BEFORE the move:
${boardBefore}
FEN: ${opts.fenBefore}

Move played: **${opts.movePlayed}** (${moveDesc})${opts.annotation ? ` (annotation: ${opts.annotation})` : ''}

Position AFTER the move:
${boardAfter}
FEN: ${opts.fenAfter}
${opts.opponentResponse ? `
Opponent responded with: **${opts.opponentResponse}** (${opponentResponseDesc})` : ''}
${opts.bestMoveSan ? `Engine's best move instead: **${opts.bestMoveSan}** (${bestMoveDesc})` : ''}

CRITICAL RULES:
- Base your analysis ONLY on the board descriptions and explicit move descriptions provided above. Do NOT guess or invent piece positions or what the moves do.
- Identify the correct pieces on the relevant squares from the board description.
- When explaining threats, use the "Pieces that can reach" info to identify the EXACT attacker — do not assume.
- If the position after the move shows checkmate, explicitly say so.

Instructions:
1. Explain what **${opts.movePlayed}** does in this position — strategically and/or tactically.
2. Why is this considered ${annDescription} move?
${opts.bestMoveSan && opts.bestMoveSan !== opts.movePlayed ? `3. Compare briefly with the engine's best: **${opts.bestMoveSan}**.` : ''}
4. Keep it concise (2-4 sentences).
`;
        return this.generateWithFallback(prompt);
    }

    async explainBlunder(opts: {
        fenBefore: string;
        fenAfter: string;
        movePlayed: string;
        bestMoveSan?: string;
        lostCp: number;
        pgn: string;
        playerColor: 'w' | 'b';
        opponentResponse?: string;
    }, language: string = 'en'): Promise<string> {
        if (!this.analysisModel && !this.model) throw new Error("API Key not set");
        const isItalian = language.startsWith('it');

        // Extract the target square from the move for attacker analysis
        const moveTarget = this.extractMoveTarget(opts.fenBefore, opts.movePlayed);
        const boardBefore = describeFen(opts.fenBefore, moveTarget);
        const boardAfter = describeFen(opts.fenAfter);

        const moveDesc = describeMove(opts.fenBefore, opts.movePlayed);
        let opponentResponseDesc = '';
        if (opts.opponentResponse) {
            opponentResponseDesc = describeMove(opts.fenAfter, opts.opponentResponse);
        }
        let bestMoveDesc = '';
        if (opts.bestMoveSan) {
            bestMoveDesc = describeMove(opts.fenBefore, opts.bestMoveSan);
        }

        const prompt = `
    ${this.getSystemPrompt(isItalian, opts.playerColor)}

    Task: Explain why a chess move was a BLUNDER or MISTAKE.

    Game PGN so far:
    ${opts.pgn}

    Position BEFORE the move:
    ${boardBefore}
    FEN: ${opts.fenBefore}

    Move played: **${opts.movePlayed}** (${moveDesc})
    Evaluation loss: ~${(opts.lostCp / 100).toFixed(1)} pawns

    Position AFTER the move:
    ${boardAfter}
    FEN: ${opts.fenAfter}
    ${opts.opponentResponse ? `
    Opponent's punishing response: **${opts.opponentResponse}** (${opponentResponseDesc})` : ''}
    ${opts.bestMoveSan ? `Engine's best move instead: **${opts.bestMoveSan}** (${bestMoveDesc})` : ''}

    CRITICAL RULES:
    - Base your analysis ONLY on the board descriptions and explicit move descriptions provided above. Do NOT guess or invent piece positions or what the moves do.
    - Identify the correct pieces on the relevant squares from the board description.
    - When explaining threats, use the "Pieces that can reach" info to identify the EXACT attacker — do not assume.
    - If the opponent's response is checkmate, explicitly state that this move allowed checkmate.

    Instructions:
    1. Explain concisely why **${opts.movePlayed}** was a blunder in this position.
    2. What tactical or strategic problem does it create? Reference the SPECIFIC pieces and squares involved based on the move descriptions.
    ${opts.opponentResponse ? `3. Explain how the opponent punishes with **${opts.opponentResponse}**.` : ''}
    ${opts.bestMoveSan ? `4. Explain why **${opts.bestMoveSan}** was better.` : ''}
    5. Keep it brief (3-4 sentences max).
    `;
        return this.generateWithFallback(prompt);
    }

    /**
     * Extract the target square from a SAN move (e.g. 'Qh5' -> 'h5', 'Nxh5' -> 'h5', 'O-O' -> null).
     */
    private extractMoveTarget(fen: string, san: string): string | undefined {
        try {
            const chess = new Chess(fen);
            const move = chess.move(san);
            return move?.to;
        } catch {
            return undefined;
        }
    }

    async chat(message: string, context: { fen: string, pgn: string, evalData: any, gameStatus?: { isOver: boolean, winner: string | null, reason: string | null } }) {
        if (!this.model) {
            console.error("GeminiService: API Key not set or model initialization failed.");
            window.ipcRenderer?.send('log', "GeminiService: API Key missing or init failed");
            throw new Error("API Key not set");
        }

        // Detect language from message or context if possible, default to English but check content
        // Simple heuristic: check for common Italian words if needed, but usually we should pass language in context. 
        // For now, we'll ask Gemini to detect language or default to English/Italian based on the prompt content.
        // Better yet: Assume the user asks in their preferred language, so reply in the SAME language.
        
        let gameStatusInfo = "";
        if (context.gameStatus?.isOver) {
            gameStatusInfo = `
            GAME STATUS: FINISHED
            Result: ${context.gameStatus.winner ? (context.gameStatus.winner === 'white' ? 'White won' : 'Black won') : 'Draw'}
            Reason: ${context.gameStatus.reason}
            `;
        }

        const playerColor = context.evalData?.playerColor || 'w';
        const isItalian = (message + context.pgn).match(/[àèéìòù]/i); // Simple detection fallback

        const prompt = `
        ${this.getSystemPrompt(!!isItalian, playerColor)}

        Context:
        - Current FEN: ${context.fen}
        - Game History (PGN): ${context.pgn}
        - Evaluation Object: ${JSON.stringify(context.evalData)}
        ${gameStatusInfo}
        
        Note for AI: 
        - If "winPct" is present, it is from User (${playerColor}) perspective.
        - The user is playing as ${playerColor === 'w' ? 'White' : 'Black'}.

        User Question: "${message}"

        Instructions:
        1. Answer the user's question directly and helpfully.
        2. If the user asks for an analysis of the game (and game is over), look at the PGN and provide a summary of the key turning points, crucial mistakes, or brilliant moves.
        3. Explain *concepts* rather than just lines of moves.
        4. Use **bold** for moves (e.g. **Nf3**) and key pieces.
        5. IMPORTANT: Reply in the SAME LANGUAGE as the User's Question. If the question is in Italian, reply in Italian. If in English, reply in English.
        `;

        console.log('Gemini Request Prompt:', prompt);
        window.ipcRenderer?.send('log', `Gemini Request: ${message}`);
        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            window.ipcRenderer?.send('log', `Gemini Response length: ${response.text().length}`);
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error:", e);
            window.ipcRenderer?.send('log', `Gemini API Error: ${e.message}`);
            throw e;
        }
    }
    async analyzeProfile(stats: {
        playerName: string;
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
    }, language: string = 'en'): Promise<string> {
        if (!this.model) throw new Error("API Key not set");

        const isItalian = language.startsWith('it');

        // Build per-game summary for recent games
        const recentGames = (stats.gameHistory || []).slice(-30); // Last 30 games max
        const gameSummaries = recentGames.map((g, i) => {
            const eloLabel = g.difficulty === 24 ? 'MAX' : `ELO ~${800 + (g.difficulty / 20) * 1700}`;
            return `Game ${i + 1}: ${g.result.toUpperCase()} vs ${eloLabel}, ${g.totalMoves} moves, accuracy ${g.accuracy}%, ${g.blunders} blunders, color: ${g.playerColor === 'w' ? 'White' : 'Black'}${g.lossPhase ? `, lost in ${g.lossPhase}` : ''}${g.reason ? `, reason: ${g.reason}` : ''}`;
        }).join('\n');

        const prompt = `
        You are an elite Chess Coach analyzing a student's profile and match history.

        PLAYER PROFILE:
        - Name: ${stats.playerName || 'Player'}
        - Rating: ${stats.currentRating} (best: ${stats.bestRating})
        - Record: ${stats.wins}W / ${stats.losses}L / ${stats.draws}D (${stats.gamesPlayed} games)
        - Average Accuracy: ${stats.averageAccuracy || 0}%
        - Longest Win Streak: ${stats.longestStreak}
        - Phase Losses: Opening ${stats.phaseLosses?.opening || 0}, Middlegame ${stats.phaseLosses?.middlegame || 0}, Endgame ${stats.phaseLosses?.endgame || 0}, Tactical ${stats.phaseLosses?.tactical || 0}

        RECENT MATCH HISTORY (most recent last):
        ${gameSummaries || 'No games recorded yet.'}

        INSTRUCTIONS:
        Provide a comprehensive but concise coaching report. Structure your response with these sections:
        1. **Overall Assessment** — Player level, strengths observed
        2. **Main Weaknesses** — Most critical areas to improve (use data: accuracy trends, blunder frequency, loss phases)
        3. **Pattern Analysis** — Any trends: do they lose more in short/long games? Against higher ELOs? More blunders when playing Black vs White?
        4. **Training Plan** — 3-4 specific, actionable tips to improve (e.g., "Practice endgame puzzles", "Study opening principles", "Do tactical exercises daily")
        5. **Rating Projection** — If they follow advice, what rating could they reach

        Rules:
        - Use **bold** for emphasis and key terms
        - Be specific: reference actual numbers from the data
        - Be encouraging but honest
        - STRICTLY answer in ${isItalian ? 'ITALIAN' : 'ENGLISH'}
        - Keep the total response under 400 words
        - Ratings are ELO rating POINTS (not meters, not any other unit). Always say "rating points" or just "rating".
        - NEVER mention or recommend competing platforms such as Chess.com, Lichess, chess24, or any other chess website/app. The player is using "Caissa Node" which already has a built-in AI Tutor, game analysis, move annotations, and hint system. Reference ONLY Caissa Node's own features when suggesting practice methods (e.g., "use the AI Tutor chat to review your games", "enable move annotations in settings", "use the Hint button to check your ideas", "play more games at your current level before increasing difficulty").
        `;

        try {
            const result = await this.model.generateContent(prompt);
            const response = await result.response;
            return response.text();
        } catch (e: any) {
            console.error("Gemini API Error (profile analysis):", e);
            throw e;
        }
    }
}

export const geminiService = new GeminiService();
