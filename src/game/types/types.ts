export const RANKS = [1, 2, 3, 4, 5, 6, 7, 10, 11, 12] as const

export const SUITS = ['khal', 'copas', 'chbada', 'dinar'] as const

export type Rank = (typeof RANKS)[number]
export type Suit = (typeof SUITS)[number]
export type PlayerId = 'player' | 'bot'
export type GameMode = 'classic' | 'hez2'
export type GamePhase = 'playing' | 'hez2-choice' | 'suit-choice' | 'round-over'
export type UnchosenHez2Destination = 'deck' | 'discard' | 'table'
export type CapturedCardScoring = 'marginOver20' | 'eachCard'
export type BotDifficulty = 'easy' | 'normal' | 'smart'
export type AppLanguage = 'en' | 'fr' | 'darija'
export type BotSpeed = 'fast' | 'normal' | 'slow'
export type AnimationLevel = 'off' | 'normal' | 'fancy'
export type HandSortMode = 'category' | 'rank' | 'manual'

export interface Card {
  id: string
  suit: Suit
  rank: Rank
}

export interface PlayerState {
  id: PlayerId
  name: string
  hand: Card[]
  captured: Card[]
  score: number
  roundScore: number
  declarations: Declaration[]
}

export interface Declaration {
  type: 'ronda' | 'tringa'
  rank: Rank
  points: number
  cards: Card[]
}

export interface GameSettings {
  playerName: string
  opponentName: string
  handSortMode: HandSortMode
  tringaEnabled: boolean
  missaEnabled: boolean
  derbaEnabled: boolean
  lastCaptureBonus: boolean
  dealerFinalBonus: boolean
  strictOpeningTable: boolean
  hez2UnchosenDestination: UnchosenHez2Destination
  capturedCardScoring: CapturedCardScoring
  targetScore: number
  botDifficulty: BotDifficulty
  botSpeed: BotSpeed
  animationLevel: AnimationLevel
  soundEnabled: boolean
  language: AppLanguage
}

export interface MultiplayerRoomState {
  roomCode?: string
  status: 'local-only' | 'creating' | 'joining' | 'connected' | 'disconnected'
  localPlayerId: PlayerId
  remotePlayerId: PlayerId
  spectator?: boolean
  lastSyncAt?: number
}

export interface PlayerRoundStats {
  captures: number
  biggestCapture: number
  missa: number
  derba: number
  hez2: number
}

export interface OnlineLobbyState {
  ready: Record<PlayerId, boolean>
  started: boolean
}

export interface QuickChatMessage {
  id: string
  playerId: PlayerId
  name: string
  text: string
  turn: number
  sentAt: number
}

export interface PreviousPlay {
  playerId: PlayerId
  card: Card
  stayedOnTable: boolean
  turn: number
  dealNumber: number
}

export interface Hez2Choice {
  playerId: PlayerId
  options: [Card, Card]
}

export interface GameEvent {
  id: string
  type:
    | 'deal'
    | 'capture'
    | 'missa'
    | 'derba'
    | 'ronda'
    | 'tringa'
    | 'hez2'
    | 'draw'
    | 'shuffle'
    | 'skip'
    | 'suit'
    | 'pass'
    | 'score'
    | 'round-over'
  playerId?: PlayerId
  message: string
  points?: number
  cards?: Card[]
  turn: number
}

export interface RondaGameState {
  mode: GameMode
  settings: GameSettings
  phase: GamePhase
  deck: Card[]
  table: Card[]
  discard: Card[]
  players: Record<PlayerId, PlayerState>
  currentPlayer: PlayerId
  dealer: PlayerId
  starter: PlayerId
  turn: number
  dealNumber: number
  lastCaptureBy?: PlayerId
  lastPlayed?: PreviousPlay
  pendingHez2?: Hez2Choice
  hez2UsedThisDeal: Record<PlayerId, boolean>
  activeSuit?: Suit
  drawPenalty: number
  mustPlayAgain?: PlayerId
  events: GameEvent[]
  stats: Record<PlayerId, PlayerRoundStats>
  lobby?: OnlineLobbyState
  quickChat: QuickChatMessage[]
  winner?: PlayerId
}

export interface CaptureResult {
  playedCard: Card
  capturedTableCards: Card[]
  capturedCards: Card[]
  remainingTable: Card[]
  isCapture: boolean
  isMissa: boolean
  isDerba: boolean
  points: number
}

export interface RoundScoreBreakdown {
  capturedCardPoints: Record<PlayerId, number>
  lastCaptureBonus: Record<PlayerId, number>
  dealerFinalBonus: Record<PlayerId, number>
  totals: Record<PlayerId, number>
}

export const DEFAULT_SETTINGS: GameSettings = {
  playerName: '',
  opponentName: '',
  handSortMode: 'category',
  tringaEnabled: true,
  missaEnabled: true,
  derbaEnabled: true,
  lastCaptureBonus: true,
  dealerFinalBonus: false,
  strictOpeningTable: true,
  hez2UnchosenDestination: 'deck',
  capturedCardScoring: 'marginOver20',
  targetScore: 41,
  botDifficulty: 'normal',
  botSpeed: 'normal',
  animationLevel: 'normal',
  soundEnabled: true,
  language: 'en',
}

export const PLAYER_NAMES: Record<PlayerId, string> = {
  player: 'You',
  bot: 'Bot',
}
