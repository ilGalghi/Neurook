import React from 'react'
import ReactDOM from 'react-dom/client'
import '@fontsource-variable/roboto-flex'
import '@fontsource-variable/roboto-mono'
import App from './App.tsx'
import './index.css'
import './i18n';
import { PlayerStatsProvider } from '@/hooks/usePlayerStats';
import { GameSessionsProvider } from '@/hooks/useGameSessions';
import { ThemeProvider, bootstrapTheme } from '@/lib/theme/ThemeProvider';
import { installRipple } from '@/lib/theme/ripple';

bootstrapTheme();
installRipple();

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <ThemeProvider>
      <PlayerStatsProvider>
        <GameSessionsProvider>
          <App />
        </GameSessionsProvider>
      </PlayerStatsProvider>
    </ThemeProvider>
  </React.StrictMode>,
)
