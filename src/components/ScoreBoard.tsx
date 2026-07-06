import { Bot, Crown, Layers, RotateCcw, UserRound } from 'lucide-react'
import type { ReactNode } from 'react'
import type { PlayerId, RondaGameState } from '../game/types'
import { cn } from '../utils/classNames'
import { t } from '../utils/i18n'

interface ScoreBoardProps {
  state: RondaGameState
  localPlayerId?: PlayerId
  isOnline?: boolean
  onNewRound?: () => void
  onHome?: () => void
}

export function ScoreBoard({ state, localPlayerId = 'player', isOnline = false, onNewRound, onHome }: ScoreBoardProps) {
  const opponentId: PlayerId = localPlayerId === 'player' ? 'bot' : 'player'
  const playerAhead = state.players[localPlayerId].score >= state.players[opponentId].score
  const language = state.settings.language
  const localName = state.players[localPlayerId].name.trim() || t(language, 'you')
  const opponentName =
    state.players[opponentId].name.trim() || (isOnline ? t(language, 'opponent') : t(language, 'bot'))

  return (
    <header className="grid min-w-0 gap-3 rounded-lg border border-white/15 bg-white/10 p-3 shadow-card backdrop-blur-md">
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          className="rounded-lg border border-white/15 bg-emerald-950/35 px-3 py-2 text-xs font-bold text-amber-50 transition hover:bg-emerald-900/60"
          onClick={onHome}
        >
          {t(language, 'home')}
        </button>
        <div className="rounded-full border border-amber-200/25 bg-amber-200/10 px-3 py-1 text-xs font-black uppercase tracking-normal text-amber-100">
          {state.mode === 'hez2' ? t(language, 'hez2') : t(language, 'classic')}
        </div>
        <button
          type="button"
          className="inline-flex items-center gap-1 rounded-lg border border-white/15 bg-emerald-950/35 px-3 py-2 text-xs font-bold text-amber-50 transition hover:bg-emerald-900/60"
          onClick={onNewRound}
        >
          <RotateCcw className="h-3.5 w-3.5" />
          {t(language, 'round')}
        </button>
      </div>

      <div className="grid grid-cols-[1fr_auto_1fr] items-center gap-2">
        <ScoreBlock
          label={localName}
          score={state.players[localPlayerId].score}
          roundScore={state.players[localPlayerId].roundScore}
          count={state.mode === 'hez2' ? state.players[localPlayerId].hand.length : state.players[localPlayerId].captured.length}
          countLabel={state.mode === 'hez2' ? t(language, 'inHand') : t(language, 'captured')}
          active={state.currentPlayer === localPlayerId && state.phase === 'playing'}
          icon={<UserRound className="h-4 w-4" />}
          leading={playerAhead}
          roundLabel={t(language, 'round')}
        />
        <div className="grid place-items-center gap-1 text-amber-50/80">
          <div className="grid h-11 w-11 place-items-center rounded-full border border-amber-200/25 bg-emerald-950/45">
            <Layers className="h-5 w-5" />
          </div>
          <span className="text-[0.66rem] font-bold uppercase tracking-normal">
            {state.deck.length} {t(language, 'deck')}
          </span>
        </div>
        <ScoreBlock
          label={opponentName}
          score={state.players[opponentId].score}
          roundScore={state.players[opponentId].roundScore}
          count={state.mode === 'hez2' ? state.players[opponentId].hand.length : state.players[opponentId].captured.length}
          countLabel={state.mode === 'hez2' ? t(language, 'inHand') : t(language, 'captured')}
          active={state.currentPlayer === opponentId && state.phase === 'playing'}
          icon={isOnline ? <UserRound className="h-4 w-4" /> : <Bot className="h-4 w-4" />}
          leading={!playerAhead}
          roundLabel={t(language, 'round')}
        />
      </div>
    </header>
  )
}

function ScoreBlock({
  label,
  score,
  roundScore,
  count,
  countLabel,
  roundLabel,
  active,
  leading,
  icon,
}: {
  label: string
  score: number
  roundScore: number
  count: number
  countLabel: string
  roundLabel: string
  active: boolean
  leading: boolean
  icon: ReactNode
}) {
  return (
    <div
      className={cn(
        'rounded-lg border p-3 text-left transition',
        active ? 'border-amber-200/65 bg-amber-200/15 shadow-glow' : 'border-white/10 bg-emerald-950/20',
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-black text-amber-50">
          {icon}
          {label}
        </div>
        {leading && <Crown className="h-4 w-4 text-amber-200" />}
      </div>
      <div className="mt-2 flex items-end gap-2">
        <span className="text-3xl font-black leading-none text-white">{score}</span>
        <span className="pb-0.5 text-xs font-bold text-amber-100/75">
          +{roundScore} {roundLabel}
        </span>
      </div>
      <div className="mt-2 text-[0.7rem] font-bold uppercase tracking-normal text-amber-50/65">
        {count} {countLabel}
      </div>
    </div>
  )
}
