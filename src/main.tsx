import React from 'react'
import ReactDOM from 'react-dom/client'
import App from './App.tsx'
import './index.css'
import './i18n';
import { PlayerStatsProvider } from '@/hooks/usePlayerStats';
import { GameSessionsProvider } from '@/hooks/useGameSessions';

ReactDOM.createRoot(document.getElementById('root')!).render(
  <React.StrictMode>
    <PlayerStatsProvider>
      <GameSessionsProvider>
        <App />
      </GameSessionsProvider>
    </PlayerStatsProvider>
  </React.StrictMode>,
)

