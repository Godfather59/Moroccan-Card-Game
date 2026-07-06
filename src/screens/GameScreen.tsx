import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ChevronDown, Clipboard, Hand, Home, Link, MessageCircle, Sparkles } from 'lucide-react'
import { Card } from '../components/Card'
import { GameHistory } from '../components/GameHistory'
import { PlayerHand } from '../components/PlayerHand'
import { ScoreBoard } from '../components/ScoreBoard'
import { Table } from '../components/Table'
import { chooseBotMove } from '../game/bot'
import {
  canRecycleHez2Discard,
  chooseHez2Suit,
  createNewGame,
  canPassHez2Turn,
  drawHez2Cards,
  getOpponent,
  getHez2PlayableCards,
  getHez2TopCard,
  getPossibleCaptureIds,
  playCard,
  playHez2Card,
  passHez2Turn,
  startNextRound,
} from '../game/gameState'
import {
  chooseHez2BotCard,
  getCapturePotential,
  getHez2PlayReason,
  getSuitLabel,
  type Hez2PlayReason,
} from '../game/rules'
import {
  SUITS,
  type Card as RondaCard,
  type GameMode,
  type GameSettings,
  type MultiplayerRoomState,
  type PlayerId,
  type RondaGameState,
  type Suit,
} from '../game/types'
import { cn } from '../utils/classNames'
import { t, type TranslationKey } from '../utils/i18n'
import { playSound, playSoundForEvent } from '../utils/sound'
import { saveGameState } from '../utils/storage'

interface GameScreenProps {
  mode: GameMode
  settings: GameSettings
  initialState?: RondaGameState
  syncedState?: RondaGameState
  localPlayerId?: PlayerId
  onlineRoom?: MultiplayerRoomState
  disableBot?: boolean
  spectator?: boolean
  onLocalStateChange?: (state: RondaGameState) => void
  onStateSaved?: (state: RondaGameState) => void
  onHome: () => void
}

const spotlightTypes = new Set([
  'missa',
  'derba',
  'ronda',
  'tringa',
  'hez2',
  'draw',
  'shuffle',
  'suit',
  'skip',
  'pass',
])

const botDelayBySpeed = {
  fast: 260,
  normal: 780,
  slow: 1300,
} satisfies Record<GameSettings['botSpeed'], number>

const quickChatOptions = ['Salam', 'Zwin', 'Hahaha', 'Good move', 'Rematch?']

const emptyStats = {
  captures: 0,
  biggestCapture: 0,
  missa: 0,
  derba: 0,
  hez2: 0,
}

const hez2ReasonKeys = {
  'draw-two-stack': 'reasonStack2',
  'same-rank': 'reasonSameRank',
  'same-suit': 'reasonSameSuit',
  'same-rank-suit': 'reasonSameRankSuit',
  hez2: 'reasonHez2',
  stop: 'reasonStop',
  'choose-suit': 'reasonChooseSuit',
} satisfies Record<Hez2PlayReason, TranslationKey>

const getHez2ReasonLabel = (reason: Hez2PlayReason, language: GameSettings['language']): string =>
  t(language, hez2ReasonKeys[reason])

const replaceAllSeatLabels = (message: string, labels: { player: string; bot: string }): string =>
  message
    .replace(/\bYou\b/g, '__RONDA_PLAYER__')
    .replace(/\bBot\b/g, '__RONDA_BOT__')
    .replace(/__RONDA_PLAYER__/g, labels.player)
    .replace(/__RONDA_BOT__/g, labels.bot)

const replaceLegacySuitLabels = (message: string): string =>
  message.replace(/\bKhal\b/g, getSuitLabel('khal')).replace(/\bkhal\b/g, getSuitLabel('khal'))

