import { useEffect, useMemo, useState } from 'react'
import { ArrowLeft, CheckCircle2, Clipboard, Eye, Link, Loader2, Users, Wifi } from 'lucide-react'
import { GameScreen } from './GameScreen'
import { createNewGame, createRoundStats } from '../game/gameState'
import { canUseSupabaseOnline, createSupabaseOnlineAdapter } from '../game/online/supabaseAdapter'
import type { OnlineAdapter } from '../game/online/types'
import type { GameMode, GameSettings, MultiplayerRoomState, RondaGameState } from '../game/types'
import { cn } from '../utils/classNames'
import { t } from '../utils/i18n'

interface OnlineScreenProps {
  settings: GameSettings
  initialRoomCode?: string
  initialSpectatorMode?: boolean
  onBack: () => void
}

const cleanName = (name: string, fallback: string): string => name.trim().slice(0, 16) || fallback

const withSeatName = (
  state: RondaGameState,
  playerId: MultiplayerRoomState['localPlayerId'],
  name: string,
  fallback: string,
): RondaGameState => {
  const nextName = cleanName(name, fallback)

  return {
    ...state,
    settings: {
      ...state.settings,
      [playerId === 'player' ? 'playerName' : 'opponentName']: nextName,
    },
    players: {
      ...state.players,
      [playerId]: {
        ...state.players[playerId],
        name: nextName,
      },
    },
  }
}

const withLobby = (state: RondaGameState): RondaGameState => ({
  ...state,
  lobby: {
    ready: {
      player: false,
      bot: false,
    },
    started: false,
  },
  quickChat: state.quickChat ?? [],
})

const normalizeOnlineState = (state: RondaGameState): RondaGameState => ({
  ...state,
  stats: state.stats ?? {
    player: createRoundStats(),
    bot: createRoundStats(),
  },
  quickChat: state.quickChat ?? [],
})

const createRoomLink = (roomCode: string, spectator = false): string => {
  if (typeof window === 'undefined') return roomCode

  const url = new URL(window.location.href)
  url.searchParams.set('room', roomCode)
  if (spectator) {
    url.searchParams.set('watch', '1')
  } else {
    url.searchParams.delete('watch')
  }

  return url.toString()
}

