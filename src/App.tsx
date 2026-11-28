import { Chessboard } from '@/components/Chess/Chessboard'
import { GameReport } from '@/components/Chess/GameReport'
import type { MoveReportData } from '@/components/Chess/Chessboard'
import { ChatInterface, AI_GREETING } from '@/components/AI/ChatInterface'
import { SettingsPage } from '@/components/Settings/SettingsPage'
import { ProfilePage } from '@/components/Profile/ProfilePage'
import { HomePage } from '@/components/Home/HomePage'
import { OnboardingScreen } from '@/components/Onboarding/OnboardingScreen'
import { HelpDialog } from '@/components/HelpDialog'
import { NewGameDialog } from '@/components/Home/NewGameDialog'
import { useTranslation } from 'react-i18next'
import { useState, useEffect, useMemo, useRef, type ReactNode } from 'react'
import { usePlayerStats } from '@/hooks/usePlayerStats'
import { useGameSessions } from '@/hooks/useGameSessions'
import { storageService } from '@/lib/storage'
import type { OpeningLine } from '@/lib/chess/openingExplorer'
import { aiErrorMessage } from '@/lib/ai/errors'
import { ErrorBoundary } from '@/components/ErrorBoundary'
import { PlayLobby } from '@/components/Play/PlayLobby'
import { installAndroidBackButton } from '@/lib/backHandler'
import { onNotify } from '@/lib/notify'
import { DEFAULT_HINT_STRENGTH } from '@/lib/chess/hintStrength'
import type { ChatMessage } from '@/components/AI/ChatInterface'
import { geminiService } from '@/lib/ai/gemini'
import { hapticsService } from '@/lib/haptics'
import { buildPgn } from '@/lib/exportPgn'
import { PgnActions } from '@/components/PgnActions'
import {
  Button,
  CircularProgress,
  Dialog,
  Fab,
  NavigationBar,
  NavigationRail,
  Snackbar,
  Tabs,
  type NavDestination,
  type SnackbarTone,
} from '@/components/m3'
import { useMediaQuery } from '@/hooks/useMediaQuery'
import { cn } from '@/lib/utils'
import { localOpeningName } from '@/lib/chess/openingNames'
import { CALIBRATION_DIFFICULTY, difficultyForRating, estimateElo, type EloEstimate } from '@/lib/chess/eloEstimate'
import { dueEntries, type RepertoireEntry } from '@/lib/chess/repertoire'
import { RepertoireTrainer } from '@/components/Repertoire/RepertoireTrainer'
import { ReviewPrompt } from '@/components/ReviewPrompt'
import { AgeDialog } from '@/components/AgeGate/AgeDialog'
import { useAgeDeclared, useAiAllowed } from '@/lib/age'

type View = 'home' | 'chess' | 'profile' | 'settings';
type GameTab = 'analysis' | 'theory' | 'tutor' | 'moves';

const initialChat = (): ChatMessage[] => [{ role: 'ai', content: AI_GREETING }];

