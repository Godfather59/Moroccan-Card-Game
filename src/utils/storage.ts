import {
  DEFAULT_SETTINGS,
  type GameMode,
  type GameSettings,
  type PlayerRoundStats,
  type RondaGameState,
} from '../game/types'

const SETTINGS_KEY = 'ronda-plus-settings-v1'
const GAME_KEY = 'ronda-plus-saved-game-v1'
const PROFILE_KEY = 'ronda-plus-profile-v1'

export interface PlayerProfile {
  wins: number
  losses: number
  gamesPlayed: number
  bestScore: number
  dailyChallengeBest?: number
  lastDailyChallenge?: string
}

interface SavedGameRecord {
  version: 1
  savedAt: number
  state: RondaGameState
}

export const DEFAULT_PROFILE: PlayerProfile = {
  wins: 0,
  losses: 0,
  gamesPlayed: 0,
  bestScore: 0,
}

const emptyRoundStats = (): PlayerRoundStats => ({
  captures: 0,
  biggestCapture: 0,
  missa: 0,
  derba: 0,
  hez2: 0,
})

const canUseStorage = (): boolean => {
  if (typeof window === 'undefined' || !window.localStorage) return false

  try {
    const probeKey = 'ronda-plus-storage-probe'
    window.localStorage.setItem(probeKey, '1')
    window.localStorage.removeItem(probeKey)
    return true
  } catch {
    return false
  }
}

export const loadSavedSettings = (): GameSettings | undefined => {
  if (!canUseStorage()) return undefined

  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY)
    if (!raw) return undefined
    const parsed = JSON.parse(raw) as Partial<GameSettings>

    return {
      ...DEFAULT_SETTINGS,
      ...parsed,
    }
  } catch {
    return undefined
  }
}

export const saveSettings = (settings: GameSettings): void => {
  if (!canUseStorage()) return

  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
  } catch {
    // Saving is best-effort; gameplay should never depend on storage availability.
  }
}

const isGameMode = (mode: unknown): mode is GameMode => mode === 'classic' || mode === 'hez2'

export const loadSavedGameState = (): RondaGameState | undefined => {
  if (!canUseStorage()) return undefined

  try {
    const raw = window.localStorage.getItem(GAME_KEY)
    if (!raw) return undefined

    const parsed = JSON.parse(raw) as Partial<SavedGameRecord>
    const state = parsed.state
    if (!state || !isGameMode(state.mode) || !state.players?.player || !state.players?.bot) {
      return undefined
    }

    return {
      ...state,
      settings: {
        ...DEFAULT_SETTINGS,
        ...state.settings,
      },
      stats: state.stats ?? {
        player: emptyRoundStats(),
        bot: emptyRoundStats(),
      },
      quickChat: state.quickChat ?? [],
    }
  } catch {
    return undefined
  }
}

export const saveGameState = (state: RondaGameState): void => {
  if (!canUseStorage()) return

  try {
    const record: SavedGameRecord = {
      version: 1,
      savedAt: Date.now(),
      state,
    }
    window.localStorage.setItem(GAME_KEY, JSON.stringify(record))
  } catch {
    // Ignore quota/private-mode errors; the in-memory game still works.
  }
}

export const clearSavedGameState = (): void => {
  if (!canUseStorage()) return
  window.localStorage.removeItem(GAME_KEY)
}

export const loadPlayerProfile = (): PlayerProfile => {
  if (!canUseStorage()) return DEFAULT_PROFILE

  try {
    const raw = window.localStorage.getItem(PROFILE_KEY)
    if (!raw) return DEFAULT_PROFILE

    return {
      ...DEFAULT_PROFILE,
      ...(JSON.parse(raw) as Partial<PlayerProfile>),
    }
  } catch {
    return DEFAULT_PROFILE
  }
}

export const savePlayerProfile = (profile: PlayerProfile): void => {
  if (!canUseStorage()) return

  try {
    window.localStorage.setItem(PROFILE_KEY, JSON.stringify(profile))
  } catch {
    // Profile stats are nice-to-have; never block gameplay.
  }
}