export function GameScreen({
  mode,
  settings,
  initialState,
  syncedState,
  localPlayerId = 'player',
  onlineRoom,
  disableBot = false,
  spectator = false,
  onLocalStateChange,
  onStateSaved,
  onHome,
}: GameScreenProps) {
  const [localState, setLocalState] = useState(() => initialState ?? createNewGame(mode, settings))
  const state = syncedState ?? localState
  const [previewCard, setPreviewCard] = useState<RondaCard | undefined>()
  const [zoomCard, setZoomCard] = useState<RondaCard | undefined>()
  const [showMobileDetails, setShowMobileDetails] = useState(false)
  const lastSoundEventId = useRef<string | undefined>(undefined)
  const animationsEnabled = state.settings.animationLevel !== 'off'
  const opponentId = getOpponent(localPlayerId)
  const isOnline = Boolean(onlineRoom)
  const quickChat = state.quickChat ?? []
  const localStats = state.stats?.[localPlayerId] ?? emptyStats
  const opponentStats = state.stats?.[opponentId] ?? emptyStats
  const localDisplayName = state.players[localPlayerId].name.trim() || t(state.settings.language, 'you')
  const opponentDisplayName =
    state.players[opponentId].name.trim() || (isOnline ? t(state.settings.language, 'opponent') : t(state.settings.language, 'bot'))
  const playerSeatName = localPlayerId === 'player' ? localDisplayName : opponentDisplayName
  const botSeatName = localPlayerId === 'bot' ? localDisplayName : opponentDisplayName
  const winnerDisplayName = state.winner
    ? state.winner === localPlayerId
      ? localDisplayName
      : opponentDisplayName
    : undefined
  const formatEventMessage = useCallback(
    (message: string) => {
      return replaceLegacySuitLabels(replaceAllSeatLabels(message, {
        player: playerSeatName,
        bot: botSeatName,
      }))
    },
    [botSeatName, playerSeatName],
  )

  const commitLocalState = useCallback((updater: (current: RondaGameState) => RondaGameState) => {
    if (syncedState) {
      const next = updater(syncedState)
      if (next !== syncedState) {
        onLocalStateChange?.(next)
      }
      return
    }

    setLocalState((current) => {
      const next = updater(current)
      if (next !== current) {
        onLocalStateChange?.(next)
      }
      return next
    })
  }, [onLocalStateChange, syncedState])

  useEffect(() => {
    if (
      disableBot ||
      state.phase !== 'playing' ||
      state.currentPlayer !== 'bot' ||
      state.players.bot.hand.length === 0
    ) {
      return
    }

    const timer = window.setTimeout(() => {
      commitLocalState((current) => {
        if (current.phase !== 'playing' || current.currentPlayer !== 'bot') {
          return current
        }

        if (current.mode === 'hez2') {
          const topCard = getHez2TopCard(current)
          const card = topCard
            ? chooseHez2BotCard(
                current.players.bot.hand,
                topCard,
                current.activeSuit,
                current.drawPenalty,
                current.settings.botDifficulty,
              )
            : undefined

          if (card) return playHez2Card(current, 'bot', card.id)
          return current.deck.length > 0 || canRecycleHez2Discard(current)
            ? drawHez2Cards(current, 'bot')
            : passHez2Turn(current, 'bot')
        }

        const move = chooseBotMove(current, 'bot', current.settings.botDifficulty)
        return playCard(current, 'bot', move.card.id)
      })
    }, botDelayBySpeed[state.settings.botSpeed])

    return () => window.clearTimeout(timer)
  }, [commitLocalState, disableBot, state])

  useEffect(() => {
    saveGameState(state)
    onStateSaved?.(state)
  }, [onStateSaved, state])

  useEffect(() => {
    const event = state.events[0]
    if (!event || event.id === lastSoundEventId.current) return
    lastSoundEventId.current = event.id
    playSoundForEvent(event, state.settings.soundEnabled)
  }, [state.events, state.settings.soundEnabled])

  const playerActive = !spectator && state.phase === 'playing' && state.currentPlayer === localPlayerId
  const hez2TopCard = getHez2TopCard(state)
  const canDrawHez2 =
    state.mode === 'hez2' && playerActive && (state.deck.length > 0 || canRecycleHez2Discard(state))
  const canPassHez2 = canPassHez2Turn(state, localPlayerId)
  const isShuffling = state.events[0]?.type === 'shuffle'
  const playerCaptureCardIds = useMemo(
    () =>
      state.mode === 'hez2'
        ? new Set(getHez2PlayableCards(state, localPlayerId).map((card) => card.id))
        : new Set(
            state.players[localPlayerId].hand
              .filter((card) => getCapturePotential(card, state.table) > 0)
              .map((card) => card.id),
          ),
    [localPlayerId, state],
  )
  const playerCardHints = useMemo(() => {
    const hints = new Map<string, string>()
    if (state.mode !== 'hez2' || !playerActive || !hez2TopCard) return hints

    for (const card of state.players[localPlayerId].hand) {
      const reason = getHez2PlayReason({
        card,
        topCard: hez2TopCard,
        activeSuit: state.activeSuit,
        drawPenalty: state.drawPenalty,
      })
      if (reason) {
        hints.set(card.id, getHez2ReasonLabel(reason, state.settings.language))
      }
    }

    return hints
  }, [hez2TopCard, localPlayerId, playerActive, state])
  const tableCaptureIds = useMemo(
    () => (state.mode === 'classic' && previewCard ? getPossibleCaptureIds(state, previewCard) : new Set<string>()),
    [previewCard, state],
  )
  const spotlight = state.events.find((event) => spotlightTypes.has(event.type))

  const playPlayerCard = (card: RondaCard) => {
    if (!playerActive) return
    setPreviewCard(undefined)
    playSound('card', state.settings.soundEnabled)
    commitLocalState((current) =>
      current.mode === 'hez2'
        ? playHez2Card(current, localPlayerId, card.id, {
            autoChooseSuitForBot: !disableBot,
          })
        : playCard(current, localPlayerId, card.id),
    )
  }

  const handleDraw = () => {
    setPreviewCard(undefined)
    playSound('draw', state.settings.soundEnabled)
    commitLocalState((current) => drawHez2Cards(current, localPlayerId))
  }

  const handlePass = () => {
    setPreviewCard(undefined)
    commitLocalState((current) => passHez2Turn(current, localPlayerId))
  }

  const handleQuickChat = (text: string) => {
    if (spectator) return

    commitLocalState((current) => ({
      ...current,
      quickChat: [
        {
          id: `${Date.now()}-${localPlayerId}-${text}`,
          playerId: localPlayerId,
          name: localDisplayName,
          text,
          turn: current.turn,
          sentAt: Date.now(),
        },
        ...(current.quickChat ?? []),
      ].slice(0, 8),
    }))
  }

  const getRoomLink = (watch = false) => {
    const roomCode = onlineRoom?.roomCode
    if (!roomCode || typeof window === 'undefined') return roomCode ?? ''

    const url = new URL(window.location.href)
    url.searchParams.set('room', roomCode)
    if (watch) {
      url.searchParams.set('watch', '1')
    } else {
      url.searchParams.delete('watch')
    }

    return url.toString()
  }

  const renderScoreBoard = () => (
    <ScoreBoard
      state={state}
      onHome={onHome}
      onNewRound={() => {
        setPreviewCard(undefined)
        commitLocalState((current) => startNextRound(current))
      }}
      localPlayerId={localPlayerId}
      isOnline={isOnline}
    />
  )

  const renderHistory = () => (
    <GameHistory events={state.events} settings={state.settings} formatMessage={formatEventMessage} />
  )

  return (
    <main
      className={cn(
        'relative min-h-svh overflow-hidden bg-emerald-950 text-white',
        state.settings.animationLevel === 'off' && 'animation-off',
        state.settings.animationLevel === 'fancy' && 'animation-fancy',
      )}
    >
      <div className="absolute inset-0 opacity-35 moroccan-page-pattern" />
      <div className="absolute inset-x-0 top-0 h-52 bg-[radial-gradient(circle_at_50%_0%,rgba(249,199,79,0.18),transparent_58%)]" />

      <div className="relative z-10 mx-auto grid min-h-svh w-full min-w-0 max-w-6xl gap-2 px-3 py-2 sm:gap-3 sm:px-5 sm:py-4">
        <div className="hidden sm:block">{renderScoreBoard()}</div>
        {!isOnline && (
          <section className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-white/15 bg-white/10 p-2 shadow-card backdrop-blur-sm sm:hidden">
            <button
              type="button"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/10 text-amber-50 transition hover:bg-white/20"
              onClick={onHome}
              aria-label={t(state.settings.language, 'home')}
            >
              <Home className="h-4 w-4" />
            </button>
            <div className="min-w-0 text-center">
              <div className="truncate text-[0.62rem] font-black uppercase tracking-normal text-amber-100/70">
                {state.mode === 'hez2' ? t(state.settings.language, 'hez2') : t(state.settings.language, 'classic')}
              </div>
              <div className="truncate text-sm font-black text-white">
                {playerActive ? t(state.settings.language, 'yourTurn') : t(state.settings.language, 'waiting')}
              </div>
            </div>
            <button
              type="button"
              className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-black text-amber-50 transition hover:bg-white/20"
              onClick={() => setShowMobileDetails((visible) => !visible)}
            >
              {t(state.settings.language, 'history')}
              <ChevronDown className={cn('h-3.5 w-3.5 transition', showMobileDetails && 'rotate-180')} />
            </button>
          </section>
        )}
        {onlineRoom?.roomCode && (
          <section className="flex min-w-0 items-center justify-between gap-2 rounded-lg border border-cyan-100/20 bg-cyan-100/10 p-2 text-cyan-50 shadow-card backdrop-blur-sm sm:px-3 sm:py-2">
            <button
              type="button"
              className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-white/15 bg-white/10 text-amber-50 transition hover:bg-white/20 sm:hidden"
              onClick={onHome}
              aria-label={t(state.settings.language, 'home')}
            >
              <Home className="h-4 w-4" />
            </button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-[0.6rem] font-black uppercase tracking-normal text-cyan-100/75 sm:text-[0.65rem]">
                {t(state.settings.language, 'roomCode')} ·{' '}
                {onlineRoom.localPlayerId === 'player'
                  ? t(state.settings.language, 'playerOne')
                  : t(state.settings.language, 'playerTwo')}
              </div>
              <div className="mt-0.5 truncate text-2xl font-black tracking-[0.14em] text-white sm:text-xl sm:tracking-[0.18em]">
                {onlineRoom.roomCode}
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-1.5">
              <button
                type="button"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-black text-amber-50 transition hover:bg-white/20 sm:px-3"
                onClick={() => void navigator.clipboard?.writeText(onlineRoom.roomCode ?? '')}
              >
                <Clipboard className="h-3.5 w-3.5" />
                <span className="hidden min-[390px]:inline">{t(state.settings.language, 'copyCode')}</span>
              </button>
              <button
                type="button"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-black text-amber-50 transition hover:bg-white/20 sm:px-3"
                onClick={() => void navigator.clipboard?.writeText(getRoomLink())}
              >
                <Link className="h-3.5 w-3.5" />
                <span className="hidden min-[460px]:inline">{t(state.settings.language, 'invite')}</span>
              </button>
              <button
                type="button"
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-white/15 bg-white/10 px-2.5 text-xs font-black text-amber-50 transition hover:bg-white/20 sm:hidden"
                onClick={() => setShowMobileDetails((visible) => !visible)}
              >
                {t(state.settings.language, 'history')}
                <ChevronDown className={cn('h-3.5 w-3.5 transition', showMobileDetails && 'rotate-180')} />
              </button>
            </div>
          </section>
        )}
        {isOnline && (
          <section className="grid gap-2 rounded-lg border border-white/10 bg-white/5 p-2 shadow-card backdrop-blur-sm">
            <div className="flex min-w-0 items-center justify-between gap-2">
              <div className="flex min-w-0 items-center gap-2 text-xs font-black uppercase tracking-normal text-amber-100">
                <MessageCircle className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{t(state.settings.language, 'quickChat')}</span>
              </div>
              {onlineRoom?.roomCode && (
                <button
                  type="button"
                  className="shrink-0 rounded-full border border-white/10 bg-white/10 px-2 py-1 text-[0.62rem] font-black uppercase tracking-normal text-amber-50/70"
                  onClick={() => void navigator.clipboard?.writeText(getRoomLink(true))}
                >
                  {t(state.settings.language, 'spectatorLink')}
                </button>
              )}
            </div>
            <div className="flex min-w-0 gap-2 overflow-x-auto pb-1">
              {!spectator &&
                quickChatOptions.map((message) => (
                  <button
                    key={message}
                    type="button"
                    className="shrink-0 rounded-full border border-cyan-100/20 bg-cyan-100/10 px-3 py-1.5 text-xs font-black text-cyan-50 transition hover:bg-cyan-100/20"
                    onClick={() => handleQuickChat(message)}
                  >
                    {message}
                  </button>
                ))}
              {quickChat.map((message) => (
                <div
                  key={message.id}
                  className="shrink-0 rounded-full border border-amber-100/20 bg-amber-100/10 px-3 py-1.5 text-xs font-bold text-amber-50"
                >
                  <span className="font-black">{formatEventMessage(message.name)}:</span> {message.text}
                </div>
              ))}
            </div>
          </section>
        )}
        <div className="hidden sm:block">{renderHistory()}</div>
        {showMobileDetails && (
          <div className="grid gap-2 sm:hidden">
            {renderScoreBoard()}
            {renderHistory()}
          </div>
        )}

        <section className="grid min-w-0 gap-2 rounded-lg border border-white/10 bg-white/5 p-2 backdrop-blur-sm">
          <div className="flex items-center justify-between px-1">
            <Pile
              label={
                isOnline
                  ? state.mode === 'hez2'
                    ? t(state.settings.language, 'opponentHand')
                    : t(state.settings.language, 'opponentPile')
                  : state.mode === 'hez2'
                    ? t(state.settings.language, 'botHand')
                    : t(state.settings.language, 'botPile')
              }
              count={state.mode === 'hez2' ? state.players[opponentId].hand.length : state.players[opponentId].captured.length}
              align="left"
              cardLabel={t(
                state.settings.language,
                (state.mode === 'hez2' ? state.players[opponentId].hand.length : state.players[opponentId].captured.length) === 1
                  ? 'card'
                  : 'cards',
              )}
            />
            <TurnPill
              active={state.currentPlayer === opponentId}
              label={
                state.currentPlayer === opponentId
                  ? isOnline
                    ? t(state.settings.language, 'opponentTurn')
                    : t(state.settings.language, 'botThinking')
                  : isOnline
                    ? t(state.settings.language, 'opponent')
                    : t(state.settings.language, 'bot')
              }
            />
          </div>
          <div className="flex min-h-[86px] items-center justify-center gap-1.5 overflow-hidden sm:min-h-[104px] sm:gap-2">
            {state.players[opponentId].hand.length === 0 ? (
              <span className="text-xs font-bold uppercase tracking-normal text-amber-50/55">
                {t(state.settings.language, 'noCards')}
              </span>
            ) : (
              state.players[opponentId].hand.map((card, index) => (
                <Card
                  key={card.id}
                  hidden
                  compact
                  animateDeal={animationsEnabled && state.events[0]?.type === 'deal'}
                  animationsEnabled={animationsEnabled}
                  index={index}
                />
              ))
            )}
          </div>
        </section>

        <section className="relative grid min-w-0 content-center gap-3">
          {spotlight && (
            <div
              key={spotlight.id}
              className="pointer-events-none mx-auto max-w-full animate-pulseGlow rounded-full border border-amber-200/40 bg-amber-200 px-4 py-1.5 text-center text-xs font-black uppercase tracking-normal text-emerald-950 shadow-glow sm:px-5 sm:py-2 sm:text-sm"
            >
              {formatEventMessage(spotlight.message)}
            </div>
          )}

          {state.mode === 'hez2' ? (
            <section className="relative grid min-h-[180px] min-w-0 place-items-center rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md sm:min-h-[230px]">
              <div className="absolute inset-0 rounded-lg opacity-35 moroccan-panel-pattern" />
              {isShuffling && animationsEnabled && <ShuffleBurst />}
              <div className="relative flex items-center justify-center gap-5">
                <div className="grid gap-2 text-center">
                  <Card hidden animateDeal={false} animationsEnabled={animationsEnabled} />
                  <span className="text-xs font-black uppercase tracking-normal text-amber-50/65">
                    {state.deck.length} {t(state.settings.language, 'deck')}
                  </span>
                </div>
                <div className="grid gap-2 text-center">
                  {hez2TopCard && (
                    <Card
                      card={hez2TopCard}
                      animateDeal={animationsEnabled && state.events[0]?.type === 'deal'}
                      animationsEnabled={animationsEnabled}
                      onInspect={setZoomCard}
                    />
                  )}
                  <span className="text-xs font-black uppercase tracking-normal text-amber-50/65">
                    {t(state.settings.language, 'suit')}:{' '}
                    {state.activeSuit ? getSuitLabel(state.activeSuit) : t(state.settings.language, 'any')}
                  </span>
                </div>
              </div>
              {state.drawPenalty > 0 && (
                <div className="absolute right-3 top-3 rounded-full border border-red-200/50 bg-red-500/25 px-3 py-1 text-xs font-black text-red-50">
                  {t(state.settings.language, 'draw')} {state.drawPenalty}
                </div>
              )}
            </section>
          ) : (
            <Table
              cards={state.table}
              highlightedIds={tableCaptureIds}
              animateCards={animationsEnabled && state.events[0]?.type === 'deal'}
              animationsEnabled={animationsEnabled}
              onInspect={setZoomCard}
            />
          )}

          <div className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-emerald-950/35 p-3 backdrop-blur-sm">
            <Pile
              label={state.mode === 'hez2' ? t(state.settings.language, 'yourHand') : t(state.settings.language, 'yourPile')}
              count={state.mode === 'hez2' ? state.players[localPlayerId].hand.length : state.players[localPlayerId].captured.length}
              align="left"
              cardLabel={t(
                state.settings.language,
                (state.mode === 'hez2' ? state.players[localPlayerId].hand.length : state.players[localPlayerId].captured.length) === 1
                  ? 'card'
                  : 'cards',
              )}
            />
            <div className="flex items-center gap-2">
              {state.mode === 'hez2' && (
                <button
                  type="button"
                  className={cn(
                    'inline-flex items-center gap-2 rounded-lg border px-3 py-2 text-sm font-black transition',
                    canDrawHez2 || canPassHez2
                      ? 'border-cyan-100/30 bg-cyan-100/20 text-cyan-50 hover:-translate-y-0.5 hover:bg-cyan-100/30'
                      : 'border-white/10 bg-white/5 text-white/35',
                  )}
                  disabled={!canDrawHez2 && !canPassHez2}
                  onClick={canPassHez2 ? handlePass : handleDraw}
                >
                  <Hand className="h-4 w-4" />
                  {canPassHez2
                    ? t(state.settings.language, 'pass')
                    : state.drawPenalty > 0
                      ? `${t(state.settings.language, 'draw')} ${state.drawPenalty}`
                      : t(state.settings.language, 'draw')}
                </button>
              )}
              <TurnPill
                active={playerActive}
                label={playerActive ? t(state.settings.language, 'yourTurn') : t(state.settings.language, 'waiting')}
              />
            </div>
          </div>
        </section>

        <section
          className={cn(
            'min-w-0 rounded-lg border border-white/10 bg-white/5 p-2 backdrop-blur-sm',
            state.mode === 'hez2' && state.phase === 'suit-choice' && 'pb-24',
          )}
        >
          {spectator ? (
            <div className="flex w-full min-w-0 items-end justify-start gap-2 overflow-x-auto px-2 pb-1 pt-4 sm:justify-center sm:gap-3">
              {state.players[localPlayerId].hand.map((card, index) => (
                <Card
                  key={card.id}
                  hidden
                  compact
                  animateDeal={animationsEnabled && state.events[0]?.type === 'deal'}
                  animationsEnabled={animationsEnabled}
                  index={index}
                />
              ))}
            </div>
          ) : (
            <PlayerHand
              cards={state.players[localPlayerId].hand}
              active={playerActive}
              selectedCardId={previewCard?.id}
              captureCardIds={playerCaptureCardIds}
              cardHints={playerCardHints}
              sortMode={state.settings.handSortMode}
              animateCards={state.events[0]?.type === 'deal'}
              animationsEnabled={animationsEnabled}
              onPlay={playPlayerCard}
              onInspect={setZoomCard}
              onPreview={setPreviewCard}
            />
          )}
        </section>
      </div>

      {zoomCard && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-emerald-950/80 p-4 backdrop-blur-md"
          onClick={() => setZoomCard(undefined)}
        >
          <div className="grid justify-items-center gap-4" onClick={(event) => event.stopPropagation()}>
            <Card card={zoomCard} large animateDeal={false} animationsEnabled={animationsEnabled} />
            <div className="rounded-full border border-amber-100/25 bg-white/10 px-4 py-1 text-sm font-black text-amber-50 shadow-card backdrop-blur">
              {zoomCard.rank} {getSuitLabel(zoomCard.suit)}
            </div>
            <button
              type="button"
              className="rounded-lg border border-white/15 bg-white/10 px-4 py-2 text-sm font-black text-amber-50 transition hover:bg-white/20"
              onClick={() => setZoomCard(undefined)}
            >
              {t(state.settings.language, 'close')}
            </button>
          </div>
        </div>
      )}

      {state.mode === 'hez2' && state.phase === 'suit-choice' && state.currentPlayer === localPlayerId && (
        <SuitChoiceModal
          language={state.settings.language}
          hand={state.players[localPlayerId].hand}
          activeSuit={state.activeSuit}
          animationsEnabled={animationsEnabled}
          onInspect={setZoomCard}
          onChoose={(suit) => commitLocalState((current) => chooseHez2Suit(current, localPlayerId, suit))}
        />
      )}

      {state.phase === 'round-over' && (
        <div className="fixed inset-0 z-30 grid place-items-center bg-emerald-950/70 p-4 backdrop-blur-sm">
          <div className="w-full max-w-md rounded-lg border border-amber-100/25 bg-white/10 p-5 text-center shadow-card backdrop-blur-md">
            <h2 className="text-3xl font-black text-white">
              {winnerDisplayName
                ? `${winnerDisplayName} ${t(state.settings.language, 'won')}`
                : t(state.settings.language, 'roundComplete')}
            </h2>
            <p className="mt-2 text-sm font-semibold leading-6 text-amber-50/75">
              {state.mode === 'hez2'
                ? `${winnerDisplayName ?? t(state.settings.language, 'roundComplete')} ${t(state.settings.language, 'finishedHand')}`
                : `${localDisplayName} ${t(state.settings.language, 'captured')} ${state.players[localPlayerId].captured.length} ${t(state.settings.language, 'cards')}. ${opponentDisplayName} ${t(state.settings.language, 'captured')} ${state.players[opponentId].captured.length} ${t(state.settings.language, 'cards')}.`}
            </p>
            <div className="mt-4 grid grid-cols-2 gap-2 text-left">
              <ScoreMini label={localDisplayName} score={state.players[localPlayerId].score} />
              <ScoreMini label={opponentDisplayName} score={state.players[opponentId].score} />
            </div>
            <div className="mt-3 grid grid-cols-2 gap-2 text-left sm:grid-cols-4">
              <RoundStat label={t(state.settings.language, 'biggestCapture')} value={Math.max(localStats.biggestCapture, opponentStats.biggestCapture)} />
              <RoundStat label="Missa" value={localStats.missa + opponentStats.missa} />
              <RoundStat label="Derba" value={localStats.derba + opponentStats.derba} />
              <RoundStat label="Hez 2" value={localStats.hez2 + opponentStats.hez2} />
            </div>
            <button
              type="button"
              className="mt-5 w-full rounded-lg bg-amber-300 px-4 py-3 text-sm font-black text-emerald-950 shadow-card transition hover:bg-amber-200"
              onClick={() => commitLocalState((current) => startNextRound(current))}
            >
              {state.winner ? t(state.settings.language, 'rematch') : t(state.settings.language, 'nextRound')}
            </button>
          </div>
        </div>
      )}
    </main>
  )
}

