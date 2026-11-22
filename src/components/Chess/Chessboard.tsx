import React, { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import type { Square, PieceSymbol } from 'chess.js';
import { Chessboard as ReactChessboardBase } from 'react-chessboard';
const ReactChessboard = ReactChessboardBase as any;
import { useStockfish } from '@/hooks/useStockfish';
import { Button, Dialog, Icon, IconButton } from '@/components/m3';
import { AnalysisPanel } from './AnalysisPanel';
import { TheoryPanel } from './TheoryPanel';
import { exploreOpenings, loadOpenings, positionKey, type OpeningLine, type OpeningsDb } from '@/lib/chess/openingExplorer';
import { GameHeader, PlayerStrip } from './GameHeader';
import { useTranslation } from 'react-i18next';
import { useTheme } from '@/lib/theme/ThemeProvider';
import { usePlayerStats } from '@/hooks/usePlayerStats';
import { botSearch, classifyMove, engineOptionCommands, getPlayerEval, hintSearch } from '@/lib/chess/eval';
import { formatLine, uciLineToSan } from '@/lib/ai/gemini';
import { cn } from '@/lib/utils';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { DEFAULT_HINT_STRENGTH, getHintStrengthLevel } from '@/lib/chess/hintStrength';
import { localOpeningName } from '@/lib/chess/openingNames';

// Promotion piece options
const PROMOTION_PIECES: { piece: PieceSymbol; unicode: { w: string; b: string } }[] = [
    { piece: 'q', unicode: { w: '♕', b: '♛' } },
    { piece: 'r', unicode: { w: '♖', b: '♜' } },
    { piece: 'b', unicode: { w: '♗', b: '♝' } },
    { piece: 'n', unicode: { w: '♘', b: '♞' } },
];

export interface MoveReportData {
    moveIndex: number;
    san: string;
    playedMoveUci: string;
    fenBefore: string;
    color: 'w' | 'b';
    cpBefore: number;
    mateBefore?: number;
    /** True when no engine evaluation was recorded for this position (cpBefore is then meaningless). */
    noEval?: boolean;
    annotation?: '??' | '?' | '?!' | '!?' | '!' | '!!';
    annotationDelta?: number;
    bestMove?: string;
    bestMoveSan?: string;
    /** True when the engine's best move was known and equal to the move played. */
    engineAgreed?: boolean;
}

interface ChessboardProps {
    onStateChange?: (fen: string, evaluation: EngineEvaluation | null) => void;
    onHistoryChange?: (history: string[]) => void;
    onGameEnd?: (result: 'win' | 'loss' | 'draw', difficulty: number, reason: string, gameReport: MoveReportData[]) => void;
    showBestMove?: boolean;
    onGameReset?: () => void;
    onAnalyzeGame?: () => void;
    // Session props for multi-game support
    initialFen?: string;
    initialPgn?: string;
    initialDifficulty?: number;
    onSaveState?: (fen: string, pgn: string, difficulty: number, isComplete: boolean, result?: 'win' | 'loss' | 'draw') => void;
    hintStrength?: number;
    onMoveAnnotation?: (annotation: '??' | '?' | '?!' | '!?' | '!' | '!!', moveSan: string, evalDeltaCp: number) => void;
    annotationsEnabled?: boolean;
    annotationMode?: 'all' | 'standard' | 'serious';
    playerColor?: 'w' | 'b';
    onGameReport?: (moves: MoveReportData[]) => void;
    onShowReport?: () => void;
    isVisible?: boolean;
    /** Renders the side panel (tabs, chat…) next to the board, receiving the analysis and theory panels. */
    renderSidePanel?: (panels: { analysis: React.ReactNode; theory: React.ReactNode }) => React.ReactNode;
    /** Called when the named opening on the board changes (deepest known line). */
    onOpeningChange?: (opening: OpeningLine | null, exactMatch: boolean) => void;
    /** Leaves the board and goes back to the games list. */
    onExitGame?: () => void;
    /** "Guess my ELO" calibration game: shows a banner. */
    calibration?: boolean;
}

interface PendingPromotion {
    from: Square;
    to: Square;
}

interface Premove {
    from: Square;
    to: Square;
    promotion?: string;
}

type GameOverReason = 'checkmate' | 'stalemate' | 'draw' | 'threefold' | 'insufficient' | null;

export const Chessboard = ({
    onStateChange,
    onHistoryChange,
    onGameEnd,
    showBestMove = true,
    onGameReset,
    onAnalyzeGame,
    initialFen,
    initialPgn,
    initialDifficulty,
    onSaveState,
    hintStrength = DEFAULT_HINT_STRENGTH,
    onMoveAnnotation,
    annotationsEnabled = true,
    annotationMode = 'all',
    playerColor = 'w',
    onGameReport,
    onShowReport,
    isVisible = true,
    renderSidePanel,
    onOpeningChange,
    onExitGame,
    calibration,
}: ChessboardProps) => {
    const engineColor = playerColor === 'w' ? 'b' : 'w';
    const { t } = useTranslation();
    const { boardColors, colors } = useTheme();
    const { stats } = usePlayerStats();
    
    // Initialize game from session data if provided
    const [game, setGame] = useState(() => {
        const g = new Chess();
        if (initialPgn) {
            try {
                g.loadPgn(initialPgn);
            } catch (e) {
                console.error('Failed to load PGN:', e);
                if (initialFen) {
                    try {
                        g.load(initialFen);
                    } catch (e2) {
                        console.error('Failed to load FEN:', e2);
                    }
                }
            }
        } else if (initialFen) {
            try {
                g.load(initialFen);
            } catch (e) {
                console.error('Failed to load FEN:', e);
            }
        }
        return g;
    });
    
    const { isReady, evaluation, setPosition, go, sendCommand, stop } = useStockfish();
    const [fen, setFen] = useState(game.fen());
    const [difficulty, setDifficulty] = useState(initialDifficulty ?? 5);
    const [optionSquares, setOptionSquares] = useState<Record<string, any>>({});
    const lastEngineMoveRef = useRef<string | null>(null);
    const [resumeTrigger, setResumeTrigger] = useState(0);

    // Annotation detection refs
    const evalBeforePlayerMoveRef = useRef<{ cp: number; mate?: number } | null>(null);
    const annotationPendingRef = useRef(false);
    // Settled eval: updated only when Stockfish finishes a full analysis of White's position (bestmove received)
    // This avoids using a mid-analysis (shallow depth) eval as the pre-move baseline.
    const settledEvalRef = useRef<{ cp: number; mate?: number } | null>(null);
    // Keep a ref to game to read inside effects without adding game to deps
    const gameRef = useRef(game);
    useEffect(() => { gameRef.current = game; }, [game]);
    const isVisibleRef = useRef(isVisible);
    useEffect(() => { isVisibleRef.current = isVisible; }, [isVisible]);
    // Stash the engine's computed move so we can replay it instantly on return
    const pendingEngineMoveRef = useRef<string | null>(null);
    const moveDataRef = useRef<Array<{ cp: number; mate?: number; bestMove?: string; pv?: string }>>([]);
    const annotationHistoryRef = useRef<Array<{ san: string; annotation: '??' | '?' | '?!' | '!?' | '!' | '!!'; delta: number } | null>>([]);
    const reviewIndexRef = useRef<number | null>(null);
    const gameOverRef = useRef<GameOverReason>(null);

    // Capture the settled eval whenever Stockfish finishes analyzing the player's position
    useEffect(() => {
        if (gameRef.current.turn() === playerColor && evaluation?.bestMove) {
            settledEvalRef.current = { cp: evaluation.cp ?? 0, mate: evaluation.mate };
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [evaluation?.bestMove]);

    // Capture eval and bestMove at each position for game report.
    // Partial results (each depth) are recorded too: if the player moves before the search
    // ends, the position keeps its deepest evaluation instead of having none (shown as 50%).
    useEffect(() => {
        if (!evaluation || reviewIndexRef.current !== null || gameOverRef.current) return;
        if (evaluation.fen !== gameRef.current.fen()) return; // stale: belongs to another position
        if (!evaluation.bestMove && (evaluation.depth === 0 || (evaluation.cp === undefined && evaluation.mate === undefined))) return;
        const posIdx = gameRef.current.history().length;
        const isWhiteTurn = gameRef.current.turn() === 'w';
        const whiteCp = isWhiteTurn ? (evaluation.cp ?? 0) : -(evaluation.cp ?? 0);
        const whiteMate = evaluation.mate !== undefined ? (isWhiteTurn ? evaluation.mate : -evaluation.mate) : undefined;
        moveDataRef.current[posIdx] = {
            cp: whiteCp,
            mate: whiteMate,
            bestMove: evaluation.bestMove ?? evaluation.pvh?.split(' ')[0],
            pv: evaluation.pvh,
        };
    }, [evaluation]);

    // Promotion dialog state
    const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

    // New Game Confirmation state
    const [showNewGameConfirm, setShowNewGameConfirm] = useState(false);

    // Position history for navigation (array of FENs, index 0 = starting position)
    const [positionHistory, setPositionHistory] = useState<string[]>(() => {
        if (initialPgn) {
            const tempGame = new Chess();
            const history: string[] = [tempGame.fen()];
            const fullGame = new Chess();
            try {
                fullGame.loadPgn(initialPgn);
                for (const move of fullGame.history()) {
                    tempGame.move(move);
                    history.push(tempGame.fen());
                }
            } catch { /* invalid PGN: keep the start position */ }
            return history;
        }
        return [initialFen ?? new Chess().fen()];
    });
    // Opening explorer (database loaded lazily)
    const [openingsDb, setOpeningsDb] = useState<OpeningsDb | null>(null);
    useEffect(() => { loadOpenings().then(setOpeningsDb).catch(e => console.error('Openings DB', e)); }, []);
    const explorer = React.useMemo(() => {
        if (!openingsDb) return null;
        const keys = new Set(positionHistory.map(positionKey));
        keys.add(positionKey(fen));
        return exploreOpenings(openingsDb, game.history(), fen, keys);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openingsDb, fen]);
    const openingName = explorer?.current?.name;
    // Plies already on the board when this game was opened: don't re-announce those openings.
    const initialPliesRef = useRef(game.history().length);
    useEffect(() => {
        if (!explorer) return;
        const current = explorer.current ?? null;
        const plies = game.history().length;
        onOpeningChange?.(current, !!current && current.moves.length === plies && plies > initialPliesRef.current);
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [openingName, explorer]);
    // Preview arrow from the theory tab (cleared on every move)
    const [previewUci, setPreviewUci] = useState<string | null>(null);
    useEffect(() => { setPreviewUci(null); }, [fen]);

    // null = live game, number = reviewing that index in positionHistory
    const [reviewIndex, setReviewIndex] = useState<number | null>(null);

    // Hint state: show best move arrow on demand (resets on next move)
    const [showHint, setShowHint] = useState(false);

    // Premove state: queue a move while the engine is thinking
    const [premove, setPremove] = useState<Premove | null>(null);
    const premoveRef = useRef<Premove | null>(null);
    useEffect(() => { premoveRef.current = premove; }, [premove]);

    // Game over state
    const [gameOverReason, setGameOverReason] = useState<GameOverReason>(null);
    useEffect(() => { reviewIndexRef.current = reviewIndex; }, [reviewIndex]);
    useEffect(() => { gameOverRef.current = gameOverReason; }, [gameOverReason]);
    const [winner, setWinner] = useState<'white' | 'black' | 'draw' | null>(null);
    const [showGameOverDialog, setShowGameOverDialog] = useState(false);
    const [hasAnalyzed, setHasAnalyzed] = useState(false);

    // Check for game over after each move
    const checkGameOver = (g: Chess) => {
        const report = buildGameReport(g);
        if (g.isCheckmate()) {
            setGameOverReason('checkmate');
            const winnerColor = g.turn() === 'w' ? 'black' : 'white';
            setWinner(winnerColor);
            setShowGameOverDialog(true);
            audioService.play('notify');
            const result = winnerColor === (playerColor === 'w' ? 'white' : 'black') ? 'win' : 'loss';
            if (result === 'win') hapticsService.vibrateSuccess(); else hapticsService.vibrateNotify();
            onGameEnd?.(result, difficulty, 'Checkmate', report);
            onGameReport?.(report);
        } else if (g.isStalemate()) {
            setGameOverReason('stalemate');
            setWinner('draw');
            setShowGameOverDialog(true);
            audioService.play('notify');
            hapticsService.vibrateNotify();
            onGameEnd?.('draw', difficulty, 'Stalemate', report);
            onGameReport?.(report);
        } else if (g.isDraw()) {
            let reason = 'Draw';
            if (g.isThreefoldRepetition()) {
                setGameOverReason('threefold');
                reason = 'Threefold Repetition';
            } else if (g.isInsufficientMaterial()) {
                setGameOverReason('insufficient');
                reason = 'Insufficient Material';
            } else {
                setGameOverReason('draw');
            }
            setWinner('draw');
            setShowGameOverDialog(true);
            audioService.play('notify');
            hapticsService.vibrateNotify();
            onGameEnd?.('draw', difficulty, reason, report);
            onGameReport?.(report);
        } else {
            setGameOverReason(null);
            setWinner(null);
            setShowGameOverDialog(false);
            if (g.inCheck()) {
                audioService.play('notify');
                hapticsService.vibrateNotify();
            }
        }
    };

    // Notify parent of history changes
    useEffect(() => {
        const history = game.history();
        onHistoryChange?.(history);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fen]); // Only trigger on fen change, not on game/callback reference changes

    // Auto-save game state for session persistence
    useEffect(() => {
        if (onSaveState) {
            const isComplete = !!gameOverReason;
            // Result from the player's point of view (the player may be Black)
            const playerSide = playerColor === 'w' ? 'white' : 'black';
            const result = gameOverReason
                ? (winner === 'draw' || winner === null ? 'draw' : winner === playerSide ? 'win' : 'loss')
                : undefined;
            onSaveState(fen, game.pgn(), difficulty, isComplete, result);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fen, gameOverReason]);


    // Unified Engine Configuration and Search.
    // Player's turn → hint strength (suggested move) + full-depth evaluation baseline.
    // Engine's turn → opponent difficulty.
    const runSearch = (position: Chess) => {
        const search = position.turn() === playerColor
            ? hintSearch(getHintStrengthLevel(hintStrength), hintStrength === 0, difficulty)
            : botSearch(difficulty);
        stop();
        engineOptionCommands(search).forEach(sendCommand);
        setPosition(position.fen());
        go({ depth: search.depth, movetime: search.movetime });
    };

    useEffect(() => {
        // Also runs on finished games: Stockfish reports "mate 0" for a mated side,
        // which keeps the evaluation consistent with the final position.
        if (isReady) {
            runSearch(game);
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fen, difficulty, hintStrength, isReady, game]);

    // Notify parent of state changes
    useEffect(() => {
        onStateChange?.(fen, evaluation);
    }, [fen, evaluation, onStateChange]);

    // Move annotation detection (blunder/mistake/good/brilliant)
    // Fires when Stockfish delivers its final evaluation (bestmove) after the player's move.
    useEffect(() => {
        if (!annotationsEnabled) { annotationPendingRef.current = false; return; }
        if (!annotationPendingRef.current) return;
        // Wait for the final result of the search (bestmove), not intermediate depths
        if (!evaluation?.bestMove) return;
        // Must be engine's turn → player just moved
        if (gameRef.current.turn() !== engineColor) return;

        const evalBefore = evalBeforePlayerMoveRef.current;
        if (!evalBefore) return;

        // Normalize pre-move evaluation to White's perspective (White was to move → already correct)
        const cpBefore = evalBefore.mate !== undefined
            ? (evalBefore.mate > 0 ? 9999 : -9999)
            : evalBefore.cp;

        // Normalize post-move evaluation to White's perspective (Black is to move → negate)
        const cpAfterBlack = evaluation?.mate !== undefined
            ? (evaluation.mate > 0 ? 9999 : -9999)
            : (evaluation?.cp ?? 0);
        const cpAfterWhite = -cpAfterBlack;

        const delta = cpAfterWhite - cpBefore;

        // Classified on the change of win probability (Lichess-style), not raw centipawns:
        // losing 4 pawns in an already lost position is not a blunder.
        let annotation = classifyMove(cpBefore, cpAfterWhite);

        // Apply mode filter
        if (annotation && annotationMode === 'serious' && annotation !== '??' && annotation !== '!!') {
            annotation = null;
        } else if (annotation && annotationMode === 'standard' && (annotation === '?!' || annotation === '!?')) {
            annotation = null;
        }

        if (annotation) {
            const history = gameRef.current.history({ verbose: true });
            const lastMove = history[history.length - 1];
            const moveIdx = gameRef.current.history().length - 1;
            if (moveIdx >= 0) {
                annotationHistoryRef.current[moveIdx] = {
                    san: lastMove?.san ?? '',
                    annotation,
                    delta,
                };
            }
            onMoveAnnotation?.(annotation, lastMove?.san ?? '', delta);
        }

        annotationPendingRef.current = false;
        evalBeforePlayerMoveRef.current = null;
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [evaluation?.bestMove, evaluation?.mate]);

    // Stop engine when view is hidden, replay instantly or restart when visible again
    useEffect(() => {
        if (!isVisible) {
            // Save any already-computed move so we can replay it immediately on return
            if (gameRef.current.turn() === engineColor && evaluation?.bestMove) {
                pendingEngineMoveRef.current = evaluation.bestMove;
            }
            stop();
            lastEngineMoveRef.current = null;
        } else if (isReady && !gameRef.current.isGameOver() && reviewIndex === null) {
            if (pendingEngineMoveRef.current && gameRef.current.turn() === engineColor) {
                // Engine already has its answer — reset guard and nudge the play effect
                lastEngineMoveRef.current = null;
                setResumeTrigger(n => n + 1);
            } else {
                // No cached move — restart analysis
                runSearch(gameRef.current);
            }
            pendingEngineMoveRef.current = null;
        }
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [isVisible]);

    // Engine plays automatically when it's the engine's turn
    useEffect(() => {
        // Only act if:
        // 1. Engine is ready
        // 2. It's the engine's turn
        // 3. We have a bestMove from the engine
        // 4. This bestMove hasn't been played yet (avoid double moves)
        if (isReady &&
            isVisibleRef.current &&
            reviewIndex === null &&
            game.turn() === engineColor &&
            evaluation?.bestMove &&
            evaluation.bestMove !== lastEngineMoveRef.current) {

            const bestMove = evaluation.bestMove;
            const from = bestMove.substring(0, 2);
            const to = bestMove.substring(2, 4);

            // Verify this is actually a move for the engine's piece
            const pieceAtFrom = game.get(from as any);
            if (!pieceAtFrom || pieceAtFrom.color !== engineColor) {
                console.log('Engine bestMove is not for engine piece, waiting for new analysis...', bestMove);
                return;
            }

            console.log('Engine playing:', bestMove);
            window.ipcRenderer?.send('log', `Engine playing: ${bestMove}`);

            lastEngineMoveRef.current = bestMove;
            const promotion = bestMove.length > 4 ? bestMove[4] : undefined;

            // Small delay to make the move visible
            setTimeout(() => {
                // If user navigated away during the delay, abort
                if (!isVisibleRef.current) return;
                try {
                    const gameCopy = new Chess();
                    gameCopy.loadPgn(game.pgn());
                    const move = gameCopy.move({
                        from,
                        to,
                        promotion
                    });

                    if (move) {
                        console.log('Engine move executed:', move.san);
                        if (move.captured) {
                            audioService.play('capture');
                            hapticsService.vibrateCapture();
                        } else {
                            audioService.play('move');
                            hapticsService.vibrateMove();
                        }
                        setGame(gameCopy);
                        setFen(gameCopy.fen());
                        setPositionHistory(prev => [...prev, gameCopy.fen()]);
                        const isGameOver = gameCopy.isGameOver();
                        checkGameOver(gameCopy);

                        // Execute premove if one is queued and game is not over
                        if (!isGameOver && premoveRef.current) {
                            const pm = premoveRef.current;
                            setPremove(null);
                            setOptionSquares({});
                            // Small delay so the engine move is visually perceived first
                            setTimeout(() => {
                                try {
                                    const pmCopy = new Chess();
                                    pmCopy.loadPgn(gameCopy.pgn());
                                    const pmMove = pmCopy.move({
                                        from: pm.from,
                                        to: pm.to,
                                        promotion: pm.promotion,
                                    });
                                    if (pmMove) {
                                        console.log('[Premove] Executed:', pmMove.san);
                                        lastEngineMoveRef.current = null;
                                        // Use the settled eval as pre-move baseline for annotation
                                        evalBeforePlayerMoveRef.current = settledEvalRef.current;
                                        annotationPendingRef.current = settledEvalRef.current !== null;
                                        if (pmMove.captured) {
                                            audioService.play('capture');
                                            hapticsService.vibrateCapture();
                                        } else {
                                            audioService.play('move');
                                            hapticsService.vibrateMove();
                                        }
                                        setGame(pmCopy);
                                        setFen(pmCopy.fen());
                                        setPositionHistory(prev => [...prev, pmCopy.fen()]);
                                        setShowHint(false);
                                        checkGameOver(pmCopy);
                                    } else {
                                        console.log('[Premove] Invalid after engine move, cancelled');
                                    }
                                } catch (e) {
                                    console.log('[Premove] Failed:', e);
                                }
                            }, 100);
                        }
                    } else {
                        console.error('Engine move failed:', bestMove);
                        // Fallback if PGN fails for some reason (shouldn't happen if game is valid)
                        const fallbackGame = new Chess(game.fen());
                        fallbackGame.move({ from, to, promotion });
                        setGame(fallbackGame);
                        setFen(fallbackGame.fen());
                        setPositionHistory(prev => [...prev, fallbackGame.fen()]);
                        checkGameOver(fallbackGame);
                        setPremove(null);
                    }
                } catch (e) {
                    console.error('Engine move error:', e);
                }
            }, 300);
        }
    }, [evaluation?.bestMove, game, isReady, reviewIndex, resumeTrigger]);

    const handlePreviousMove = () => {
        if (reviewIndex === null) {
            if (positionHistory.length > 1) {
                setReviewIndex(positionHistory.length - 2);
            }
        } else if (reviewIndex > 0) {
            setReviewIndex(reviewIndex - 1);
        }
    };

    const handleNextMove = () => {
        if (reviewIndex === null) return;
        if (reviewIndex < positionHistory.length - 1) {
            setReviewIndex(reviewIndex + 1);
        } else {
            setReviewIndex(null);
        }
    };

    const resetGame = () => {
        // If game is in progress and not over, ask for confirmation
        if (game.history().length > 0 && !gameOverReason) {
            setShowNewGameConfirm(true);
            return;
        }

        confirmResetGame();
    };

    const confirmResetGame = () => {
        initialPliesRef.current = 0;
        const newGame = new Chess();
        setGame(newGame);
        setFen(newGame.fen());
        setPositionHistory([newGame.fen()]);
        setReviewIndex(null);
        setOptionSquares({});
        setGameOverReason(null);
        setWinner(null);
        setPendingPromotion(null);
        setHasAnalyzed(false);
        lastEngineMoveRef.current = null;
        annotationPendingRef.current = false;
        evalBeforePlayerMoveRef.current = null;
        settledEvalRef.current = null;
        moveDataRef.current = [];
        annotationHistoryRef.current = [];
        setPremove(null);
        setShowNewGameConfirm(false);
        setShowGameOverDialog(false);
        onGameReset?.();
    };

    // Handle promotion piece selection
    const handlePromotionSelect = (piece: PieceSymbol) => {
        if (!pendingPromotion) return;

        // Use the settled eval (engine finished) as pre-move baseline
        evalBeforePlayerMoveRef.current = settledEvalRef.current;
        annotationPendingRef.current = settledEvalRef.current !== null;

        try {
            const gameCopy = new Chess();
            gameCopy.loadPgn(game.pgn());
            const move = gameCopy.move({
                from: pendingPromotion.from,
                to: pendingPromotion.to,
                promotion: piece,
            });

            if (move) {
                lastEngineMoveRef.current = null;
                if (move.captured) {
                    audioService.play('capture');
                    hapticsService.vibrateCapture();
                } else {
                    audioService.play('move');
                    hapticsService.vibrateMove();
                }
                setGame(gameCopy);
                setFen(gameCopy.fen());
                setPositionHistory(prev => [...prev, gameCopy.fen()]);
                setReviewIndex(null);
                checkGameOver(gameCopy);
            }
        } catch (e) {
            console.error('Promotion move error:', e);
        }

        setPendingPromotion(null);
        setOptionSquares({});
    };

    const handleUndo = () => {
        stop();
        const gameCopy = new Chess();
        gameCopy.loadPgn(game.pgn());

        if (gameCopy.history().length === 0) return;

        const move1 = gameCopy.undo();

        if (move1 && move1.color === engineColor && gameCopy.history().length > 0) {
            gameCopy.undo();
        }

        setGame(gameCopy);
        setFen(gameCopy.fen());
        setPositionHistory(prev => prev.slice(0, gameCopy.history().length + 1));
        setReviewIndex(null);
        setGameOverReason(null);
        setWinner(null);
        setOptionSquares({});
        lastEngineMoveRef.current = null;
        annotationPendingRef.current = false;
        evalBeforePlayerMoveRef.current = null;
        settledEvalRef.current = null;
        setPremove(null);
        setShowGameOverDialog(false);
    };



    const buildGameReport = (g: Chess): MoveReportData[] => {
        const tempGame = new Chess();
        const moves = g.history({ verbose: true });
        const result: MoveReportData[] = [];
        moves.forEach((move, idx) => {
            const fenBefore = tempGame.fen();
            const evalData = moveDataRef.current[idx];
            const annotData = annotationHistoryRef.current[idx] ?? null;
            const playedMoveUci = move.from + move.to + (move.promotion ?? '');

            // Convert bestMove UCI to SAN and check if it differs from played move
            let bestMoveSan: string | undefined;
            let bestMove: string | undefined = evalData?.bestMove;
            if (bestMove && bestMove.substring(0, 4) !== playedMoveUci.substring(0, 4)) {
                try {
                    const testGame = new Chess(fenBefore);
                    const from = bestMove.substring(0, 2);
                    const to = bestMove.substring(2, 4);
                    const prom = bestMove.length > 4 ? bestMove[4] as PieceSymbol : undefined;
                    const testMove = testGame.move({ from, to, promotion: prom });
                    bestMoveSan = testMove?.san;
                } catch { /* best move not legal here: skip */ }
            } else {
                // Best move is the same as played — don't show it to avoid contradictions
                bestMove = undefined;
                bestMoveSan = undefined;
            }

            result.push({
                moveIndex: idx,
                san: move.san,
                playedMoveUci,
                fenBefore,
                color: move.color as 'w' | 'b',
                cpBefore: evalData?.cp ?? 0,
                mateBefore: evalData?.mate,
                ...(evalData ? {} : { noEval: true }),
                annotation: annotData?.annotation,
                annotationDelta: annotData?.delta,
                bestMove,
                bestMoveSan,
                engineAgreed: !!evalData?.bestMove && !bestMove,
            });
            tempGame.move(move.san);
        });
        return result;
    };

    const premoveColor = `color-mix(in srgb, ${colors.tertiary} 45%, transparent)`;

    const handlePieceDrop = ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) => {
        console.log('Drop:', sourceSquare, '->', targetSquare);
        window.ipcRenderer?.send('log', `Drop: ${sourceSquare} -> ${targetSquare}`);

        if (!targetSquare || gameOverReason || reviewIndex !== null) {
            console.log('Drop cancelled - no target square, game over, or review mode');
            return false;
        }

        // --- PREMOVE: queue move during engine's turn ---
        if (game.turn() !== playerColor) {
            // Validate that the source piece belongs to the player
            const piece = game.get(sourceSquare as Square);
            if (!piece || piece.color !== playerColor) {
                return false;
            }
            console.log('[Premove] Queued:', sourceSquare, '->', targetSquare);
            // Check if it would be a promotion (pawn reaching last rank)
            const isPlayerWhite = playerColor === 'w';
            const isPawn = piece.type === 'p';
            const lastRank = isPlayerWhite ? '8' : '1';
            const isPromotion = isPawn && targetSquare[1] === lastRank;

            setPremove({
                from: sourceSquare as Square,
                to: targetSquare as Square,
                promotion: isPromotion ? 'q' : undefined, // auto-queen for premoves
            });
            // Show premove squares visually
            setOptionSquares({
                [sourceSquare]: { background: premoveColor },
                [targetSquare]: { background: premoveColor },
            });
            return false; // Don't actually move the piece yet
        }

        // --- NORMAL MOVE: it's the player's turn ---
        // Clear any premove
        setPremove(null);

        // Use the settled eval (engine finished) as pre-move baseline
        evalBeforePlayerMoveRef.current = settledEvalRef.current;
        annotationPendingRef.current = settledEvalRef.current !== null;

        try {
            const gameCopy = new Chess();
            gameCopy.loadPgn(game.pgn());
            const moves = gameCopy.moves({ verbose: true });
            const isPromotion = moves.some((m: any) =>
                m.from === sourceSquare && m.to === targetSquare && m.flags.includes('p')
            );

            // If promotion, show dialog instead of auto-promoting
            if (isPromotion) {
                setPendingPromotion({ from: sourceSquare as Square, to: targetSquare as Square });
                return false; // Don't make move yet
            }

            const move = gameCopy.move({
                from: sourceSquare,
                to: targetSquare,
            });

            console.log('Move Result:', move);
            setOptionSquares({});

            if (!move) {
                console.warn("Invalid move attempted");
                return false;
            }

            lastEngineMoveRef.current = null;
            if (move.captured) {
                audioService.play('capture');
                hapticsService.vibrateCapture();
            } else {
                audioService.play('move');
                hapticsService.vibrateMove();
            }

            setGame(gameCopy);
            setFen(gameCopy.fen());
            setPositionHistory(prev => [...prev, gameCopy.fen()]);
            setShowHint(false);
            checkGameOver(gameCopy);
            return true;
        } catch (e) {
            console.error('Move Error:', e);
            setOptionSquares({});
            return false;
        }
    };

    const handlePieceDrag = ({ square }: { piece: any; square: string | null }) => {
        hapticsService.vibratePiecePickup();
        if (!square || reviewIndex !== null) {
            setOptionSquares({});
            return;
        }

        // During engine turn: show pseudo-legal moves for premove hints
        if (game.turn() !== playerColor) {
            const pieceOnSquare = game.get(square as Square);
            if (!pieceOnSquare || pieceOnSquare.color !== playerColor) {
                setOptionSquares({});
                return;
            }
            // Cancel any existing premove when starting a new drag
            setPremove(null);
            // Show a hint for the drag origin
            setOptionSquares({
                [square]: { background: premoveColor },
            });
            return;
        }

        const moves = game.moves({
            square: square as any,
            verbose: true
        });

        if (moves.length === 0) {
            setOptionSquares({});
            return;
        }

        const newSquares: Record<string, any> = {};
        moves.forEach((move: any) => {
            newSquares[move.to] = {
                background:
                    game.get(move.to as any) && game.get(move.to as any)?.color !== game.get(square as any)?.color
                        ? 'radial-gradient(circle, rgba(0,0,0,.14) 85%, transparent 85%)'
                        : 'radial-gradient(circle, rgba(0,0,0,.14) 25%, transparent 25%)',
                borderRadius: '50%',
            };
        });
        newSquares[square] = {
            background: 'rgba(255, 255, 0, 0.4)',
        };
        setOptionSquares(newSquares);
    };

    const boardArrows = (() => {
        const arrs: any[] = [];
        if (reviewIndex === null) {
            if (previewUci) {
                arrs.push({
                    startSquare: previewUci.substring(0, 2),
                    endSquare: previewUci.substring(2, 4),
                    color: 'rgba(66, 133, 244, 0.85)'
                });
            }
            if ((showBestMove || showHint) && evaluation?.bestMove && evaluation.bestMove !== previewUci) {
                arrs.push({
                    startSquare: evaluation.bestMove.substring(0, 2),
                    endSquare: evaluation.bestMove.substring(2, 4),
                    color: 'rgba(255, 170, 0, 0.8)'
                });
            }
        } else {
            const historicalBest = moveDataRef.current[reviewIndex]?.bestMove;
            if (historicalBest) {
                arrs.push({
                    startSquare: historicalBest.substring(0, 2),
                    endSquare: historicalBest.substring(2, 4),
                    color: 'rgba(255, 170, 0, 0.8)'
                });
            }
            const actualMoves = gameRef.current.history({ verbose: true });
            const actualMove = actualMoves[reviewIndex];
            if (actualMove) {
                const actualUci = actualMove.from + actualMove.to;
                if (!historicalBest || actualUci !== historicalBest.substring(0, 4)) {
                    arrs.push({
                        startSquare: actualMove.from,
                        endSquare: actualMove.to,
                        color: 'rgba(100, 220, 100, 0.8)'
                    });
                }
            }
        }
        return arrs;
    })();

    const handleResumeFromHere = () => {
        if (reviewIndex === null) return;
        const gameCopy = new Chess();
        const history = game.history();
        for (let i = 0; i < reviewIndex; i++) {
            gameCopy.move(history[i]);
        }
        setGame(gameCopy);
        setFen(gameCopy.fen());
        setPositionHistory(prev => prev.slice(0, reviewIndex + 1));
        setReviewIndex(null);
        setGameOverReason(null);
        setWinner(null);
        moveDataRef.current = moveDataRef.current.slice(0, reviewIndex);
        annotationHistoryRef.current = annotationHistoryRef.current.slice(0, reviewIndex);
        lastEngineMoveRef.current = null;
        annotationPendingRef.current = false;
        evalBeforePlayerMoveRef.current = null;
        settledEvalRef.current = null;
    };

    // Evaluation shown for the current (or reviewed) position
    const displayFen = reviewIndex !== null ? positionHistory[reviewIndex] : fen;
    let displayedEvaluation = evaluation;
    if (reviewIndex !== null) {
        const histData = moveDataRef.current[reviewIndex];
        if (histData) {
            const reviewIsWhiteTurn = displayFen.split(' ')[1] === 'w';
            const relCp = histData.cp !== undefined ? (reviewIsWhiteTurn ? histData.cp : -histData.cp) : undefined;
            const relMate = histData.mate !== undefined ? (reviewIsWhiteTurn ? histData.mate : -histData.mate) : undefined;
            displayedEvaluation = {
                cp: relCp,
                mate: relMate,
                bestMove: histData.bestMove,
                depth: 0,
            };
        } else {
            displayedEvaluation = null;
        }
    }
    const { winPct, playerCp, playerMate } = getPlayerEval(displayedEvaluation, displayFen, playerColor);
    const evalText = playerCp !== undefined
        ? (playerCp > 0 ? '+' : '') + (playerCp / 100).toFixed(2)
        : playerMate !== undefined
            ? (Math.abs(playerMate) === 9999 ? t('checkmate') : `${t('mate')} ${playerMate}`)
            : '—';
    const evalSign = playerMate ?? playerCp ?? 0;
    const gameActive = game.history().length > 0 && !gameOverReason;

    // Data for "analyze my last move": position before/after, engine evals and alternative.
    const lastMoveInfo = (() => {
        const verbose = game.history({ verbose: true });
        let i = verbose.length - 1;
        while (i >= 0 && verbose[i].color !== playerColor) i--;
        if (i < 0) return null;
        const toPlayer = (d?: { cp: number; mate?: number }) => d === undefined ? undefined
            : (d.mate !== undefined ? (d.mate > 0 ? 10 : -10) : d.cp / 100) * (playerColor === 'w' ? 1 : -1);
        const before = moveDataRef.current[i];
        const after = moveDataRef.current[i + 1];
        const fenBefore = positionHistory[i] ?? verbose[i].before;
        const fenAfter = positionHistory[i + 1] ?? verbose[i].after;
        const playedUci = verbose[i].from + verbose[i].to;
        const bestMoveSan = before?.bestMove && before.bestMove.slice(0, 4) !== playedUci
            ? uciLineToSan(fenBefore, before.bestMove, 1)[0] : undefined;
        const sans = verbose.slice(0, i + 1).map(m => m.san);
        return {
            san: verbose[i].san,
            fenBefore,
            fenAfter,
            evalBefore: toPlayer(before),
            evalAfter: toPlayer(after),
            bestMoveSan,
            annotation: annotationHistoryRef.current[i]?.annotation,
            engineAgreed: !!before?.bestMove && before.bestMove.slice(0, 4) === playedUci,
            opponentResponse: verbose[i + 1]?.san,
            engineLineAfter: after?.pv ? formatLine(fenAfter, uciLineToSan(fenAfter, after.pv, 6)) : undefined,
            pgn: sans.map((m, k) => (k % 2 === 0 ? `${k / 2 + 1}. ${m}` : m)).join(' '),
        };
    })();

    const analysisPanel = (
        <AnalysisPanel
            evaluation={displayedEvaluation}
            fen={displayFen}
            lastMove={lastMoveInfo}
            pgn={game.history().map((m, k) => (k % 2 === 0 ? `${k / 2 + 1}. ${m}` : m)).join(' ')}
            openingName={openingName}
            plies={reviewIndex !== null ? reviewIndex : game.history().length}
            showBestMove={showBestMove}
            playerColor={playerColor}
            isReviewMode={reviewIndex !== null}
        />
    );

    const gameOverTitle =
        gameOverReason === 'checkmate' ? (t('checkmate') || 'Scacco Matto!')
        : gameOverReason === 'stalemate' ? (t('stalemate') || 'Stallo!')
        : gameOverReason === 'threefold' ? (t('threefoldRepetition') || 'Patta per triplice ripetizione!')
        : gameOverReason === 'insufficient' ? (t('insufficientMaterial') || 'Patta per materiale insufficiente!')
        : (t('draw') || 'Patta!');

    const playerWon = winner !== null && winner !== 'draw' && winner === (playerColor === 'w' ? 'white' : 'black');

    return (
        <div className="flex w-full flex-col gap-4 lg:h-full lg:flex-row lg:gap-6">
            {/* On phones the board block fills the first screen and sits low (like Lichess),
                within thumb reach; the analysis tabs follow below. */}
            <div className="flex min-w-0 flex-1 flex-col items-center max-md:min-h-[calc(100cqh-2rem)] md:max-lg:min-h-[calc(100cqh-3rem)] lg:min-h-0 lg:justify-center">
                {/* Phones/tablets: top bar (back, opening, move) and horizontal evaluation,
                    so the space above the board is used and the board gets the full width. */}
                <div className="flex w-full max-w-[640px] flex-col gap-3 lg:hidden">
                    <div className="-ml-2 flex items-center gap-1">
                        {onExitGame && <IconButton icon="arrow_back" label={t('myGames')} onClick={onExitGame} />}
                        <div className={cn('min-w-0 flex-1', !onExitGame && 'pl-2')}>
                            <div className="truncate text-title-medium text-on-surface">{openingName ? localOpeningName(openingName) : t('startPosition')}</div>
                            <div className="truncate text-body-small text-on-surface-variant">
                                {gameOverReason ? gameOverTitle : `${t('move')} ${displayFen.split(' ')[5] ?? 1}`}
                                {reviewIndex !== null && ` · ${t('reviewMode', 'Revisione')}`}
                            </div>
                        </div>
                    </div>
                    <div className="flex flex-col gap-2 rounded-lg bg-surface-container px-4 py-3">
                        <div className="flex items-baseline justify-between gap-3">
                            <span className={cn(
                                'font-mono text-title-large tabular-nums',
                                !displayedEvaluation ? 'text-on-surface-variant' : evalSign > 0 ? 'text-primary' : evalSign < 0 ? 'text-error' : 'text-on-surface',
                            )}>
                                {evalText}
                            </span>
                            <span className="truncate text-label-medium text-on-surface-variant">
                                {t('winProbability')} <span className="font-mono tabular-nums text-on-surface">{winPct !== undefined ? `${winPct.toFixed(1)}%` : '—'}</span>
                            </span>
                        </div>
                        <div className="relative h-2 overflow-hidden rounded-full bg-surface-container-highest" aria-hidden>
                            <div
                                className="absolute inset-y-0 left-0 rounded-full bg-primary transition-[width] duration-700 ease-[var(--ease-emphasized)]"
                                style={{
                                    width: `${Math.min(100, Math.max(0, winPct !== undefined ? winPct : 50))}%`,
                                    opacity: displayedEvaluation ? 1 : 0.3,
                                }}
                            />
                            <div className="absolute inset-y-0 left-1/2 w-px bg-outline/50" />
                        </div>
                    </div>
                </div>
                <div className="min-h-4 flex-[3] lg:hidden" aria-hidden />
                <div
                    className="flex w-full max-w-[640px] flex-col gap-2 lg:max-w-[min(720px,calc(100dvh-220px-var(--extra-rows)))]"
                    style={{ '--extra-rows': `${(reviewIndex !== null ? 56 : 0) + (gameOverReason && onShowReport ? 48 : 0) + (calibration && !gameOverReason ? 52 : 0)}px` } as React.CSSProperties}
                >
                    {calibration && !gameOverReason && (
                        <div className="flex items-center gap-3 rounded-lg bg-secondary-container px-4 py-2.5 text-on-secondary-container">
                            <Icon name="psychology" size={22} />
                            <span className="flex-1 text-body-medium">{t('calibrationBanner')}</span>
                        </div>
                    )}
                    <GameHeader
                        difficulty={difficulty}
                        gameActive={gameActive}
                        onDifficultyChange={setDifficulty}
                        orientation={game.turn() === 'w' ? 'white' : 'black'}
                        isEngineReady={isReady}
                        engineToMove={game.turn() === engineColor && reviewIndex === null}
                    />

                    <div className="flex w-full items-stretch gap-2">
                        {/* Evaluation bar (player's perspective, player at the bottom) */}
                        <div
                            className="relative hidden w-2.5 shrink-0 overflow-hidden rounded-full bg-surface-container-highest lg:block"
                            title={winPct !== undefined ? `${winPct.toFixed(1)}%` : undefined}
                            aria-hidden
                        >
                            <div
                                className="absolute inset-x-0 bottom-0 rounded-full bg-primary transition-[height] duration-700 ease-[var(--ease-emphasized)]"
                                style={{
                                    height: `${Math.min(100, Math.max(0, winPct !== undefined ? winPct : 50))}%`,
                                    opacity: displayedEvaluation ? 1 : 0.3,
                                }}
                            />
                            <div className="absolute inset-x-0 top-1/2 h-px bg-outline/50" />
                        </div>

                        <div className="relative aspect-square min-w-0 flex-1 overflow-hidden rounded-lg shadow-elevation-1">
                            <ReactChessboard
                                options={{
                                    id: 'neurook-main-board',
                                    showAnimations: isVisible,
                                    position: displayFen,
                                    boardOrientation: playerColor === 'b' ? 'black' : 'white',
                                    onPieceDrop: handlePieceDrop,
                                    onPieceDrag: handlePieceDrag,
                                    squareStyles: optionSquares,
                                    darkSquareStyle: { backgroundColor: boardColors.dark },
                                    lightSquareStyle: { backgroundColor: boardColors.light },
                                    darkSquareNotationStyle: { color: boardColors.light, fontWeight: 600 },
                                    lightSquareNotationStyle: { color: boardColors.dark, fontWeight: 600 },
                                    arrows: boardArrows,
                                }}
                            />

                            {/* Promotion picker over the board */}
                            <Dialog
                                open={!!pendingPromotion}
                                contained
                                dismissible={false}
                                headline={t('choosePromotion') || 'Scegli Promozione'}
                                className="max-w-[340px]"
                            >
                                <div className="grid grid-cols-4 gap-2">
                                    {PROMOTION_PIECES.map(({ piece, unicode }) => (
                                        <button
                                            key={piece}
                                            type="button"
                                            onClick={() => handlePromotionSelect(piece)}
                                            className="state-layer flex aspect-square items-center justify-center rounded-lg bg-surface-container-highest text-5xl text-on-surface hover:bg-secondary-container"
                                        >
                                            {unicode[game.turn()]}
                                        </button>
                                    ))}
                                </div>
                            </Dialog>
                        </div>
                    </div>

                    <PlayerStrip
                        name={stats.playerName || t('guest')}
                        rating={stats.currentRating}
                        avatarId={stats.avatarId || 'king'}
                        avatarColor={stats.avatarColor || 'blue'}
                        playerColor={playerColor}
                        toMove={game.turn() === playerColor && reviewIndex === null}
                        gameActive={!gameOverReason}
                    />

                    {/* Review mode banner */}
                    {reviewIndex !== null && (
                        <div className="flex items-center gap-3 rounded-lg bg-warning-container py-2 pl-4 pr-2 text-on-warning-container animate-fade-in">
                            <Icon name="history" size={20} />
                            <span className="flex-1 text-label-large">
                                {t('reviewMode', 'Revisione')} · {t('move', 'Mossa')} {reviewIndex}/{positionHistory.length - 1}
                            </span>
                            <Button size="sm" icon="play_arrow" onClick={handleResumeFromHere} className="bg-on-warning-container text-warning-container">
                                {t('resumeFromHere', 'Riprendi da qui')}
                            </Button>
                        </div>
                    )}

                    {!!gameOverReason && onShowReport && (
                        <Button variant="tonal" icon="bar_chart" fullWidth onClick={() => onShowReport()}>
                            {t('gameReport') || 'Riepilogo Partita'}
                        </Button>
                    )}

                    {/* Board toolbar */}
                    <div className="flex w-full items-center gap-1 rounded-full bg-surface-container-high p-1.5">
                        {onExitGame && <IconButton icon="arrow_back" label={t('myGames')} onClick={onExitGame} className="max-lg:hidden" />}
                        <IconButton icon="restart_alt" label={t('newGame')} onClick={resetGame} />
                        <IconButton
                            icon="undo"
                            label={t('undo')}
                            onClick={handleUndo}
                            disabled={game.history().length === 0 || reviewIndex !== null}
                        />
                        <div className="mx-1 h-6 w-px bg-outline-variant" />
                        <IconButton
                            icon="chevron_left"
                            label={t('previousMove') || 'Mossa precedente'}
                            onClick={handlePreviousMove}
                            disabled={positionHistory.length <= 1 || reviewIndex === 0}
                        />
                        <IconButton
                            icon="chevron_right"
                            label={t('nextMove') || 'Mossa successiva'}
                            onClick={handleNextMove}
                            disabled={reviewIndex === null}
                        />
                        <div className="flex-1" />
                        {!showBestMove && !calibration && (
                            <IconButton
                                icon="lightbulb"
                                variant="tonal"
                                selected={showHint}
                                label={t('hint') || 'Suggerimento'}
                                onClick={() => setShowHint(true)}
                                disabled={!evaluation?.bestMove || game.turn() !== playerColor || !!gameOverReason || reviewIndex !== null || showHint}
                            />
                        )}
                        {showBestMove && (
                            <div
                                className={cn(
                                    'flex h-10 items-center gap-2 rounded-full bg-secondary-container pl-3 pr-4 text-label-large text-on-secondary-container',
                                    (!evaluation?.bestMove || reviewIndex !== null) && 'opacity-60',
                                )}
                                title={t('bestMove')}
                            >
                                <Icon name="lightbulb" size={18} filled />
                                <span className="hidden sm:inline">{t('bestMove')}:</span>
                                <span className="font-mono">{reviewIndex !== null ? '…' : (uciLineToSan(fen, evaluation?.bestMove, 1)[0] || '…')}</span>
                            </div>
                        )}
                    </div>
                </div>
                <div className="flex-1 lg:hidden" aria-hidden />
            </div>

            {renderSidePanel ? renderSidePanel({
                analysis: analysisPanel,
                theory: (
                    <TheoryPanel
                        explorer={explorer}
                        fen={fen}
                        playerColor={playerColor}
                        plies={game.history().length}
                        rating={stats.currentRating}
                        history={game.history()}
                        db={openingsDb}
                        engineBestUci={reviewIndex === null && game.turn() === playerColor ? evaluation?.bestMove : undefined}
                        previewUci={previewUci}
                        onPreview={setPreviewUci}
                    />
                ),
            }) : analysisPanel}

            {/* Game over dialog */}
            <Dialog
                open={!!gameOverReason && showGameOverDialog && isVisible}
                onClose={() => setShowGameOverDialog(false)}
                icon={winner === 'draw' ? 'balance' : playerWon ? 'trophy' : 'flag'}
                headline={gameOverTitle}
                supportingText={
                    winner && winner !== 'draw'
                        ? `${t('winner') || 'Vincitore'}: ${winner === 'white' ? (t('white') || 'Bianco') : (t('black') || 'Nero')}`
                        : winner === 'draw' ? (t('gameDrawn') || 'Partita patta') : undefined
                }
                className="max-w-[400px]"
                actions={<Button variant="text" onClick={() => setShowGameOverDialog(false)}>{t('close')}</Button>}
            >
                <div className="flex flex-col gap-2">
                    <Button icon="restart_alt" fullWidth onClick={resetGame}>{t('newGame')}</Button>
                    {onAnalyzeGame && !hasAnalyzed && (
                        <Button
                            variant="tonal"
                            icon="wand_stars"
                            fullWidth
                            onClick={() => {
                                onAnalyzeGame();
                                setHasAnalyzed(true);
                                setShowGameOverDialog(false);
                            }}
                        >
                            {t('analyzeGameButton')}
                        </Button>
                    )}
                    {onShowReport && (
                        <Button variant="outlined" icon="bar_chart" fullWidth onClick={() => { setShowGameOverDialog(false); onShowReport(); }}>
                            {t('viewReport') || 'Riepilogo'}
                        </Button>
                    )}
                </div>
            </Dialog>

            {/* New game confirmation */}
            <Dialog
                open={showNewGameConfirm && isVisible}
                onClose={() => setShowNewGameConfirm(false)}
                icon="warning"
                headline={t('newGameConfirm')}
                supportingText={t('discardGame')}
                className="max-w-[360px]"
                actions={
                    <>
                        <Button variant="text" onClick={() => setShowNewGameConfirm(false)}>{t('cancel')}</Button>
                        <Button variant="text" className="text-error" onClick={confirmResetGame}>{t('yes')}</Button>
                    </>
                }
            />
        </div>
    );
};