function App() {
  const { t, i18n } = useTranslation();
  const [view, setView] = useState<View>('home');
  const [showBestMove, setShowBestMove] = useState(true);
  const [hintStrength, setHintStrength] = useState(DEFAULT_HINT_STRENGTH);
  const [annotationsEnabled, setAnnotationsEnabled] = useState(true);
  const [annotationMode, setAnnotationMode] = useState<'all' | 'standard' | 'serious'>('all');
  const [showHelp, setShowHelp] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [newGameDifficulty, setNewGameDifficulty] = useState(5);
  const [gameTab, setGameTab] = useState<GameTab>('analysis');
  const isWide = useMediaQuery('(min-width: 768px)');
  const { recordGameResult, stats, isLoaded: isStatsLoaded, setDefaultDifficulty, recordRepertoireReview } = usePlayerStats();
  const [calibrationResult, setCalibrationResult] = useState<EloEstimate | null>(null);
  // Installs that finished onboarding before the age screen existed are asked once (see lib/age)
  const ageDeclared = useAgeDeclared();
  const aiAllowed = useAiAllowed();
  const [repertoireQueue, setRepertoireQueue] = useState<RepertoireEntry[] | null>(null);

  // Apply default difficulty from onboarding once stats are loaded
  useEffect(() => {
    if (isStatsLoaded && stats.defaultDifficulty !== undefined) {
      setNewGameDifficulty(stats.defaultDifficulty);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [isStatsLoaded]);

  // Init Gemini from user-saved key on startup
  useEffect(() => {
    const key = localStorage.getItem('GEMINI_API_KEY');
    if (key) {
      geminiService.init(
        key,
        localStorage.getItem('GEMINI_DEFAULT_MODEL') || undefined,
        localStorage.getItem('GEMINI_ANALYSIS_MODEL') || undefined,
      );
    }
  }, []);
  const { currentSessionId, createSession, updateSession, setCurrentSession, getSession, isLoaded: isSessionsLoaded } = useGameSessions();

  // Global Haptic Feedback for Clicks (not scrolls/touches)
  useEffect(() => {
    const handleClick = (e: MouseEvent) => {
        // Only vibrate on actual clicks of interactive elements
        const target = e.target as HTMLElement;
        const interactive = target.closest('button, a, input, select, [role="button"], .interactive');

        if (interactive) {
            hapticsService.vibrateTouch();
        }
    };

    window.addEventListener('click', handleClick);
    return () => {
        window.removeEventListener('click', handleClick);
    };
  }, []);

  // Android back button: dialogs first (see useBackHandler), then back to Home, then exit.
  const viewRef = useRef(view);
  useEffect(() => { viewRef.current = view; }, [view]);
  useEffect(() => {
    let cleanup: (() => void) | undefined;
    installAndroidBackButton(async () => {
      if (viewRef.current !== 'home') {
        setView('home');
      } else {
        const { App: CapApp } = await import('@capacitor/app');
        CapApp.minimizeApp().catch(() => CapApp.exitApp());
      }
    }).then(c => { cleanup = c; });
    return () => cleanup?.();
  }, []);

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>(initialChat);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // Each game has its own tutor conversation and status
  useEffect(() => {
    setChatMessages(initialChat());
    setGameStatus({ isOver: false, winner: null, reason: null });
    setCurrentOpening(null);
    setShowGameReport(false);
    // A finished game keeps its report available when reopened
    const session = currentSessionId ? getSession(currentSessionId) : undefined;
    if (session?.isComplete && session.reportData?.length) {
      setGameReportData(session.reportData as MoveReportData[]);
      setGameReportResult(session.result ?? 'draw');
      setGameReportAccuracy(null);
    } else {
      setGameReportData(null);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentSessionId]);

  // Snackbar State
  const [toastMessage, setToastMessage] = useState('');
  const [toastVariant, setToastVariant] = useState<SnackbarTone>('default');
  const [showToast, setShowToast] = useState(false);

  const showSnackbar = (message: string, tone: SnackbarTone = 'default') => {
    setToastMessage(message);
    setToastVariant(tone);
    setShowToast(true);
  };

  // Messages from anywhere in the app (e.g. "PGN copied")
  useEffect(() => onNotify(({ message, tone }) => showSnackbar(message, tone)), []);

  // Saved settings are applied first; only then are changes written back
  const [settingsLoaded, setSettingsLoaded] = useState(false);
  useEffect(() => {
    (async () => {
      const [savedStrength, savedEnabled, savedMode] = await Promise.all([
        storageService.get<number>('hint_strength'),
        storageService.get<boolean>('annotations_enabled'),
        storageService.get<'all' | 'standard' | 'serious'>('annotation_mode'),
      ]);
      if (typeof savedStrength === 'number') setHintStrength(savedStrength);
      if (typeof savedEnabled === 'boolean') setAnnotationsEnabled(savedEnabled);
      if (savedMode) setAnnotationMode(savedMode);
      setSettingsLoaded(true);
    })();
  }, []);

  useEffect(() => {
    if (!settingsLoaded) return;
    storageService.set('hint_strength', hintStrength);
    storageService.set('annotations_enabled', annotationsEnabled);
    storageService.set('annotation_mode', annotationMode);
  }, [hintStrength, annotationsEnabled, annotationMode, settingsLoaded]);

  // Game Report state
  const [gameReportData, setGameReportData] = useState<MoveReportData[] | null>(null);
  const [showGameReport, setShowGameReport] = useState(false);
  const [gameReportResult, setGameReportResult] = useState<'win' | 'loss' | 'draw'>('draw');
  const [gameReportAccuracy, setGameReportAccuracy] = useState<number | null>(null);

  // Shared game state for AI context
  const [currentFen, setCurrentFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const [currentEval, setCurrentEval] = useState<any>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [currentOpening, setCurrentOpening] = useState<OpeningLine | null>(null);
  const [gameStatus, setGameStatus] = useState<{ isOver: boolean, winner: string | null, reason: string | null }>({
    isOver: false,
    winner: null,
    reason: null
  });

  // Format moves as PGN
  const formatPGN = (moves: string[]): string => {
    if (moves.length === 0) return t('noMoves') || 'Nessuna mossa';

    let pgn = '';
    for (let i = 0; i < moves.length; i++) {
      if (i % 2 === 0) {
        pgn += `${Math.floor(i / 2) + 1}. `;
      }
      pgn += moves[i] + ' ';
    }
    return pgn.trim();
  };

  // Opening detection: announce a named opening when a move completes its line
  const handleOpeningChange = (opening: OpeningLine | null, exactMatch: boolean) => {
    setCurrentOpening(opening);
    if (!opening || !exactMatch) return;
    const isWhite = opening.moves.length % 2 !== 0;
    const side = isWhite ? (t('white') || 'White') : (t('black') || 'Black');
    const dot = isWhite ? '⚪' : '⚫';
    showSnackbar(`${dot} ${side}: ${localOpeningName(opening.name)}`);
    setChatMessages(prev => [...prev, { role: 'ai', content: `📖 ${dot} **${side}**: ${localOpeningName(opening.name)} (${opening.eco})` }]);
  };

  const chatContext = () => ({
    fen: currentFen,
    pgn: moveHistory.length ? formatPGN(moveHistory) : '',
    evalData: currentEval,
    playerColor: currentSessionPlayerColor,
    language: i18n.language,
    history: chatMessages,
    openingName: currentOpening?.name,
    gameStatus: gameStatus.isOver ? gameStatus : undefined,
  });

  // Handle Chat Message
  const handleSendMessage = async (input: string) => {
      setChatMessages(prev => [...prev, { role: 'user', content: input }]);
      setIsAiThinking(true);

      try {
          const response = await geminiService.chat(input, chatContext());
          setChatMessages(prev => [...prev, { role: 'ai', content: response, generated: true }]);
      } catch (error) {
          setChatMessages(prev => [...prev, { role: 'ai', content: `⚠️ ${aiErrorMessage(error, t)}` }]);
      } finally {
          setIsAiThinking(false);
      }
  };

  const destinations: NavDestination<View>[] = useMemo(() => [
    { value: 'home', label: t('home'), icon: 'home' },
    { value: 'chess', label: t('play'), icon: 'chess_knight' },
    { value: 'profile', label: t('profile'), icon: 'person' },
    { value: 'settings', label: t('settings'), icon: 'settings' },
  ], [t]);

  // Show loading while stats are being loaded
  if (!isStatsLoaded || !isSessionsLoaded) {
    return (
      <div className="flex h-dvh w-screen items-center justify-center bg-surface text-primary">
        <CircularProgress size={48} />
      </div>
    );
  }

  // Show onboarding for first-time users
  if (!stats.hasCompletedOnboarding) {
    return (
      <OnboardingScreen
        onComplete={({ calibrate }) => {
          if (calibrate) {
            createSession(CALIBRATION_DIFFICULTY, 'w', { calibration: true });
            setGameTab('analysis');
            setView('chess');
          } else {
            setView('home');
          }
        }}
      />
    );
  }

  // Get current session data for Chessboard
  const currentSession = currentSessionId ? getSession(currentSessionId) : null;
  const currentSessionPlayerColor: 'w' | 'b' = currentSession?.playerColor ?? 'w';

  // Handle new game creation
  const handleNewGame = () => {
    setShowColorPicker(true);
  };

  const handleColorSelect = (color: 'w' | 'b') => {
    createSession(newGameDifficulty, color);
    setShowColorPicker(false);
    setGameTab('analysis');
    setView('chess');
  };

  // "Guess my ELO": first game at a mid level, the rating is estimated at the end
  const handleStartCalibration = () => {
    createSession(CALIBRATION_DIFFICULTY, 'w', { calibration: true });
    setGameTab('analysis');
    setView('chess');
  };

  /** Opens the repertoire trainer: due openings, or the given ones (e.g. "review now"). */
  const handleReviewRepertoire = (entries?: RepertoireEntry[]) => {
    const queue = entries ?? dueEntries(stats.repertoire);
    if (queue.length) setRepertoireQueue(queue);
  };

  // Handle resuming a game
  const handleResumeGame = (sessionId: string) => {
    setCurrentSession(sessionId);
    setView('chess');
  };

  const handleNavigate = (v: View) => {
    if (v === view) {
      document.getElementById(`${v}-container`)?.scrollTo({ top: 0, behavior: 'smooth' });
    } else {
      setView(v);
    }
  };

  // Handle saving game state
  const handleSaveState = (fen: string, pgn: string, difficulty: number, isComplete: boolean, result?: 'win' | 'loss' | 'draw') => {
    if (currentSessionId) {
      updateSession(currentSessionId, {
        fen,
        pgn,
        difficulty,
        isComplete,
        result
      });
    }
  };

  const handleAnalyzeGame = async () => {
    setView('chess');
    setGameTab('tutor');

    // Prepare the analysis request
    const question = t('analyzeGameQuestion');

    // Scroll to AI Tutor
    setTimeout(() => {
        document.getElementById('ai-tutor-container')?.scrollIntoView({ behavior: 'smooth' });
    }, 100);

    // Send to chat
    setChatMessages(prev => [...prev, { role: 'user', content: question }]);
    setIsAiThinking(true);

    try {
        // We use a specific prompt for full game analysis
        const prompt = `
        ${question}

        Game Summary:
        Result: ${gameStatus.winner ? (gameStatus.winner === 'white' ? 'White won' : 'Black won') : 'Draw'} (${gameStatus.reason})
        Moves (PGN): ${formatPGN(moveHistory)}
        Final FEN: ${currentFen}

        Provide a concise summary analysis. Focus on 2-3 critical turning points.
        `;

        const response = await geminiService.chat(prompt, chatContext());

        setChatMessages(prev => [...prev, { role: 'ai', content: response, generated: true }]);
    } catch (error) {
        setChatMessages(prev => [...prev, { role: 'ai', content: `⚠️ ${aiErrorMessage(error, t)}` }]);
    } finally {
        setIsAiThinking(false);
    }
  };

  const handleMoveAnnotation = (
    annotation: '??' | '?' | '?!' | '!?' | '!' | '!!',
    moveSan: string,
    evalDeltaCp: number
  ) => {
    const pawns = (Math.abs(evalDeltaCp) / 100).toFixed(1);
    const kinds: Record<typeof annotation, { key: string; variant: SnackbarTone }> = {
      '??': { key: 'blunder', variant: 'error' },
      '?': { key: 'mistake', variant: 'warning' },
      '?!': { key: 'dubious', variant: 'warning' },
      '!?': { key: 'interesting', variant: 'default' },
      '!': { key: 'good', variant: 'default' },
      '!!': { key: 'brilliant', variant: 'success' },
    };
    const { key, variant } = kinds[annotation];
    const vars = { move: moveSan, pawns };
    const toast = t(`annToast_${key}`, vars);
    const chat = t(`annChat_${key}`, vars);
    showSnackbar(toast, variant);
    setChatMessages(prev => [...prev, { role: 'ai', content: chat }]);
  };

  const currentPgn = () => buildPgn(formatPGN(moveHistory), {
      playerName: stats.playerName,
      playerColor: currentSession?.playerColor,
      difficulty: currentSession?.difficulty,
      result: gameStatus.isOver ? (gameStatus.winner === null ? 'draw' : gameStatus.winner === (currentSession?.playerColor === 'w' ? 'white' : 'black') ? 'win' : 'loss') : undefined,
    });

  /* ── Side panel of the game screen: analysis / AI tutor / move list ── */
  const renderGamePanel = ({ analysis: analysisPanel, theory: theoryPanel }: { analysis: ReactNode; theory: ReactNode }) => {
    const tabs: { value: GameTab; label: string; icon: 'analytics' | 'menu_book' | 'forum' | 'history' }[] = [
      { value: 'analysis', label: t('analysis'), icon: 'analytics' },
      { value: 'theory', label: t('theory'), icon: 'menu_book' },
      { value: 'tutor', label: t('tutor'), icon: 'forum' },
      { value: 'moves', label: t('moves'), icon: 'history' },
    ];
    const movePairs: { num: number; white?: string; black?: string }[] = [];
    for (let i = 0; i < moveHistory.length; i += 2) {
      movePairs.push({ num: i / 2 + 1, white: moveHistory[i], black: moveHistory[i + 1] });
    }
    return (
      <section
        id="ai-tutor-container"
        className="flex w-full shrink-0 flex-col overflow-hidden rounded-xl bg-surface-container-low lg:h-full lg:w-[400px] xl:w-[440px] [--field-bg:var(--md-sys-color-surface-container-low)]"
      >
        <Tabs tabs={tabs} value={gameTab} onChange={setGameTab} stacked />
        <div className="min-h-[420px] flex-1 overflow-y-auto lg:min-h-0">
          <div className={gameTab === 'analysis' ? '' : 'hidden'}>{analysisPanel}</div>
          <div className={gameTab === 'theory' ? '' : 'hidden'}>{theoryPanel}</div>
          <div className={cn('h-full', gameTab === 'tutor' ? '' : 'hidden')}>
            <ChatInterface
              messages={chatMessages}
              onSendMessage={handleSendMessage}
              loading={isAiThinking}
            />
          </div>
          <div className={gameTab === 'moves' ? 'flex flex-col' : 'hidden'}>
            <div className="flex items-center justify-between px-4 pb-1 pt-3">
              <h3 className="text-title-small text-on-surface-variant">{t('history')}</h3>
              {moveHistory.length > 0 && (
                <div className="flex items-center">
                  <PgnActions getPgn={currentPgn} />
                </div>
              )}
            </div>
            {moveHistory.length === 0 ? (
              <p className="px-4 py-8 text-center text-body-medium text-on-surface-variant">{t('noMoves')}</p>
            ) : (
              <ol className="grid grid-cols-[auto_1fr_1fr] gap-x-2 px-4 pb-4 font-mono text-body-large">
                {movePairs.map(({ num, white, black }) => (
                  <li key={num} className="contents">
                    <span className="py-1.5 pr-2 text-right text-on-surface-variant tabular-nums">{num}.</span>
                    <span className="rounded-sm px-2 py-1.5 text-on-surface odd:bg-transparent">{white}</span>
                    <span className="rounded-sm px-2 py-1.5 text-on-surface">{black ?? ''}</span>
                  </li>
                ))}
              </ol>
            )}
          </div>
        </div>
      </section>
    );
  };

  return (
    <div
      className="flex h-dvh w-screen bg-surface text-on-surface"
      style={{
        paddingTop: 'env(safe-area-inset-top)',
        paddingLeft: 'env(safe-area-inset-left)',
        paddingRight: 'env(safe-area-inset-right)'
      }}
    >
      {/* Navigation rail — medium & expanded windows */}
      {isWide && (
        <NavigationRail
          destinations={destinations}
          value={view}
          onChange={handleNavigate}
          header={
            <>
              <img src={`${import.meta.env.BASE_URL}logo/web/icon-192.png`} alt="Neurook" className="size-10 rounded-md" />
              <Fab icon="add" lowered color="tertiary" aria-label={t('newGame')} title={t('newGame')} onClick={handleNewGame} data-newgame />
            </>
          }
        />
      )}

      <div className="flex min-w-0 flex-1 flex-col">
        {/* Views stay mounted (CSS-hidden) to preserve game state when switching */}
        <main className="relative min-h-0 flex-1">
          <div id="home-container" className={cn('absolute inset-0 overflow-y-auto', view !== 'home' && 'hidden')}>
            <ErrorBoundary resetKey={view}>
              <HomePage
                onNavigate={(v) => setView(v)}
                onNewGame={handleNewGame}
                onResumeGame={handleResumeGame}
                onStartGame={handleColorSelect}
                onStartCalibration={handleStartCalibration}
                onReviewRepertoire={handleReviewRepertoire}
              />
            </ErrorBoundary>
          </div>

          <div
            id="chess-container"
            className={cn(
              'absolute inset-0 overflow-y-auto p-4 [container-type:size] md:p-6 lg:overflow-hidden',
              view !== 'chess' && 'hidden',
              isWide && 'md:rounded-tl-xl md:bg-surface-container-lowest',
              !currentSession && 'lg:overflow-y-auto',
            )}
          >
          <ErrorBoundary resetKey={`${view}-${currentSessionId}`} onGoHome={() => setView('home')}>
            {!currentSession ? (
              <PlayLobby
                difficulty={newGameDifficulty}
                onDifficultyChange={setNewGameDifficulty}
                onStart={handleColorSelect}
                onResume={handleResumeGame}
              />
            ) : (
            <Chessboard
              key={currentSessionId || 'no-session'}
              isVisible={view === 'chess'}
              initialFen={currentSession?.fen}
              initialPgn={currentSession?.pgn}
              initialDifficulty={currentSession?.difficulty}
              onSaveState={handleSaveState}
              onStateChange={(fen, evaluation) => {
                setCurrentFen(fen);
                setCurrentEval(evaluation);
              }}
              onHistoryChange={(history) => {
                setMoveHistory(history);
              }}
              onGameEnd={(result, difficulty, reason, gameReport) => {
                const playerCol = currentSession?.playerColor ?? 'w';

                let blunders = 0;
                let totalAccuracy = 0;
                let playerMovesCount = 0;
                let lossPhase: 'opening' | 'middlegame' | 'endgame' | 'tactical' | undefined;

                const cpToWinPercent = (cp: number) => 50 + 50 * (2 / (1 + Math.exp(-0.00368208 * cp)) - 1);

                if (gameReport) {
                    gameReport.forEach((move, i) => {
                        if (move.color === playerCol) {
                            playerMovesCount++;
                            if (move.annotation === '??') blunders++;
                            // No evaluation recorded around this move: count it as accurate rather than guess
                            if (move.noEval || gameReport[i + 1]?.noEval) { totalAccuracy += 100; return; }

                            const rawCpBefore = move.mateBefore !== undefined
                                ? (move.mateBefore > 0 ? 9999 : -9999)
                                : move.cpBefore;
                            let rawCpAfter = rawCpBefore;
                            if (i + 1 < gameReport.length) {
                                rawCpAfter = gameReport[i+1].mateBefore !== undefined
                                    ? (gameReport[i+1].mateBefore! > 0 ? 9999 : -9999)
                                    : gameReport[i+1].cpBefore;
                            }

                            // Normalize to player's perspective
                            const perspectiveMultiplier = playerCol === 'w' ? 1 : -1;
                            const boundedCpBefore = Math.max(-1000, Math.min(1000, rawCpBefore * perspectiveMultiplier));
                            const boundedCpAfter = Math.max(-1000, Math.min(1000, rawCpAfter * perspectiveMultiplier));

                            const winPctBefore = cpToWinPercent(boundedCpBefore);
                            const winPctAfter = cpToWinPercent(boundedCpAfter);

                            const loss = Math.max(0, winPctBefore - winPctAfter);
                            const moveAcc = Math.max(0, Math.min(100, 103.1668 * Math.exp(-0.04354 * loss) - 3.1669));
                            totalAccuracy += moveAcc;
                        }
                    });

                    if (result === 'loss') {
                        if (blunders >= 2) {
                            lossPhase = 'tactical';
                        } else if (gameReport.length < 25) {
                            lossPhase = 'opening';
                        } else if (gameReport.length > 60) {
                            lossPhase = 'endgame';
                        } else {
                            lossPhase = 'middlegame';
                        }
                    }
                }

                const accuracy = playerMovesCount > 0 ? Math.round(totalAccuracy / playerMovesCount) : 0;

                // Calibration game: the rating is estimated from the moves instead of the usual ELO update
                const estimate = currentSession?.calibration && gameReport
                    ? estimateElo(gameReport, playerCol, result, difficulty)
                    : null;

                recordGameResult(result, difficulty, {
                    accuracy, blunders, lossPhase, totalMoves: gameReport?.length || 0, playerColor: playerCol, reason,
                    sessionId: currentSessionId ?? undefined,
                    opening: currentOpening?.name,
                    estimatedRating: estimate?.rating,
                });
                if (estimate) {
                    const level = difficultyForRating(estimate.rating);
                    setDefaultDifficulty(level);
                    setNewGameDifficulty(level);
                    setCalibrationResult(estimate);
                }

                const winner = result === 'draw' ? null
                  : result === 'win' ? (playerCol === 'w' ? 'white' : 'black')
                  : (playerCol === 'w' ? 'black' : 'white');
                setGameStatus({ isOver: true, winner, reason });
                setGameReportResult(result);
                setGameReportAccuracy(accuracy);
              }}
              showBestMove={showBestMove && !currentSession?.calibration}
              hintStrength={hintStrength}
              onMoveAnnotation={handleMoveAnnotation}
              annotationsEnabled={annotationsEnabled}
              annotationMode={annotationMode}
              onGameReset={() => {
                setChatMessages(initialChat());
                setGameStatus({ isOver: false, winner: null, reason: null });
                setGameReportData(null);
                setShowGameReport(false);
              }}
              playerColor={currentSession?.playerColor ?? 'w'}
              onAnalyzeGame={aiAllowed ? handleAnalyzeGame : undefined}
              onGameReport={(moves) => {
                setGameReportData(moves);
                if (currentSessionId) {
                  updateSession(currentSessionId, { reportData: moves });
                }
              }}
              onShowReport={() => setShowGameReport(true)}
              renderSidePanel={renderGamePanel}
              onOpeningChange={handleOpeningChange}
              calibration={!!currentSession?.calibration}
              onExitGame={() => setCurrentSession(null)}
            />
            )}
          </ErrorBoundary>
          </div>

          <div id="profile-container" className={cn('absolute inset-0 overflow-y-auto', view !== 'profile' && 'hidden')}>
            <ErrorBoundary resetKey={view} onGoHome={() => setView('home')}>
              <ProfilePage />
            </ErrorBoundary>
          </div>

          <div id="settings-container" className={cn('absolute inset-0 overflow-y-auto', view !== 'settings' && 'hidden')}>
            <ErrorBoundary resetKey={view} onGoHome={() => setView('home')}>
            <SettingsPage
              showBestMove={showBestMove}
              setShowBestMove={setShowBestMove}
              hintStrength={hintStrength}
              setHintStrength={setHintStrength}
              annotationsEnabled={annotationsEnabled}
              setAnnotationsEnabled={setAnnotationsEnabled}
              annotationMode={annotationMode}
              setAnnotationMode={setAnnotationMode}
              onOpenHelp={() => setShowHelp(true)}
            />
            </ErrorBoundary>
          </div>
        </main>

        {/* Navigation bar — compact windows */}
        {!isWide && <NavigationBar destinations={destinations} value={view} onChange={handleNavigate} />}
      </div>

      {/* New game: color & difficulty */}
      <NewGameDialog
        open={showColorPicker}
        difficulty={newGameDifficulty}
        onDifficultyChange={setNewGameDifficulty}
        onSelectColor={handleColorSelect}
        onClose={() => setShowColorPicker(false)}
      />

      {/* "Guess my ELO" result */}
      <Dialog
        open={!!calibrationResult}
        onClose={() => setCalibrationResult(null)}
        icon="psychology"
        headline={t('calibrationResultTitle')}
        className="max-w-[400px]"
        actions={<Button variant="text" onClick={() => setCalibrationResult(null)}>{t('close')}</Button>}
      >
        {calibrationResult && (
          <div className="flex flex-col items-center gap-3 text-center">
            <p className="font-mono text-display-medium text-primary tabular-nums">{calibrationResult.rating}</p>
            <p className="text-body-medium text-on-surface-variant">
              {calibrationResult.lowConfidence
                ? t('calibrationResultShort', { elo: calibrationResult.opponentElo })
                : t('calibrationResultDesc', { accuracy: calibrationResult.accuracy, moves: calibrationResult.evaluatedMoves, elo: calibrationResult.opponentElo })}
            </p>
            <p className="text-body-small text-on-surface-variant">{t('calibrationResultNext')}</p>
          </div>
        )}
      </Dialog>

      {/* Opening repertoire review (spaced repetition) */}
      <RepertoireTrainer
        open={!!repertoireQueue}
        queue={repertoireQueue ?? []}
        onResult={recordRepertoireReview}
        onClose={() => setRepertoireQueue(null)}
      />

      {/* Play Store review request after a few wins (Android) */}
      <ReviewPrompt active={ageDeclared && view === 'home' && !showColorPicker && !calibrationResult && !repertoireQueue && !showHelp} />

      {/* One-time age question for existing installs: AI features are 18+ only */}
      <AgeDialog open={!ageDeclared} />

      {/* Help Dialog */}
      <HelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />

      {/* Game Report */}
      {gameReportData && (
          <GameReport
              isOpen={showGameReport}
              onClose={() => setShowGameReport(false)}
              moves={gameReportData}
              result={gameReportResult}
              accuracy={gameReportAccuracy}
              playerColor={currentSession?.playerColor ?? 'w'}
              difficulty={currentSession?.difficulty}
          />
      )}

      <Snackbar
        message={toastMessage}
        open={showToast}
        onClose={() => setShowToast(false)}
        tone={toastVariant}
      />
    </div>
  )
}

export default App
