import type { RealtimeChannel } from '@supabase/supabase-js'
import type { GameMode, MultiplayerRoomState, PlayerId, RondaGameState } from '../types'
import { getSupabaseClient, isSupabaseConfigured } from './supabaseClient'
import type { OnlineAdapter, OnlineMessage } from './types'

interface RoomRow {
  code: string
  mode: GameMode
  state: RondaGameState
  status: 'waiting' | 'playing' | 'closed'
  updated_at?: string
}

const createRoomCode = (): string =>
  Array.from({ length: 5 }, () => 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'[Math.floor(Math.random() * 32)]).join('')

const createClientId = (): string => crypto.randomUUID?.() ?? `${Date.now()}-${Math.random()}`

const toRoomState = (
  row: RoomRow,
  localPlayerId: PlayerId,
  status: MultiplayerRoomState['status'],
): MultiplayerRoomState => ({
  roomCode: row.code,
  status,
  localPlayerId,
  remotePlayerId: localPlayerId === 'player' ? 'bot' : 'player',
  lastSyncAt: Date.now(),
})

export const canUseSupabaseOnline = isSupabaseConfigured

export const createSupabaseOnlineAdapter = (): OnlineAdapter => {
  const supabase = getSupabaseClient()
  const clientId = createClientId()
  const stateHandlers = new Set<(state: RondaGameState) => void>()
  const statusHandlers = new Set<(room: MultiplayerRoomState) => void>()
  let channel: RealtimeChannel | undefined
  let room: MultiplayerRoomState = {
    status: 'disconnected',
    localPlayerId: 'player',
    remotePlayerId: 'bot',
  }
  let latestState: RondaGameState | undefined

  if (!supabase) {
    throw new Error('Supabase is not configured')
  }

  const notifyStatus = () => {
    for (const handler of statusHandlers) handler(room)
  }

  const connect = async (roomCode: string) => {
    if (channel) {
      await supabase.removeChannel(channel)
    }

    channel = supabase
      .channel(`ronda-room:${roomCode}`, {
        config: {
          broadcast: { self: false },
          presence: { key: clientId },
        },
      })
      .on('broadcast', { event: 'state-sync' }, ({ payload }) => {
        const message = payload as OnlineMessage
        if (message.type !== 'state-sync' || message.senderId === clientId) return
        latestState = message.state
        room = {
          ...room,
          lastSyncAt: message.sentAt,
        }
        for (const handler of stateHandlers) handler(message.state)
        notifyStatus()
      })

    await new Promise<void>((resolve) => {
      channel?.subscribe((status) => {
        if (status === 'SUBSCRIBED') {
          room = {
            ...room,
            status: 'connected',
            lastSyncAt: Date.now(),
          }
          notifyStatus()
          resolve()
        }

        if (status === 'CHANNEL_ERROR' || status === 'TIMED_OUT' || status === 'CLOSED') {
          room = {
            ...room,
            status: 'disconnected',
          }
          notifyStatus()
          resolve()
        }
      })
    })
  }

  return {
    get room() {
      return room
    },
    get latestState() {
      return latestState
    },
    async createRoom(mode, state) {
      latestState = state

      for (let attempt = 0; attempt < 4; attempt += 1) {
        const code = createRoomCode()
        const { data, error } = await supabase
          .from('ronda_rooms')
          .insert({
            code,
            mode,
            state,
            status: 'waiting',
          })
          .select('code, mode, state, status, updated_at')
          .single()

        if (!error && data) {
          room = toRoomState(data as RoomRow, 'player', 'creating')
          notifyStatus()
          await connect(code)
          return room
        }

        if (error?.code !== '23505') {
          throw error
        }
      }

      throw new Error('Could not create a unique room code')
    },
    async joinRoom(roomCode) {
      const code = roomCode.trim().toUpperCase()
      const { data, error } = await supabase
        .from('ronda_rooms')
        .select('code, mode, state, status, updated_at')
        .eq('code', code)
        .single()

      if (error || !data) {
        throw error ?? new Error('Room not found')
      }

      latestState = (data as RoomRow).state
      room = toRoomState(data as RoomRow, 'bot', 'joining')
      notifyStatus()
      await supabase.from('ronda_rooms').update({ status: 'playing' }).eq('code', code)
      await connect(code)
      return room
    },
    onState(handler) {
      stateHandlers.add(handler)
      return () => {
        stateHandlers.delete(handler)
      }
    },
    onStatus(handler) {
      statusHandlers.add(handler)
      return () => {
        statusHandlers.delete(handler)
      }
    },
    async send(message) {
      if (message.type === 'state-sync') {
        latestState = message.state
        room = {
          ...room,
          lastSyncAt: message.sentAt,
        }
        notifyStatus()

        if (room.roomCode) {
          await supabase
            .from('ronda_rooms')
            .update({
              state: message.state,
              status: 'playing',
            })
            .eq('code', room.roomCode)
        }
      }

      if (channel) {
        await channel.send({
          type: 'broadcast',
          event: message.type === 'state-sync' ? 'state-sync' : 'room-event',
          payload: message.type === 'state-sync' ? { ...message, senderId: clientId } : message,
        })
      }
    },
    close() {
      if (channel) {
        void supabase.removeChannel(channel)
        channel = undefined
      }
      room = {
        status: 'disconnected',
        localPlayerId: 'player',
        remotePlayerId: 'bot',
      }
      notifyStatus()
    },
  }
}
