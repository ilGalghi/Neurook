import { useState, useEffect, useRef } from 'react';
import { Chess } from 'chess.js';
import type { Square, PieceSymbol } from 'chess.js';
import { Chessboard as ReactChessboardBase } from 'react-chessboard';
const ReactChessboard = ReactChessboardBase as any;
import { useStockfish } from '@/hooks/useStockfish';
import { Button } from '@/components/ui/button';
import { AnalysisPanel } from './AnalysisPanel';
import { GameHeader } from './GameHeader';
import { useTranslation } from 'react-i18next';
import { RefreshCw, RotateCcw, AlertTriangle, X, Sparkles, ChevronLeft, ChevronRight, Lightbulb, BarChart2, Play } from 'lucide-react';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';
import { DEFAULT_HINT_STRENGTH, getHintStrengthLevel } from '@/lib/chess/hintStrength';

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
    annotation?: '??' | '?' | '?!' | '!?' | '!' | '!!';
    annotationDelta?: number;
    bestMove?: string;
    bestMoveSan?: string;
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
}: ChessboardProps) => {
    const engineColor = playerColor === 'w' ? 'b' : 'w';
    const { t } = useTranslation();
    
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
    
    const { isReady, evaluation, setPosition, go, setSkillLevel, sendCommand, stop } = useStockfish();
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
    const moveDataRef = useRef<Array<{ cp: number; mate?: number; bestMove?: string }>>([]);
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

    // Capture eval and bestMove at each position for game report
    useEffect(() => {
        if (!evaluation?.bestMove || reviewIndexRef.current !== null || gameOverRef.current) return;
        const posIdx = gameRef.current.history().length;
        const isWhiteTurn = gameRef.current.turn() === 'w';
        const whiteCp = isWhiteTurn ? (evaluation.cp ?? 0) : -(evaluation.cp ?? 0);
        const whiteMate = evaluation.mate !== undefined ? (isWhiteTurn ? evaluation.mate : -evaluation.mate) : undefined;
        moveDataRef.current[posIdx] = {
            cp: whiteCp,
            mate: whiteMate,
            bestMove: evaluation.bestMove,
        };
    // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [evaluation?.bestMove]);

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
            } catch (e) {}
            return history;
        }
        return [initialFen ?? new Chess().fen()];
    });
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
            result === 'win' ? hapticsService.vibrateSuccess() : hapticsService.vibrateNotify();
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
            const result = gameOverReason ? 
                (winner === 'white' ? 'win' : winner === 'black' ? 'loss' : 'draw') 
                : undefined;
            onSaveState(fen, game.pgn(), difficulty, isComplete, result);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [fen, gameOverReason]);


    // Unified Engine Configuration and Search
    useEffect(() => {
        if (isReady) {
            let searchDepth = 15;

            if (game.turn() === playerColor) {
                // Player's turn: configure analysis strength based on hintStrength setting
                const level = getHintStrengthLevel(hintStrength);

                if (hintStrength === 0) {
                    // Auto: mirror the opponent's configured difficulty
                    if (difficulty === 24) {
                        sendCommand('setoption name UCI_LimitStrength value false');
                        sendCommand('setoption name Skill Level value 20');
                    } else {
                        const elo = 800 + (difficulty / 20) * (2500 - 800);
                        sendCommand('setoption name UCI_LimitStrength value true');
                        sendCommand(`setoption name UCI_Elo value ${Math.floor(elo)}`);
                        sendCommand(`setoption name Skill Level value ${difficulty}`);
                    }
                    searchDepth = 15;
                } else if (level.elo !== null) {
                    // Fixed ELO-limited level
                    sendCommand('setoption name UCI_LimitStrength value true');
                    sendCommand(`setoption name UCI_Elo value ${level.elo}`);
                    sendCommand(`setoption name Skill Level value ${level.skillLevel}`);
                    searchDepth = level.depth;
                } else {
                    // Max strength (no limit)
                    sendCommand('setoption name UCI_LimitStrength value false');
                    sendCommand('setoption name Skill Level value 20');
                    searchDepth = level.depth;
                }
            } else {
                // Bot's turn: apply the user-selected opponent difficulty
                setSkillLevel(difficulty === 24 ? 20 : difficulty);
                if (difficulty === 24) {
                    sendCommand('setoption name UCI_LimitStrength value false');
                } else {
                    const elo = 800 + (difficulty / 20) * (2500 - 800);
                    sendCommand('setoption name UCI_LimitStrength value true');
                    sendCommand(`setoption name UCI_Elo value ${Math.floor(elo)}`);
                }
            }

            setPosition(fen);
            go({ depth: searchDepth });
        }
    }, [fen, difficulty, hintStrength, isReady, setPosition, go, setSkillLevel, sendCommand, game]);

    // Notify parent of state changes
    useEffect(() => {
        onStateChange?.(fen, evaluation);
    }, [fen, evaluation, onStateChange]);

    // Move annotation detection (blunder/mistake/good/brilliant)
    // Fires when Stockfish delivers its final evaluation (bestmove) after the player's move.
    useEffect(() => {
        if (!annotationsEnabled) { annotationPendingRef.current = false; return; }
        if (!annotationPendingRef.current) return;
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

        let annotation: '??' | '?' | '?!' | '!?' | '!' | '!!' | null = null;
        if (delta <= -250)       annotation = '??';
        else if (delta <= -150)  annotation = '?';
        else if (delta <= -100)  annotation = '?!';
        else if (delta >= 250)   annotation = '!!';
        else if (delta >= 150)   annotation = '!';
        else if (delta >= 100)   annotation = '!?';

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
                setPosition(gameRef.current.fen());
                const level = getHintStrengthLevel(hintStrength);
                go({ depth: level.depth });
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
                } catch {}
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
                annotation: annotData?.annotation,
                annotationDelta: annotData?.delta,
                bestMove,
                bestMoveSan,
            });
            tempGame.move(move.san);
        });
        return result;
    };

    return (
        <div className="flex flex-col xl:flex-row gap-4 items-center xl:items-start w-full">
            <div className="flex flex-col gap-4 items-center justify-center relative w-full max-w-[600px]">
                <GameHeader 
                    difficulty={difficulty}
                    gameActive={game.history().length > 0 && !gameOverReason}
                    onDifficultyChange={setDifficulty}
                    orientation={game.turn() === 'w' ? 'white' : 'black'}
                    isEngineReady={isReady}
                />

                <div className="w-full aspect-square">
                    <ReactChessboard
                        options={{
                            position: reviewIndex !== null ? positionHistory[reviewIndex] : fen,
                            boardOrientation: playerColor === 'b' ? 'black' : 'white',
                            onPieceDrop: ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) => {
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
                                        [sourceSquare]: { background: 'rgba(0, 100, 255, 0.35)' },
                                        [targetSquare]: { background: 'rgba(0, 100, 255, 0.35)' },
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
                            },
                            onPieceDrag: ({ square }: { piece: any; square: string | null }) => {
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
                                        [square]: { background: 'rgba(0, 100, 255, 0.25)' },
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
                                                ? 'radial-gradient(circle, rgba(0,0,0,.1) 85%, transparent 85%)'
                                                : 'radial-gradient(circle, rgba(0,0,0,.1) 25%, transparent 25%)',
                                        borderRadius: '50%',
                                    };
                                });
                                newSquares[square] = {
                                    background: 'rgba(255, 255, 0, 0.4)',
                                };
                                setOptionSquares(newSquares);
                            },
                            squareStyles: optionSquares,
                            darkSquareStyle: { backgroundColor: '#779954' },
                            lightSquareStyle: { backgroundColor: '#e9edcc' },
                            arrows: (() => {
                                const arrs: any[] = [];
                                if (reviewIndex === null) {
                                    if ((showBestMove || showHint) && evaluation?.bestMove) {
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
                            })(),
                        }}
                    />
                </div>

                {/* Promotion Dialog Overlay */}
                {pendingPromotion && (
                    <div className="absolute inset-0 bg-black/60 flex items-center justify-center z-50 rounded-lg">
                        <div className="bg-card border rounded-lg p-6 shadow-xl">
                            <h3 className="text-lg font-bold mb-4 text-center">{t('choosePromotion') || 'Scegli Promozione'}</h3>
                            <div className="flex gap-4">
                                {PROMOTION_PIECES.map(({ piece, unicode }) => (
                                    <button
                                        key={piece}
                                        onClick={() => handlePromotionSelect(piece)}
                                        className="w-16 h-16 text-5xl bg-muted hover:bg-primary/20 rounded-lg transition-colors flex items-center justify-center border-2 border-transparent hover:border-primary"
                                    >
                                        {unicode[game.turn()]}
                                    </button>
                                ))}
                            </div>
                        </div>
                    </div>
                )}

                {/* Game Over Overlay */}
                {gameOverReason && showGameOverDialog && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50 rounded-lg">
                        <div className="bg-card border rounded-lg p-8 shadow-xl text-center relative">
                            <Button 
                                variant="ghost" 
                                size="icon" 
                                className="absolute top-2 right-2 hover:bg-muted"
                                onClick={() => setShowGameOverDialog(false)}
                            >
                                <X className="h-4 w-4" />
                            </Button>
                            <h2 className="text-3xl font-bold mb-2">
                                {gameOverReason === 'checkmate' && (t('checkmate') || 'Scacco Matto!')}
                                {gameOverReason === 'stalemate' && (t('stalemate') || 'Stallo!')}
                                {gameOverReason === 'draw' && (t('draw') || 'Patta!')}
                                {gameOverReason === 'threefold' && (t('threefoldRepetition') || 'Patta per triplice ripetizione!')}
                                {gameOverReason === 'insufficient' && (t('insufficientMaterial') || 'Patta per materiale insufficiente!')}
                            </h2>
                            {winner && winner !== 'draw' && (
                                <p className="text-xl mb-6 text-muted-foreground">
                                    {t('winner') || 'Vincitore'}: {winner === 'white' ? (t('white') || 'Bianco') : (t('black') || 'Nero')}
                                </p>
                            )}
                            {winner === 'draw' && (
                                <p className="text-xl mb-6 text-muted-foreground">
                                    {t('gameDrawn') || 'Partita patta'}
                                </p>
                            )}
                            <div className="flex flex-col gap-3 mt-6 w-full">
                                <Button onClick={resetGame} size="lg" className="w-full">
                                    <RefreshCw className="mr-2 h-5 w-5" /> {t('newGame')}
                                </Button>
                                {onAnalyzeGame && !hasAnalyzed && (
                                    <Button onClick={() => {
                                        onAnalyzeGame();
                                        setHasAnalyzed(true);
                                    }} size="lg" variant="secondary" className="w-full">
                                        <Sparkles className="mr-2 h-5 w-5" /> {t('analyzeGameButton')}
                                    </Button>
                                )}
                                {onShowReport && (
                                    <Button onClick={() => { setShowGameOverDialog(false); onShowReport(); }} size="lg" variant="outline" className="w-full">
                                        <BarChart2 className="mr-2 h-5 w-5" /> {t('viewReport') || 'Riepilogo'}
                                    </Button>
                                )}
                            </div>
                        </div>
                    </div>
                )}

                {/* New Game Confirmation Overlay */}
                {showNewGameConfirm && (
                    <div className="absolute inset-0 bg-black/70 flex items-center justify-center z-50 rounded-lg">
                        <div className="bg-card border rounded-lg p-8 shadow-xl text-center max-w-sm mx-4">
                            <AlertTriangle className="h-12 w-12 text-yellow-500 mx-auto mb-4" />
                            <h3 className="text-xl font-bold mb-6">
                                {t('newGameConfirm')}
                            </h3>
                            <div className="flex gap-4 justify-center">
                                <Button onClick={() => setShowNewGameConfirm(false)} variant="outline">
                                    {t('cancel')}
                                </Button>
                                <Button onClick={confirmResetGame} variant="destructive">
                                    {t('yes')}
                                </Button>
                            </div>
                        </div>
                    </div>
                )}



                {!!gameOverReason && onShowReport && (
                    <div className="w-full flex mb-2">
                        <Button onClick={() => onShowReport()} variant="secondary" className="w-full">
                            <BarChart2 className="mr-2 h-4 w-4" /> {t('gameReport') || 'Riepilogo Partita'}
                        </Button>
                    </div>
                )}
                {reviewIndex !== null && (
                    <div className="flex flex-col items-center gap-2 w-full">
                        <div className="flex items-center justify-center gap-2 w-full text-sm text-muted-foreground bg-muted/50 rounded-md py-1 px-3">
                            <span className="font-medium text-amber-500">
                                {t('reviewMode', 'Revisione')} — {t('move', 'Mossa')} {reviewIndex}/{positionHistory.length - 1}
                            </span>
                        </div>
                        <Button 
                            variant="default"
                            className="w-full bg-amber-500 hover:bg-amber-600 text-white border-0"
                            onClick={() => {
                                const gameCopy = new Chess();
                                const history = game.history();
                                for(let i = 0; i < reviewIndex; i++) {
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
                            }}
                        >
                            <Play className="mr-2 h-4 w-4" /> {t('resumeFromHere', 'Riprendi da qui')}
                        </Button>
                    </div>
                )}
                <div className="flex gap-2 w-full">
                    <Button onClick={resetGame} variant="outline" className="flex-1" title={t('newGame')}>
                        <RefreshCw className="h-4 w-4" />
                    </Button>
                    <Button onClick={handleUndo} variant="outline" className="flex-1" title={t('undo')} disabled={game.history().length === 0 || reviewIndex !== null}>
                        <RotateCcw className="h-4 w-4" />
                    </Button>
                    <Button
                        onClick={handlePreviousMove}
                        variant="outline"
                        className="flex-1"
                        title={t('previousMove') || 'Mossa precedente'}
                        disabled={positionHistory.length <= 1 || reviewIndex === 0}
                    >
                        <ChevronLeft className="h-4 w-4" />
                    </Button>
                    <Button
                        onClick={handleNextMove}
                        variant="outline"
                        className="flex-1"
                        title={t('nextMove') || 'Mossa successiva'}
                        disabled={reviewIndex === null}
                    >
                        <ChevronRight className="h-4 w-4" />
                    </Button>
                    {!showBestMove && (
                        <Button
                            onClick={() => setShowHint(true)}
                            variant={showHint ? 'default' : 'outline'}
                            className="flex-1"
                            title={t('hint') || 'Suggerimento'}
                            disabled={!evaluation?.bestMove || game.turn() !== playerColor || !!gameOverReason || reviewIndex !== null || showHint}
                        >
                            <Lightbulb className="h-4 w-4" />
                        </Button>
                    )}
                    {showBestMove && (
                        <Button variant="secondary" className="flex-[2]" disabled={!evaluation?.bestMove || reviewIndex !== null}>
                            {t('bestMove')}: {reviewIndex !== null ? '...' : (evaluation?.bestMove || '...')}
                        </Button>
                    )}
                </div>
            </div >
            {(() => {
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

                return (
                    <AnalysisPanel
                        evaluation={displayedEvaluation}
                        fen={displayFen}
                        lastMove={[...game.history({ verbose: true })].reverse().find(m => m.color === playerColor)?.san || null}
                        showBestMove={showBestMove}
                        playerColor={playerColor}
                        isReviewMode={reviewIndex !== null}
                    />
                );
            })()}
        </div >
    );
};
