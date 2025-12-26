import { Chessboard } from '@/components/Chess/Chessboard'
import { ChatInterface } from '@/components/AI/ChatInterface'
import { SettingsPage } from '@/components/Settings/SettingsPage'
import { useTranslation } from 'react-i18next'
import { Button } from '@/components/ui/button'
import { Settings, Gamepad2 } from 'lucide-react'
import { useState, useEffect } from 'react'

function App() {
  const { t } = useTranslation();
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [view, setView] = useState<'chess' | 'settings'>('chess');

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
  }, [theme]);

  const toggleTheme = () => {
    setTheme(t => t === 'dark' ? 'light' : 'dark');
  };

  return (
    <div className="h-screen w-screen bg-background flex text-foreground overflow-auto font-sans min-h-screen">
      {/* Sidebar */}
      <div className="w-16 bg-muted border-r flex flex-col items-center py-4 gap-4">
        <div className="font-bold text-xl text-primary mb-4">CN</div>

        <div className="flex flex-col gap-2 w-full px-2">
          <Button
            variant={view === 'chess' ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView('chess')}
            title={t('home')}
            className="w-full"
          >
            <Gamepad2 className="h-5 w-5" />
          </Button>
          <Button
            variant={view === 'settings' ? "secondary" : "ghost"}
            size="icon"
            onClick={() => setView('settings')}
            title={t('settings')}
            className="w-full"
          >
            <Settings className="h-5 w-5" />
          </Button>
        </div>
      </div>

      {/* Main Content */}
      <main className="flex-1 flex gap-4 p-4 overflow-visible min-w-[800px]">
        {view === 'chess' ? (
          <>
            <div className="flex-1 flex justify-center items-center bg-card/50 rounded-lg border">
              <Chessboard
                onStateChange={(fen, evaluation) => {
                  setCurrentFen(fen);
                  setCurrentEval(evaluation);
                }}
                onHistoryChange={(history) => {
                  setMoveHistory(history);
                }}
              />
            </div>

            <div className="w-96 flex flex-col gap-4">
              <div className="h-1/3 flex flex-col bg-card border rounded overflow-hidden">
                <div className="bg-muted p-2 border-b font-bold text-sm">
                  {t('history')}
                </div>
                <div className="flex-1 p-2 text-sm font-mono overflow-auto text-muted-foreground whitespace-pre-wrap">
                  {formatPGN(moveHistory)}
                </div>
              </div>
              <div className="flex-1">
                <ChatInterface fen={currentFen} evaluation={currentEval} />
              </div>
            </div>
          </>
        ) : (
          <SettingsPage theme={theme} toggleTheme={toggleTheme} />
        )}
      </main>
    </div>
  )
}

export default App
