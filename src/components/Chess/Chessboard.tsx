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
import { RefreshCw, RotateCcw, AlertTriangle, X, Sparkles } from 'lucide-react';
import { geminiService } from '@/lib/ai/gemini';
import type { EngineEvaluation } from '@/hooks/useStockfish';
import { audioService } from '@/lib/audio';
import { hapticsService } from '@/lib/haptics';

// Promotion piece options
const PROMOTION_PIECES: { piece: PieceSymbol; unicode: { w: string; b: string } }[] = [
    { piece: 'q', unicode: { w: '♕', b: '♛' } },
    { piece: 'r', unicode: { w: '♖', b: '♜' } },
    { piece: 'b', unicode: { w: '♗', b: '♝' } },
    { piece: 'n', unicode: { w: '♘', b: '♞' } },
];

interface ChessboardProps {
    onStateChange?: (fen: string, evaluation: EngineEvaluation | null) => void;
    onHistoryChange?: (history: string[]) => void;
    onGameEnd?: (result: 'win' | 'loss' | 'draw', difficulty: number, reason: string) => void;
    showBestMove?: boolean;
    onGameReset?: () => void;
    onAnalyzeGame?: () => void;
    // Session props for multi-game support
    initialFen?: string;
    initialPgn?: string;
    initialDifficulty?: number;
    onSaveState?: (fen: string, pgn: string, difficulty: number, isComplete: boolean, result?: 'win' | 'loss' | 'draw') => void;
}

