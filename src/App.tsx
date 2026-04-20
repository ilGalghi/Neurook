import { Chessboard } from '@/components/Chess/Chessboard'
import { GameReport } from '@/components/Chess/GameReport'
import type { MoveReportData } from '@/components/Chess/Chessboard'
import { ChatInterface } from '@/components/AI/ChatInterface'
import { SettingsPage } from '@/components/Settings/SettingsPage'
import { ProfilePage } from '@/components/Profile/ProfilePage'
import { HomePage } from '@/components/Home/HomePage'
import { OnboardingScreen } from '@/components/Onboarding/OnboardingScreen'
import { HelpDialog } from '@/components/HelpDialog'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Settings, Gamepad2, User, Home } from 'lucide-react'
import { useState, useEffect } from 'react'
import { usePlayerStats } from '@/hooks/usePlayerStats'
import { useGameSessions } from '@/hooks/useGameSessions'
import { storageService } from '@/lib/storage'
import { OPENINGS } from '@/lib/chess/openings'
import { DEFAULT_HINT_STRENGTH } from '@/lib/chess/hintStrength'
import { Toast } from '@/components/ui/Toast'
import type { ToastVariant } from '@/components/ui/Toast'
import type { ChatMessage } from '@/components/AI/ChatInterface'
import { geminiService } from '@/lib/ai/gemini'
import { hapticsService } from '@/lib/haptics'
import { buildPgn, sharePgn, isAndroid } from '@/lib/exportPgn'
import { Download, Copy } from 'lucide-react'

