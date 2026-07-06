import type { MultiplayerRoomState } from '../types'
import type { OnlineAdapter, OnlineMessage } from './types'

const createLocalRoom = (): MultiplayerRoomState => ({
  status: 'local-only',
  localPlayerId: 'player',
  remotePlayerId: 'bot',
})

export const createLocalOnlineAdapter = (): OnlineAdapter => {
  let room = createLocalRoom()

  return {
    get room() {
      return room
    },
    latestState: undefined,
    async createRoom(_mode, state) {
      this.latestState = state
      room = {
        ...room,
        status: 'creating',
        roomCode: Math.random().toString(36).slice(2, 7).toUpperCase(),
        lastSyncAt: Date.now(),
      }
      return room
    },
    async joinRoom(roomCode: string) {
      room = {
        ...room,
        status: 'joining',
        roomCode,
        lastSyncAt: Date.now(),
      }
      return room
    },
    onState() {
      return () => undefined
    },
    onStatus() {
      return () => undefined
    },
    async send(message: OnlineMessage) {
      if (message.type === 'state-sync') {
        this.latestState = message.state
      }
      void message
      room = {
        ...room,
        lastSyncAt: Date.now(),
      }
    },
    close() {
      room = createLocalRoom()
    },
  }
}
