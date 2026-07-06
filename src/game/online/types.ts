import type { GameMode, MultiplayerRoomState, PlayerId, RondaGameState } from '../types'

export type OnlineMessage =
  | { type: 'create-room'; playerId: PlayerId }
  | { type: 'join-room'; playerId: PlayerId; roomCode: string }
  | { type: 'state-sync'; state: RondaGameState; senderId: string; sentAt: number }
  | { type: 'player-action'; action: string; cardId?: string; sentAt: number }
  | { type: 'leave-room'; playerId: PlayerId }

export interface OnlineAdapter {
  room: MultiplayerRoomState
  latestState?: RondaGameState
  createRoom: (mode: GameMode, state: RondaGameState) => Promise<MultiplayerRoomState>
  joinRoom: (roomCode: string) => Promise<MultiplayerRoomState>
  onState: (handler: (state: RondaGameState) => void) => () => void
  onStatus: (handler: (room: MultiplayerRoomState) => void) => () => void
  send: (message: OnlineMessage) => Promise<void>
  close: () => void
}