export function OnlineScreen({ settings, initialRoomCode = '', initialSpectatorMode = false, onBack }: OnlineScreenProps) {
  const [mode, setMode] = useState<GameMode>('hez2')
  const [joinCode, setJoinCode] = useState(initialRoomCode)
  const [adapter, setAdapter] = useState<OnlineAdapter | undefined>()
  const [room, setRoom] = useState<MultiplayerRoomState | undefined>()
  const [gameState, setGameState] = useState<RondaGameState | undefined>()
  const [spectatorMode, setSpectatorMode] = useState(initialSpectatorMode)
  const [error, setError] = useState<string | undefined>()
  const [busy, setBusy] = useState(false)
  const language = settings.language
  const configured = canUseSupabaseOnline()

  useEffect(() => {
    if (!adapter) return undefined
    const unsubscribeState = adapter.onState((state) => setGameState(normalizeOnlineState(state)))
    const unsubscribeStatus = adapter.onStatus(setRoom)

    return () => {
      unsubscribeState()
      unsubscribeStatus()
    }
  }, [adapter])

  useEffect(
    () => () => {
      adapter?.close()
    },
    [adapter],
  )

  const roomStatusLabel = useMemo(() => {
    if (!room) return undefined
    if (room.status === 'connected') return t(language, 'connected')
    if (room.status === 'creating') return t(language, 'waitingForPlayer')
    if (room.status === 'joining') return t(language, 'joinRoom')
    return room.status
  }, [language, room])

  const createRoom = async () => {
    setBusy(true)
    setError(undefined)
    setSpectatorMode(false)

    try {
      const nextAdapter = createSupabaseOnlineAdapter()
      const initialState = withLobby(
        withSeatName(
          withSeatName(createNewGame(mode, settings), 'player', settings.playerName, 'Player 1'),
          'bot',
          settings.opponentName,
          'Player 2',
        ),
      )
      const nextRoom = await nextAdapter.createRoom(mode, initialState)
      setAdapter(nextAdapter)
      setRoom(nextRoom)
      setGameState(initialState)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusy(false)
    }
  }

  const joinRoom = async (asSpectator = false) => {
    setBusy(true)
    setError(undefined)
    setSpectatorMode(asSpectator)

    try {
      const nextAdapter = createSupabaseOnlineAdapter()
      const nextRoom = await nextAdapter.joinRoom(joinCode)
      if (!nextAdapter.latestState) throw new Error('Room has no saved game state')
      const latestState = normalizeOnlineState(nextAdapter.latestState)
      const joinedState = asSpectator
        ? latestState
        : withSeatName(latestState, nextRoom.localPlayerId, settings.playerName, 'Player 2')
      setAdapter(nextAdapter)
      setRoom(nextRoom)
      setGameState(joinedState)
      if (!asSpectator) {
        await nextAdapter.send({
          type: 'state-sync',
          state: joinedState,
          senderId: 'local',
          sentAt: Date.now(),
        })
      }
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : String(caught))
    } finally {
      setBusy(false)
    }
  }

  const sendState = (state: RondaGameState) => {
    setGameState(state)
    void adapter?.send({
      type: 'state-sync',
      state,
      senderId: 'local',
      sentAt: Date.now(),
    })
  }

  const markReady = () => {
    if (!room || !gameState || spectatorMode) return

    const ready = {
      ...(gameState.lobby?.ready ?? { player: false, bot: false }),
      [room.localPlayerId]: true,
    }
    sendState({
      ...gameState,
      lobby: {
        ready,
        started: ready.player && ready.bot,
      },
    })
  }

  const effectiveRoom = room && spectatorMode
    ? {
        ...room,
        localPlayerId: 'player' as const,
        remotePlayerId: 'bot' as const,
        spectator: true,
      }
    : room

  if (adapter && effectiveRoom && gameState && gameState.lobby?.started === false) {
    return (
      <OnlineLobby
        room={effectiveRoom}
        state={gameState}
        language={language}
        spectator={spectatorMode}
        onReady={markReady}
        onBack={onBack}
      />
    )
  }

  if (adapter && effectiveRoom && gameState) {
    return (
      <GameScreen
        mode={gameState.mode}
        settings={gameState.settings}
        initialState={gameState}
        syncedState={gameState}
        localPlayerId={effectiveRoom.localPlayerId}
        onlineRoom={effectiveRoom}
        disableBot
        spectator={spectatorMode}
        onLocalStateChange={sendState}
        onStateSaved={setGameState}
        onHome={onBack}
      />
    )
  }

  return (
    <main className="relative min-h-svh overflow-hidden bg-emerald-950 px-4 py-5 text-white">
      <div className="absolute inset-0 opacity-35 moroccan-page-pattern" />
      <div className="relative z-10 mx-auto grid w-full max-w-2xl gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm font-bold text-amber-50 backdrop-blur transition hover:bg-white/20"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
            {t(language, 'back')}
          </button>
          <div className="flex items-center gap-2 text-amber-100">
            <Wifi className="h-5 w-5" />
            <span className="text-sm font-black uppercase tracking-normal">{t(language, 'onlineMultiplayer')}</span>
          </div>
        </div>

        {!configured && (
          <section className="rounded-lg border border-amber-100/25 bg-amber-200/15 p-4 text-sm font-bold leading-6 text-amber-50 shadow-card backdrop-blur-md">
            {t(language, 'onlineUnavailable')}
          </section>
        )}

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <div className="mb-3 flex items-center gap-2 text-amber-100">
            <Users className="h-5 w-5" />
            <h1 className="text-2xl font-black text-white">{t(language, 'createRoom')}</h1>
          </div>
          <div className="grid grid-cols-2 gap-2 rounded-lg bg-emerald-950/35 p-1">
            <ModeButton active={mode === 'classic'} onClick={() => setMode('classic')}>
              {t(language, 'classic')}
            </ModeButton>
            <ModeButton active={mode === 'hez2'} onClick={() => setMode('hez2')}>
              {t(language, 'hez2')}
            </ModeButton>
          </div>
          <button
            type="button"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-300 px-4 py-3 text-sm font-black text-emerald-950 shadow-card transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-45"
            disabled={!configured || busy}
            onClick={createRoom}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wifi className="h-4 w-4" />}
            {t(language, 'createRoom')}
          </button>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(language, 'joinRoom')}</h2>
          <label className="mt-3 grid gap-2 text-sm font-bold text-amber-50/85">
            {t(language, 'roomCode')}
            <input
              value={joinCode}
              onChange={(event) => setJoinCode(event.target.value.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 5))}
              className="rounded-lg border border-white/15 bg-emerald-950/45 px-3 py-3 text-center text-2xl font-black uppercase tracking-[0.22em] text-white outline-none transition focus:border-amber-200"
              placeholder="ABCDE"
              inputMode="text"
            />
          </label>
          <button
            type="button"
            className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-cyan-100/25 bg-cyan-100/15 px-4 py-3 text-sm font-black text-cyan-50 shadow-card transition hover:bg-cyan-100/25 disabled:cursor-not-allowed disabled:opacity-45"
            disabled={!configured || busy || joinCode.length < 5}
            onClick={() => void joinRoom(false)}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Clipboard className="h-4 w-4" />}
            {t(language, 'joinRoom')}
          </button>
          <button
            type="button"
            className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-lg border border-violet-100/25 bg-violet-100/15 px-4 py-3 text-sm font-black text-violet-50 shadow-card transition hover:bg-violet-100/25 disabled:cursor-not-allowed disabled:opacity-45"
            disabled={!configured || busy || joinCode.length < 5}
            onClick={() => void joinRoom(true)}
          >
            {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Eye className="h-4 w-4" />}
            {t(language, 'watchRoom')}
          </button>
        </section>

        {(room?.roomCode || roomStatusLabel || error) && (
          <section className="rounded-lg border border-white/15 bg-emerald-950/45 p-4 shadow-card backdrop-blur-md">
            {room?.roomCode && (
              <div className="flex items-center justify-between gap-3">
                <div>
                  <div className="text-xs font-black uppercase tracking-normal text-amber-100">
                    {t(language, 'roomCode')}
                  </div>
                  <div className="mt-1 text-3xl font-black tracking-[0.18em] text-white">{room.roomCode}</div>
                </div>
                <button
                  type="button"
                  className="rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-xs font-black text-amber-50 transition hover:bg-white/20"
                  onClick={() => void navigator.clipboard?.writeText(room.roomCode ?? '')}
                >
                  {t(language, 'copyCode')}
                </button>
              </div>
            )}
            {roomStatusLabel && <div className="mt-3 text-sm font-bold text-cyan-50/75">{roomStatusLabel}</div>}
            {error && <div className="mt-3 text-sm font-bold leading-6 text-red-100">{error}</div>}
          </section>
        )}
      </div>
    </main>
  )
}

function ModeButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: React.ReactNode
}) {
  return (
    <button
      type="button"
      className={cn(
        'rounded-lg px-3 py-2 text-sm font-black transition',
        active ? 'bg-amber-300 text-emerald-950 shadow-card' : 'text-amber-50/75 hover:bg-white/10',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}

function OnlineLobby({
  room,
  state,
  language,
  spectator,
  onReady,
  onBack,
}: {
  room: MultiplayerRoomState
  state: RondaGameState
  language: GameSettings['language']
  spectator: boolean
  onReady: () => void
  onBack: () => void
}) {
  const localReady = spectator ? false : state.lobby?.ready[room.localPlayerId]
  const playerReady = state.lobby?.ready.player ?? false
  const opponentReady = state.lobby?.ready.bot ?? false
  const roomCode = room.roomCode ?? ''

  return (
    <main className="relative min-h-svh overflow-hidden bg-emerald-950 px-4 py-5 text-white">
      <div className="absolute inset-0 opacity-35 moroccan-page-pattern" />
      <div className="relative z-10 mx-auto grid w-full max-w-2xl gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm font-bold text-amber-50 backdrop-blur transition hover:bg-white/20"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
            {t(language, 'back')}
          </button>
          <div className="rounded-full border border-amber-200/25 bg-amber-200/10 px-3 py-1 text-xs font-black uppercase tracking-normal text-amber-100">
            {t(language, 'roomLobby')}
          </div>
        </div>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <div className="text-xs font-black uppercase tracking-normal text-amber-100">{t(language, 'roomCode')}</div>
          <div className="mt-1 text-4xl font-black tracking-[0.18em] text-white">{roomCode}</div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-3 text-xs font-black text-amber-50 transition hover:bg-white/20"
              onClick={() => void navigator.clipboard?.writeText(createRoomLink(roomCode))}
            >
              <Link className="h-4 w-4" />
              {t(language, 'invite')}
            </button>
            <button
              type="button"
              className="inline-flex items-center justify-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-3 text-xs font-black text-amber-50 transition hover:bg-white/20"
              onClick={() => void navigator.clipboard?.writeText(createRoomLink(roomCode, true))}
            >
              <Eye className="h-4 w-4" />
              {t(language, 'spectatorLink')}
            </button>
          </div>
        </section>

        <section className="grid grid-cols-2 gap-3">
          <LobbySeat
            label={state.players.player.name || t(language, 'playerOne')}
            ready={playerReady}
          />
          <LobbySeat
            label={state.players.bot.name || t(language, 'playerTwo')}
            ready={opponentReady}
          />
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 text-center shadow-card backdrop-blur-md">
          <div className="text-sm font-bold leading-6 text-amber-50/75">
            {spectator ? t(language, 'spectatorWaiting') : t(language, 'readyHint')}
          </div>
          {!spectator && (
            <button
              type="button"
              className="mt-4 inline-flex w-full items-center justify-center gap-2 rounded-lg bg-amber-300 px-4 py-3 text-sm font-black text-emerald-950 shadow-card transition hover:bg-amber-200 disabled:cursor-not-allowed disabled:opacity-50"
              disabled={localReady}
              onClick={onReady}
            >
              <CheckCircle2 className="h-4 w-4" />
              {localReady ? t(language, 'ready') : t(language, 'readyUp')}
            </button>
          )}
        </section>
      </div>
    </main>
  )
}

function LobbySeat({ label, ready }: { label: string; ready: boolean }) {
  return (
    <div className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
      <div className="truncate text-sm font-black text-white">{label}</div>
      <div
        className={cn(
          'mt-3 rounded-full border px-3 py-1 text-center text-xs font-black uppercase tracking-normal',
          ready ? 'border-emerald-100/30 bg-emerald-200/20 text-emerald-50' : 'border-white/10 bg-white/5 text-amber-50/55',
        )}
      >
        {ready ? 'Ready' : 'Waiting'}
      </div>
    </div>
  )
}
