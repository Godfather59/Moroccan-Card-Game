import { useEffect, useRef, useState } from 'react'
import { GameScreen } from './screens/GameScreen'
import { HomeScreen } from './screens/HomeScreen'
import { OnlineScreen } from './screens/OnlineScreen'
import { RulesScreen } from './screens/RulesScreen'
import { SettingsScreen } from './screens/SettingsScreen'
import { createNewGame } from './game/gameState'
import { DEFAULT_SETTINGS, type GameMode, type GameSettings, type RondaGameState } from './game/types'
import { loadPlayerProfile, loadSavedGameState, loadSavedSettings, savePlayerProfile, saveSettings, type PlayerProfile } from './utils/storage'

type AppScreen = 'home' | 'settings' | 'rules' | 'game' | 'online'

function App() {
  const initialRoomCodeFromUrl =
    typeof window === 'undefined'
      ? ''
      : (new URLSearchParams(window.location.search).get('room')?.toUpperCase() ?? '')
  const initialSpectatorModeFromUrl =
    typeof window !== 'undefined' && new URLSearchParams(window.location.search).get('watch') === '1'
  const [screen, setScreen] = useState<AppScreen>(initialRoomCodeFromUrl ? 'online' : 'home')
  const [mode, setMode] = useState<GameMode>('classic')
  const [settings, setSettings] = useState<GameSettings>(() => loadSavedSettings() ?? DEFAULT_SETTINGS)
  const [profile, setProfile] = useState<PlayerProfile>(() => loadPlayerProfile())
  const [savedGame, setSavedGame] = useState<RondaGameState | undefined>(() => loadSavedGameState())
  const [initialGameState, setInitialGameState] = useState<RondaGameState | undefined>()
  const [gameSession, setGameSession] = useState(0)
  const [initialRoomCode] = useState(initialRoomCodeFromUrl)
  const [initialSpectatorMode] = useState(initialSpectatorModeFromUrl)
  const [dailyChallengeId, setDailyChallengeId] = useState<string | undefined>()
  const countedResults = useRef(new Set<string>())

  useEffect(() => {
    saveSettings(settings)
  }, [settings])

  const play = (nextMode: GameMode) => {
    setMode(nextMode)
    setInitialGameState(undefined)
    setDailyChallengeId(undefined)
    setGameSession((session) => session + 1)
    setScreen('game')
  }

  const playDailyChallenge = () => {
    const today = new Date().toISOString().slice(0, 10)
    const seed = Number(today.replace(/-/g, ''))
    setMode('classic')
    setInitialGameState(createNewGame('classic', settings, seed))
    setDailyChallengeId(today)
    setGameSession((session) => session + 1)
    setScreen('game')
  }

  const resume = () => {
    const nextSavedGame = loadSavedGameState()
    if (!nextSavedGame) return

    setSavedGame(nextSavedGame)
    setSettings(nextSavedGame.settings)
    setMode(nextSavedGame.mode)
    setInitialGameState(nextSavedGame)
    setDailyChallengeId(undefined)
    setGameSession((session) => session + 1)
    setScreen('game')
  }

  const handleStateSaved = (state: RondaGameState) => {
    setSavedGame(state)

    if (state.phase !== 'round-over' || !state.winner) return

    const resultId = `${state.mode}-${state.turn}-${state.winner}-${state.players.player.score}-${state.players.bot.score}-${dailyChallengeId ?? 'local'}`
    if (countedResults.current.has(resultId)) return
    countedResults.current.add(resultId)

    setProfile((current) => {
      const nextProfile: PlayerProfile = {
        ...current,
        gamesPlayed: current.gamesPlayed + 1,
        wins: current.wins + (state.winner === 'player' ? 1 : 0),
        losses: current.losses + (state.winner === 'bot' ? 1 : 0),
        bestScore: Math.max(current.bestScore, state.players.player.score),
        dailyChallengeBest:
          dailyChallengeId === undefined
            ? current.dailyChallengeBest
            : Math.max(current.dailyChallengeBest ?? 0, state.players.player.score),
        lastDailyChallenge: dailyChallengeId ?? current.lastDailyChallenge,
      }
      savePlayerProfile(nextProfile)
      return nextProfile
    })
  }

  if (screen === 'settings') {
    return <SettingsScreen settings={settings} onChange={setSettings} onBack={() => setScreen('home')} />
  }

  if (screen === 'rules') {
    return <RulesScreen onBack={() => setScreen('home')} />
  }

  if (screen === 'online') {
    return (
      <OnlineScreen
        settings={settings}
        initialRoomCode={initialRoomCode}
        initialSpectatorMode={initialSpectatorMode}
        onBack={() => setScreen('home')}
      />
    )
  }

  if (screen === 'game') {
    return (
      <GameScreen
        key={gameSession}
        mode={mode}
        settings={settings}
        initialState={initialGameState}
        onStateSaved={handleStateSaved}
        onHome={() => setScreen('home')}
      />
    )
  }

  return (
    <HomeScreen
      language={settings.language}
      profile={profile}
      savedMode={savedGame?.mode}
      onPlay={play}
      onDailyChallenge={playDailyChallenge}
      onResume={resume}
      onOnline={() => setScreen('online')}
      onSettings={() => setScreen('settings')}
      onRules={() => setScreen('rules')}
    />
  )
}

export default App