function App() {
  const { t, i18n } = useTranslation();
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>('system');
  const [isThemeLoaded, setIsThemeLoaded] = useState(false);
  const [view, setView] = useState<'home' | 'chess' | 'settings' | 'profile'>('home');
  const [showBestMove, setShowBestMove] = useState(true);
  const [hintStrength, setHintStrength] = useState(DEFAULT_HINT_STRENGTH);
  const [annotationsEnabled, setAnnotationsEnabled] = useState(true);
  const [annotationMode, setAnnotationMode] = useState<'all' | 'standard' | 'serious'>('all');
  const [showHelp, setShowHelp] = useState(false);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [newGameDifficulty, setNewGameDifficulty] = useState(5);
  const { recordGameResult, stats, isLoaded: isStatsLoaded } = usePlayerStats();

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

  // Chat State
  const [chatMessages, setChatMessages] = useState<ChatMessage[]>([
      { role: 'ai', content: 'Hello! I am your AI Chess Tutor. Ask me anything about the position.' }
  ]);
  const [isAiThinking, setIsAiThinking] = useState(false);

  // Toast State
  const [toastMessage, setToastMessage] = useState('');
  const [toastVariant, setToastVariant] = useState<ToastVariant>('default');
  const [showToast, setShowToast] = useState(false);

  // Load saved theme and hint strength
  useEffect(() => {
    const loadTheme = async () => {
        const savedTheme = await storageService.get<'light' | 'dark' | 'system'>('theme');
        if (savedTheme) {
            setTheme(savedTheme);
        }
        setIsThemeLoaded(true);
    };
    loadTheme();
  }, []);

  useEffect(() => {
    const loadHintStrength = async () => {
        const saved = await storageService.get<number>('hint_strength');
        if (saved !== null && saved !== undefined) {
            setHintStrength(saved);
        }
    };
    loadHintStrength();
  }, []);

  useEffect(() => {
    const loadAnnotationSettings = async () => {
        const savedEnabled = await storageService.get<boolean>('annotations_enabled');
        if (savedEnabled !== null && savedEnabled !== undefined) setAnnotationsEnabled(savedEnabled);
        const savedMode = await storageService.get<'all' | 'standard' | 'serious'>('annotation_mode');
        if (savedMode) setAnnotationMode(savedMode);
    };
    loadAnnotationSettings();
  }, []);

  useEffect(() => {
    storageService.set('hint_strength', hintStrength);
  }, [hintStrength]);

  useEffect(() => {
    storageService.set('annotations_enabled', annotationsEnabled);
  }, [annotationsEnabled]);

  useEffect(() => {
    storageService.set('annotation_mode', annotationMode);
  }, [annotationMode]);

  // Game Report state
  const [gameReportData, setGameReportData] = useState<MoveReportData[] | null>(null);
  const [showGameReport, setShowGameReport] = useState(false);
  const [gameReportResult, setGameReportResult] = useState<'win' | 'loss' | 'draw'>('draw');
  const [gameReportAccuracy, setGameReportAccuracy] = useState<number | null>(null);

  // Shared game state for AI context
  const [currentFen, setCurrentFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const [currentEval, setCurrentEval] = useState<any>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);
  const [detectedOpenings, setDetectedOpenings] = useState<Set<string>>(new Set());
  const [gameStatus, setGameStatus] = useState<{ isOver: boolean, winner: string | null, reason: string | null }>({
    isOver: false,
    winner: null,
    reason: null
  });

  // Handle Chat Message
  const handleSendMessage = async (input: string) => {
      setChatMessages(prev => [...prev, { role: 'user', content: input }]);
      setIsAiThinking(true);
      
      try {
          const response = await geminiService.chat(input, { 
            fen: currentFen,
            pgn: formatPGN(moveHistory),
            evalData: currentEval || {},
            gameStatus: gameStatus.isOver ? gameStatus : undefined
          });
          setChatMessages(prev => [...prev, { role: 'ai', content: response }]);
      } catch (error: any) {
          setChatMessages(prev => [...prev, { role: 'ai', content: `Error: ${error.message || 'Unknown error'}` }]);
      } finally {
          setIsAiThinking(false);
      }
  };

  // Format moves as PGN and Check for Openings
  const formatPGN = (moves: string[]): string => {
    if (moves.length === 0) return t('noMoves') || 'Nessuna mossa';

    let pgn = '';
    for (let i = 0; i < moves.length; i++) {
      if (i % 2 === 0) {
        pgn += `${Math.floor(i / 2) + 1}. `;
      }
      pgn += moves[i] + ' ';
    }
    const cleanPGN = pgn.trim();

    // Opening Detection Logic
    // Only check if it's a new move sequence we haven't checked for this specific PGN
    // Check against OPENINGS database
    const openingName = OPENINGS[cleanPGN];
    if (openingName && !detectedOpenings.has(cleanPGN)) {
        // Determine who completed the opening move
        const isWhite = moves.length % 2 !== 0;
        const playerColor = isWhite ? (t('white') || 'White') : (t('black') || 'Black');
        
        // Found a new opening/variation!
        const msg = `${playerColor}: ${openingName}`;
        setToastMessage(msg);
        setToastVariant('default');
        setShowToast(true);
        
        // Add to chat
        const infoMsg = `System: **${playerColor}** played **${openingName}**.`;
        setChatMessages(prev => [...prev, { role: 'ai', content: infoMsg }]);
        
        // Mark as detected to avoid spamming for same PGN (though PGN changes every move)
        setDetectedOpenings(prev => new Set(prev).add(cleanPGN));
    }

    return cleanPGN;
  };

  useEffect(() => {
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    
    const applyTheme = () => {
        const isDark = theme === 'dark' || (theme === 'system' && mediaQuery.matches);
        document.documentElement.classList.toggle('dark', isDark);
    };

    applyTheme(); // Apply immediately

    if (theme === 'system') {
        mediaQuery.addEventListener('change', applyTheme);
    }

    // Only save if we've finished loading the initial theme to prevent overwriting
    if (isThemeLoaded) {
        storageService.set('theme', theme);
    }

    return () => {
        mediaQuery.removeEventListener('change', applyTheme);
    };
  }, [theme, isThemeLoaded]);

  // Show loading while stats are being loaded
  if (!isStatsLoaded || !isSessionsLoaded) {
    return (
      <div className="h-screen w-screen bg-background flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary"></div>
      </div>
    );
  }

  // Show onboarding for first-time users
  if (!stats.hasCompletedOnboarding) {
    return <OnboardingScreen onComplete={() => setView('home')} />;
  }

  // Get current session data for Chessboard
  const currentSession = currentSessionId ? getSession(currentSessionId) : null;

  // Handle new game creation
  const handleNewGame = () => {
    setShowColorPicker(true);
  };

  const handleColorSelect = (color: 'w' | 'b') => {
    createSession(newGameDifficulty, color);
    setShowColorPicker(false);
    setView('chess');
  };

  // Handle resuming a game
  const handleResumeGame = (sessionId: string) => {
    setCurrentSession(sessionId);
    setView('chess');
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
    
    // Prepare the analysis request
    const isItalian = i18n.language.startsWith('it');
    const question = isItalian 
        ? "Analizza questa partita. Chi ha giocato meglio? Quali sono stati i momenti chiave?" 
        : "Analyze this game. Who played better? What were the key moments?";
    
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
        IMPORTANT: Answer in ${isItalian ? 'ITALIAN' : 'ENGLISH'}.
        `;

        const response = await geminiService.chat(prompt, {
            fen: currentFen,
            pgn: formatPGN(moveHistory),
            evalData: currentEval || {},
            gameStatus: gameStatus.isOver ? gameStatus : undefined
        });
        
        setChatMessages(prev => [...prev, { role: 'ai', content: response }]);
    } catch (error: any) {
        setChatMessages(prev => [...prev, { role: 'ai', content: `Error analyzing game: ${error.message}` }]);
    } finally {
        setIsAiThinking(false);
    }
  };

  const handleMoveAnnotation = (
    annotation: '??' | '?' | '?!' | '!?' | '!' | '!!',
    moveSan: string,
    evalDeltaCp: number
  ) => {
    const isIt = i18n.language.startsWith('it');
    const pawns = (Math.abs(evalDeltaCp) / 100).toFixed(1);
    const loss = `−${pawns} ${isIt ? 'pedoni' : 'pawns'}`;
    const gain = `+${pawns} ${isIt ? 'pedoni' : 'pawns'}`;

    type AnnotationInfo = { toast: string; variant: ToastVariant; chat: string };
    const info: Record<string, AnnotationInfo> = {
      '??': {
        toast: isIt
          ? `${moveSan} ?? | Blunder: ${loss}`
          : `${moveSan} ?? | Blunder: ${loss}`,
        variant: 'destructive',
        chat: isIt
          ? `⚠️ **${moveSan} ??** — *Blunder!* Hai perso circa **${pawns} pedoni** di vantaggio.`
          : `⚠️ **${moveSan} ??** — *Blunder!* You lost about **${pawns} pawns** of advantage.`,
      },
      '?': {
        toast: isIt
          ? `${moveSan} ? | Imprecisione: ${loss}`
          : `${moveSan} ? | Mistake: ${loss}`,
        variant: 'warning',
        chat: isIt
          ? `🔶 **${moveSan} ?** — *Imprecisione.* Hai perso circa **${pawns} pedoni** di vantaggio.`
          : `🔶 **${moveSan} ?** — *Mistake.* You lost about **${pawns} pawns** of advantage.`,
      },
      '?!': {
        toast: isIt
          ? `${moveSan} ?! | Mossa dubbia: ${loss}`
          : `${moveSan} ?! | Dubious move: ${loss}`,
        variant: 'warning',
        chat: isIt
          ? `🔸 **${moveSan} ?!** — *Mossa dubbia.* Piccola perdita di circa **${pawns} pedoni**.`
          : `🔸 **${moveSan} ?!** — *Dubious move.* Small loss of about **${pawns} pawns**.`,
      },
      '!?': {
        toast: isIt
          ? `${moveSan} !? | Mossa interessante: ${gain}`
          : `${moveSan} !? | Interesting move: ${gain}`,
        variant: 'default',
        chat: isIt
          ? `🔷 **${moveSan} !?** — *Mossa interessante!* Piccolo guadagno di circa **${pawns} pedoni**.`
          : `🔷 **${moveSan} !?** — *Interesting move!* Small gain of about **${pawns} pawns**.`,
      },
      '!': {
        toast: isIt
          ? `${moveSan} ! | Buona mossa: ${gain}`
          : `${moveSan} ! | Good move: ${gain}`,
        variant: 'default',
        chat: isIt
          ? `👍 **${moveSan} !** — *Buona mossa!* Hai guadagnato circa **${pawns} pedoni** di vantaggio.`
          : `👍 **${moveSan} !** — *Good move!* You gained about **${pawns} pawns** of advantage.`,
      },
      '!!': {
        toast: isIt
          ? `${moveSan} !! | Brillante: ${gain}`
          : `${moveSan} !! | Brilliant: ${gain}`,
        variant: 'success',
        chat: isIt
          ? `✨ **${moveSan} !!** — *Mossa brillante!* Hai guadagnato circa **${pawns} pedoni** di vantaggio.`
          : `✨ **${moveSan} !!** — *Brilliant move!* You gained about **${pawns} pawns** of advantage.`,
      },
    };

    const { toast, variant, chat } = info[annotation];
    setToastMessage(toast);
    setToastVariant(variant);
    setShowToast(true);
    setChatMessages(prev => [...prev, { role: 'ai', content: chat }]);
  };

  return (
    <div className="h-screen w-screen bg-background flex flex-col md:flex-row text-foreground font-sans min-h-screen" 
         style={{ 
           paddingTop: 'env(safe-area-inset-top)',
           paddingLeft: 'env(safe-area-inset-left)',
           paddingRight: 'env(safe-area-inset-right)'
         }}>
      
      {/* Mobile Top Bar */}
      <div className="md:hidden flex items-center p-3 border-b bg-muted/50 shrink-0 gap-3">
        <img src="/logo/web/icon-192.png" alt="Caissa Node" className="w-8 h-8 rounded-lg" />
        <h1 className="font-semibold text-lg tracking-tight">Caissa Node</h1>
      </div>

      {/* Sidebar - Desktop */}
      <div className="hidden md:flex w-16 bg-muted border-r flex-col items-center py-4 gap-4">
        <div className="mb-4">
          <img src="/logo/web/icon-192.png" alt="Caissa Node" className="w-10 h-10 rounded-xl" />
        </div>

        <div className="flex flex-col gap-2 w-full px-2">
          <Button
            variant="ghost"
            size="icon"
            onClick={() => {
              if (view === 'home') {
              document.getElementById('home-container')?.scrollTo({ top: 0, behavior: 'smooth' });
              } else {
                setView('home');
              }
            }}
            title={t('home')}
            className={`w-full transition-colors ${
              view === 'home' 
                ? 'bg-primary/10 text-primary hover:bg-primary/20' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Home className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setView('chess')}
            title={t('play')}
            className={`w-full transition-colors ${
              view === 'chess' 
                ? 'bg-primary/10 text-primary hover:bg-primary/20' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Gamepad2 className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setView('profile')}
            title={t('profile')}
            className={`w-full transition-colors ${
              view === 'profile' 
                ? 'bg-primary/10 text-primary hover:bg-primary/20' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <User className="h-5 w-5" />
          </Button>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setView('settings')}
            title={t('settings')}
            className={`w-full transition-colors ${
              view === 'settings' 
                ? 'bg-primary/10 text-primary hover:bg-primary/20' 
                : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            <Settings className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main Content - Using CSS display to preserve game state when switching views */}
      <main className="flex-1 flex flex-col overflow-auto">
        {/* Home View */}
        <div id="home-container" className={`flex-1 overflow-auto ${view === 'home' ? '' : 'hidden'}`}>
          <HomePage 
            onNavigate={(v) => setView(v)} 
            onNewGame={handleNewGame}
            onResumeGame={handleResumeGame}
          />
        </div>

        {/* Chess View */}
        <div className={`flex-1 flex flex-col xl:flex-row gap-4 p-2 sm:p-4 ${view === 'chess' ? '' : 'hidden'}`}>
          <div className="flex-1 flex justify-center items-center bg-card/50 rounded-lg border p-2 sm:p-4">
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
                            
                            let rawCpBefore = move.mateBefore !== undefined 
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
                
                recordGameResult(result, difficulty, { accuracy, blunders, lossPhase, totalMoves: gameReport?.length || 0, playerColor: playerCol, reason, sessionId: currentSessionId ?? undefined });
                
                const winner = result === 'draw' ? null
                  : result === 'win' ? (playerCol === 'w' ? 'white' : 'black')
                  : (playerCol === 'w' ? 'black' : 'white');
                setGameStatus({ isOver: true, winner, reason });
                setGameReportResult(result);
                setGameReportAccuracy(accuracy);
              }}
              showBestMove={showBestMove}
              hintStrength={hintStrength}
              onMoveAnnotation={handleMoveAnnotation}
              annotationsEnabled={annotationsEnabled}
              annotationMode={annotationMode}
              onGameReset={() => {
                setChatMessages([
                  { role: 'ai', content: 'Hello! I am your AI Chess Tutor. Ask me anything about the position.' }
                ]);
                setGameStatus({ isOver: false, winner: null, reason: null });
                setGameReportData(null);
                setShowGameReport(false);
              }}
              playerColor={currentSession?.playerColor ?? 'w'}
              onAnalyzeGame={handleAnalyzeGame}
              onGameReport={(moves) => {
                setGameReportData(moves);
                if (currentSessionId) {
                  updateSession(currentSessionId, { reportData: moves });
                }
              }}
              onShowReport={() => setShowGameReport(true)}
            />
          </div>

          <div className="w-full xl:w-96 flex flex-col gap-4 shrink-0">
            <div className="min-h-[120px] max-h-[200px] xl:h-1/3 flex flex-col bg-card border rounded overflow-hidden">
              <div className="bg-muted p-2 border-b font-bold text-sm flex items-center justify-between">
                <span>{t('history')}</span>
                {moveHistory.length > 0 && (
                  <button
                    onClick={async () => {
                      const pgn = buildPgn(formatPGN(moveHistory), {
                        playerName: stats.playerName,
                        playerColor: currentSession?.playerColor,
                        difficulty: currentSession?.difficulty,
                        result: gameStatus.isOver ? (gameStatus.winner === null ? 'draw' : gameStatus.winner === (currentSession?.playerColor === 'w' ? 'white' : 'black') ? 'win' : 'loss') : undefined,
                      });
                      try { await sharePgn(pgn); } catch {}
                    }}
                    className="text-muted-foreground hover:text-foreground transition-colors"
                    title={isAndroid() ? t('copyPgn', 'Copia PGN') : t('exportPgn', 'Esporta PGN')}
                  >
                    {isAndroid() ? <Copy className="h-3.5 w-3.5" /> : <Download className="h-3.5 w-3.5" />}
                  </button>
                )}
              </div>
              <div className="flex-1 p-2 text-sm font-mono overflow-auto text-muted-foreground whitespace-pre-wrap">
                {formatPGN(moveHistory)}
              </div>
            </div>
            <div id="ai-tutor-container" className="flex-1 min-h-[350px] xl:min-h-0 max-h-[600px]">
                <ChatInterface 
                    messages={chatMessages}
                    onSendMessage={handleSendMessage}
                    loading={isAiThinking}
                />
              </div>
          </div>
        </div>

        {/* Profile View */}
        <div className={`flex-1 ${view === 'profile' ? '' : 'hidden'}`}>
          <ProfilePage />
        </div>

        {/* Settings View */}
        <div className={`flex-1 ${view === 'settings' ? '' : 'hidden'}`}>
          <SettingsPage
            theme={theme}
            setTheme={setTheme}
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
        </div>
      </main>

      {/* Mobile Bottom Bar */}
      <div className="md:hidden flex bg-muted border-t items-center justify-around py-2 shrink-0" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => {
            if (view === 'home') {
              document.getElementById('home-container')?.scrollTo({ top: 0, behavior: 'smooth' });
            } else {
              setView('home');
            }
          }}
          title={t('home')}
          className={`transition-colors ${
            view === 'home' 
              ? 'bg-primary/10 text-primary hover:bg-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Home className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setView('chess')}
          title={t('play')}
          className={`transition-colors ${
            view === 'chess' 
              ? 'bg-primary/10 text-primary hover:bg-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Gamepad2 className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setView('profile')}
          title={t('profile')}
          className={`transition-colors ${
            view === 'profile' 
              ? 'bg-primary/10 text-primary hover:bg-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <User className="h-5 w-5" />
        </Button>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setView('settings')}
          title={t('settings')}
          className={`transition-colors ${
            view === 'settings' 
              ? 'bg-primary/10 text-primary hover:bg-primary/20' 
              : 'text-muted-foreground hover:text-foreground'
          }`}
        >
          <Settings className="h-5 w-5" />
        </Button>
      </div>

      {/* Color & Difficulty Picker Dialog */}
      {showColorPicker && (
        <div className="fixed inset-0 bg-black/70 flex items-center justify-center z-50">
          <div className="bg-card border rounded-lg p-8 shadow-xl text-center max-w-sm mx-4">
            <h3 className="text-xl font-bold mb-2">{t('chooseColor')}</h3>
            <p className="text-muted-foreground text-sm mb-6">{t('chooseColorDesc')}</p>

            {/* Difficulty Selector */}
            <div className="mb-6">
              <label className="text-sm font-semibold text-muted-foreground block mb-2">
                {t('skillLevel')}
              </label>
              <select
                className="w-full bg-muted border border-border rounded-lg px-3 py-2 text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 transition-colors"
                value={newGameDifficulty}
                onChange={(e) => setNewGameDifficulty(Number(e.target.value))}
              >
                <option value={0}>Level 1 — ELO 800</option>
                <option value={5}>Level 5 — ELO 1200</option>
                <option value={10}>Level 10 — ELO 1600</option>
                <option value={15}>Level 15 — ELO 2000</option>
                <option value={20}>Level 20 — ELO 2500</option>
                <option value={24}>MAX Strength</option>
              </select>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                onClick={() => handleColorSelect('w')}
                className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-transparent hover:border-primary bg-muted hover:bg-primary/10 transition-all h-full"
              >
                <span className="text-5xl mb-3">♔</span>
                <span className="font-semibold">{t('white') || 'Bianco'}</span>
                {/* Invisible text to ensure identical vertical alignment with Black button */}
                <span className="text-xs opacity-0 mt-2 pointer-events-none select-none" aria-hidden="true">
                  {t('movesSecond')}
                </span>
              </button>
              <button
                onClick={() => handleColorSelect('b')}
                className="flex flex-col items-center justify-center p-5 rounded-xl border-2 border-transparent hover:border-primary bg-muted hover:bg-primary/10 transition-all h-full"
              >
                <span className="text-5xl mb-3">♚</span>
                <span className="font-semibold">{t('black')}</span>
                <span className="text-xs text-muted-foreground mt-2">{t('movesSecond')}</span>
              </button>
            </div>
            <button
              onClick={() => setShowColorPicker(false)}
              className="mt-6 text-sm text-muted-foreground hover:text-foreground transition-colors"
            >
              {t('cancel') || 'Annulla'}
            </button>
          </div>
        </div>
      )}

      {/* Help Dialog */}
      <HelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />

      {/* Game Report Modal */}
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

      {/* Floating Elements */}
      <Toast
        message={toastMessage}
        isVisible={showToast}
        onClose={() => setShowToast(false)}
        variant={toastVariant}
      />
    </div>
  )
}

export default App