interface PendingPromotion {
    from: Square;
    to: Square;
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
    onSaveState
}: ChessboardProps) => {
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

    // Promotion dialog state
    const [pendingPromotion, setPendingPromotion] = useState<PendingPromotion | null>(null);

    // New Game Confirmation state
    const [showNewGameConfirm, setShowNewGameConfirm] = useState(false);

    // Game over state
    const [gameOverReason, setGameOverReason] = useState<GameOverReason>(null);
    const [winner, setWinner] = useState<'white' | 'black' | 'draw' | null>(null);
    const [showGameOverDialog, setShowGameOverDialog] = useState(false);
    const [hasAnalyzed, setHasAnalyzed] = useState(false);

    // Check for game over after each move
    const checkGameOver = (g: Chess) => {
        if (g.isCheckmate()) {
            setGameOverReason('checkmate');
            setWinner(g.turn() === 'w' ? 'black' : 'white');
            setShowGameOverDialog(true);
            audioService.play('notify');
            hapticsService.vibrateNotify();
            const winnerColor = g.turn() === 'w' ? 'black' : 'white';
             const result = winnerColor === 'white' ? 'win' : 'loss';
            onGameEnd?.(result, difficulty, 'Checkmate');
        } else if (g.isStalemate()) {
            setGameOverReason('stalemate');
            setWinner('draw');
            setShowGameOverDialog(true);
            audioService.play('notify');
            hapticsService.vibrateNotify();
            onGameEnd?.('draw', difficulty, 'Stalemate');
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
            onGameEnd?.('draw', difficulty, reason);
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

    // Init Gemini if Env key is present
    useEffect(() => {
        const envKey = import.meta.env.VITE_GEMINI_API_KEY;
        if (envKey) {
            console.log("Chessboard: Initializing Gemini with Env Key");
            geminiService.init(envKey);
        }
    }, []);

    // Unified Engine Configuration and Search
    useEffect(() => {
        if (isReady) {
            // Determine settings based on whose turn it is
            // If it's White's turn (Player), we want accurate analysis -> Max Strength
            // If it's Black's turn (Bot), we want the Bot to play at the selected difficulty
            // Note: If difficulty is MAX (24), then it's always Max Strength.
            // Force Max Strength for analysis
            if (game.turn() === 'w' && difficulty !== 24) {
                sendCommand('setoption name UCI_LimitStrength value false');
                sendCommand('setoption name Skill Level value 20');
            } else {
                // Apply User Selected Difficulty (or Max if user selected Max)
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
            go({ depth: 15 });
        }
    }, [fen, difficulty, isReady, setPosition, go, setSkillLevel, sendCommand, game]);

    // Notify parent of state changes
    useEffect(() => {
        onStateChange?.(fen, evaluation);
    }, [fen, evaluation, onStateChange]);

    // Engine plays automatically when it's black's turn
    useEffect(() => {
        // Only act if:
        // 1. Engine is ready
        // 2. It's black's turn (game.turn() === 'b')
        // 3. We have a bestMove from the engine
        // 4. This bestMove hasn't been played yet (avoid double moves)
        if (isReady &&
            game.turn() === 'b' &&
            evaluation?.bestMove &&
            evaluation.bestMove !== lastEngineMoveRef.current) {

            const bestMove = evaluation.bestMove;
            const from = bestMove.substring(0, 2);
            const to = bestMove.substring(2, 4);

            // Verify this is actually a move for a black piece
            const pieceAtFrom = game.get(from as any);
            if (!pieceAtFrom || pieceAtFrom.color !== 'b') {
                console.log('Engine bestMove is not for black piece, waiting for new analysis...', bestMove);
                return;
            }

            console.log('Engine playing:', bestMove);
            window.ipcRenderer?.send('log', `Engine playing: ${bestMove}`);

            lastEngineMoveRef.current = bestMove;
            const promotion = bestMove.length > 4 ? bestMove[4] : undefined;

            // Small delay to make the move visible
            setTimeout(() => {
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
                        checkGameOver(gameCopy);
                    } else {
                        console.error('Engine move failed:', bestMove);
                        // Fallback if PGN fails for some reason (shouldn't happen if game is valid)
                        const fallbackGame = new Chess(game.fen());
                        fallbackGame.move({ from, to, promotion });
                        setGame(fallbackGame);
                        setFen(fallbackGame.fen());
                        checkGameOver(fallbackGame);
                    }
                } catch (e) {
                    console.error('Engine move error:', e);
                }
            }, 300);
        }
    }, [evaluation?.bestMove, game, isReady]);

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
        setOptionSquares({});
        setGameOverReason(null);
        setWinner(null);
        setPendingPromotion(null);
        setHasAnalyzed(false);
        lastEngineMoveRef.current = null;
        setShowNewGameConfirm(false);
        setShowGameOverDialog(false);
        onGameReset?.();
    };

    // Handle promotion piece selection
    const handlePromotionSelect = (piece: PieceSymbol) => {
        if (!pendingPromotion) return;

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

        if (move1 && move1.color === 'b' && gameCopy.history().length > 0) {
            gameCopy.undo();
        }

        setGame(gameCopy);
        setFen(gameCopy.fen());
        setGameOverReason(null);
        setWinner(null);
        setOptionSquares({});
        lastEngineMoveRef.current = null;
        setShowGameOverDialog(false);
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
                            position: fen,
                            onPieceDrop: ({ sourceSquare, targetSquare }: { sourceSquare: string; targetSquare: string | null }) => {
                                console.log('Drop:', sourceSquare, '->', targetSquare);
                                window.ipcRenderer?.send('log', `Drop: ${sourceSquare} -> ${targetSquare}`);

                                if (!targetSquare || gameOverReason) {
                                    console.log('Drop cancelled - no target square or game over');
                                    return false;
                                }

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
                                    checkGameOver(gameCopy);
                                    return true;
                                } catch (e) {
                                    console.error('Move Error:', e);
                                    setOptionSquares({});
                                    return false;
                                }
                            },
                            onPieceDrag: ({ piece, square }: { piece: any; square: string | null }) => {
                                console.log('Drag Start:', square, piece);
                                if (!square) return;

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
                            arrows: (showBestMove && evaluation?.bestMove) ? [{
                                startSquare: evaluation.bestMove.substring(0, 2),
                                endSquare: evaluation.bestMove.substring(2, 4),
                                color: 'rgba(255, 170, 0, 0.8)'
                            }] : [],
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
                            <Button onClick={resetGame} size="lg" className="mt-4">
                                <RefreshCw className="mr-2 h-5 w-5" /> {t('newGame')}
                            </Button>
                            {onAnalyzeGame && !hasAnalyzed && (
                                <Button onClick={() => {
                                    onAnalyzeGame();
                                    setHasAnalyzed(true);
                                }} size="lg" variant="secondary" className="mt-2">
                                    <Sparkles className="mr-2 h-5 w-5" /> {t('analyzeGameButton')}
                                </Button>
                            )}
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



                <div className="flex gap-2 w-full">
                    <Button onClick={resetGame} variant="outline" className="flex-1" title={t('newGame')}>
                        <RefreshCw className="mr-2 h-4 w-4" />
                    </Button>
                    <Button onClick={handleUndo} variant="outline" className="flex-1" title={t('undo')} disabled={game.history().length === 0}>
                        <RotateCcw className="mr-2 h-4 w-4" />
                    </Button>
                    {showBestMove && (
                        <Button variant="secondary" className="flex-[2]" disabled={!evaluation?.bestMove}>
                            {t('bestMove')}: {evaluation?.bestMove || '...'}
                        </Button>
                    )}
                </div>
            </div >
            <AnalysisPanel
                evaluation={evaluation}
                fen={fen}
                lastMove={[...game.history({ verbose: true })].reverse().find(m => m.color === 'w')?.san || null}
                showBestMove={showBestMove}
            />
        </div >
    );
};