function SuitChoiceModal({
  language,
  hand,
  activeSuit,
  animationsEnabled,
  onInspect,
  onChoose,
}: {
  language: GameSettings['language']
  hand: RondaCard[]
  activeSuit?: Suit
  animationsEnabled: boolean
  onInspect: (card: RondaCard) => void
  onChoose: (suit: Suit) => void
}) {
  const suitCounts = new Map<Suit, number>(SUITS.map((suit) => [suit, hand.filter((card) => card.suit === suit).length]))

  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-0 z-40 flex justify-center px-3 pb-3">
      <div className="pointer-events-auto w-full max-w-2xl rounded-lg border border-amber-100/25 bg-emerald-950/95 p-3 shadow-card backdrop-blur-sm">
        <div className="mb-3 flex items-center justify-center gap-2 text-amber-100">
          <Sparkles className="h-4 w-4" />
          <h2 className="text-sm font-black uppercase tracking-normal text-white">{t(language, 'chooseSuit')}</h2>
        </div>
        <div className="mb-3 flex min-w-0 gap-2 overflow-x-auto rounded-lg border border-white/10 bg-white/5 p-2">
          {hand.map((card, index) => (
            <Card
              key={card.id}
              card={card}
              compact
              highlighted={card.suit === activeSuit}
              animateDeal={false}
              animationsEnabled={animationsEnabled}
              index={index}
              onInspect={onInspect}
            />
          ))}
        </div>
        <div className="grid grid-cols-4 gap-2">
          {SUITS.map((suit) => (
            <button
              key={suit}
              type="button"
              className={cn(
                'rounded-lg border px-2 py-3 text-xs font-black text-amber-50 transition hover:bg-amber-200 hover:text-emerald-950',
                suit === activeSuit ? 'border-amber-200/60 bg-amber-200/20' : 'border-white/15 bg-white/10',
              )}
              onClick={() => onChoose(suit)}
            >
              <span className="block">{getSuitLabel(suit)}</span>
              <span className="mt-1 block text-[0.62rem] text-amber-100/70">
                {suitCounts.get(suit) ?? 0} {t(language, 'cards')}
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}

function ShuffleBurst() {
  const cards = [
    '-translate-x-20 -rotate-12',
    '-translate-x-10 rotate-6',
    'translate-x-0 -rotate-3',
    'translate-x-10 rotate-12',
    'translate-x-20 rotate-3',
  ]

  return (
    <div className="pointer-events-none absolute left-1/2 top-1/2 z-20 flex -translate-x-1/2 -translate-y-1/2 items-center justify-center">
      {cards.map((position, index) => (
        <div
          key={position}
          className={cn('absolute', position)}
        >
          <div
            className="h-24 w-16 rounded-[2px] border border-stone-950 bg-white bg-[url(https://www.viaggiareincamper.org/Hobby_carte/Regionali/Maroc/Dorso.jpg)] bg-[length:100%_100%] shadow-card animate-shuffleCard"
            style={{ animationDelay: `${index * 60}ms` }}
          />
        </div>
      ))}
    </div>
  )
}

function Pile({
  label,
  count,
  align,
  cardLabel,
}: {
  label: string
  count: number
  align: 'left' | 'right'
  cardLabel: string
}) {
  return (
    <div className={cn('flex items-center gap-2 text-amber-50/70', align === 'right' && 'justify-end')}>
      <div className="relative h-9 w-7 rounded-md border border-amber-100/30 bg-amber-100/15">
        <div className="absolute -right-1 top-1 h-9 w-7 rounded-md border border-amber-100/20 bg-emerald-950/70" />
      </div>
      <div>
        <div className="text-[0.65rem] font-black uppercase tracking-normal">{label}</div>
        <div className="text-sm font-black text-white">
          {count} {cardLabel}
        </div>
      </div>
    </div>
  )
}

function TurnPill({ active, label }: { active: boolean; label: string }) {
  return (
    <div
      className={cn(
        'rounded-full border px-3 py-1 text-[0.68rem] font-black uppercase tracking-normal',
        active ? 'border-amber-200/50 bg-amber-200/20 text-amber-50' : 'border-white/10 bg-white/5 text-white/45',
      )}
    >
      {label}
    </div>
  )
}

function ScoreMini({ label, score }: { label: string; score: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-emerald-950/35 p-3">
      <div className="text-xs font-black uppercase tracking-normal text-amber-100">{label}</div>
      <div className="mt-1 text-3xl font-black text-white">{score}</div>
    </div>
  )
}

function RoundStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/10 p-3">
      <div className="text-[0.62rem] font-black uppercase tracking-normal text-amber-100/75">{label}</div>
      <div className="mt-1 text-2xl font-black text-white">{value}</div>
    </div>
  )
}
