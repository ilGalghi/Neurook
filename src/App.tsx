import { Chessboard } from '@/components/Chess/Chessboard'
import { ChatInterface } from '@/components/AI/ChatInterface'
import { SettingsPage } from '@/components/Settings/SettingsPage'
import { ProfilePage } from '@/components/Profile/ProfilePage'
import { HelpDialog } from '@/components/HelpDialog'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Settings, Gamepad2, HelpCircle, User } from 'lucide-react'
import { useState, useEffect } from 'react'
import { usePlayerStats } from '@/hooks/usePlayerStats'
import { storageService } from '@/lib/storage'

function App() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [view, setView] = useState<'chess' | 'settings' | 'profile'>('chess');
  const [showBestMove, setShowBestMove] = useState(true);
  const [showHelp, setShowHelp] = useState(false);
  const { recordGameResult } = usePlayerStats();

  // Load saved theme
  useEffect(() => {
    const loadTheme = async () => {
        const savedTheme = await storageService.get<'light' | 'dark'>('theme');
        if (savedTheme) {
            setTheme(savedTheme);
        }
    };
    loadTheme();
  }, []);

  // Shared game state for AI context
  const [currentFen, setCurrentFen] = useState('rnbqkbnr/pppppppp/8/8/8/8/PPPPPPPP/RNBQKBNR w KQkq - 0 1');
  const [currentEval, setCurrentEval] = useState<any>(null);
  const [moveHistory, setMoveHistory] = useState<string[]>([]);

  // Format moves as PGN (1. e4 e5 2. Nf3 Nc6...)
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

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
    // Save theme whenever it changes
    storageService.set('theme', theme);
  }, [theme]);

  const toggleTheme = () => {
    setTheme(t => t === 'dark' ? 'light' : 'dark');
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
            onClick={() => setView('chess')}
            title={t('home')}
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
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setShowHelp(true)}
            title={t('help')}
            className="w-full text-muted-foreground hover:text-foreground"
          >
            <HelpCircle className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main Content - Using CSS display to preserve game state when switching views */}
      <main className="flex-1 flex flex-col overflow-auto">
        {/* Chess View */}
        <div className={`flex-1 flex flex-col xl:flex-row gap-4 p-2 sm:p-4 ${view === 'chess' ? '' : 'hidden'}`}>
          <div className="flex-1 flex justify-center items-center bg-card/50 rounded-lg border p-2 sm:p-4">
            <Chessboard
              onStateChange={(fen, evaluation) => {
                setCurrentFen(fen);
                setCurrentEval(evaluation);
              }}
              onHistoryChange={(history) => {
                setMoveHistory(history);
              }}
              onGameEnd={(result, difficulty) => {
                recordGameResult(result, difficulty);
              }}
              showBestMove={showBestMove}
            />
          </div>

          <div className="w-full xl:w-96 flex flex-col gap-4 shrink-0">
            <div className="min-h-[120px] max-h-[200px] xl:h-1/3 flex flex-col bg-card border rounded overflow-hidden">
              <div className="bg-muted p-2 border-b font-bold text-sm">
                {t('history')}
              </div>
              <div className="flex-1 p-2 text-sm font-mono overflow-auto text-muted-foreground whitespace-pre-wrap">
                {formatPGN(moveHistory)}
              </div>
            </div>
            <div className="flex-1 min-h-[350px] xl:min-h-0">
              <ChatInterface fen={currentFen} evaluation={currentEval} />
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
            toggleTheme={toggleTheme}
            showBestMove={showBestMove}
            setShowBestMove={setShowBestMove}
            onOpenHelp={() => setShowHelp(true)}
          />
        </div>
      </main>

      <div className="md:hidden flex bg-muted border-t items-center justify-around py-2 shrink-0" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}>
        <Button
          variant="ghost"
          size="icon"
          onClick={() => setView('chess')}
          title={t('home')}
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

      {/* Help Dialog */}
      <HelpDialog isOpen={showHelp} onClose={() => setShowHelp(false)} />
    </div>
  )
}

export default App
