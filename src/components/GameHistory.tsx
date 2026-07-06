import { Clock3 } from 'lucide-react'
import type { GameEvent, GameSettings } from '../game/types'
import { t } from '../utils/i18n'
import { cn } from '../utils/classNames'

interface GameHistoryProps {
  events: GameEvent[]
  settings: GameSettings
  formatMessage?: (message: string) => string
}

const eventTone: Partial<Record<GameEvent['type'], string>> = {
  capture: 'border-cyan-100/25 bg-cyan-100/10 text-cyan-50',
  missa: 'border-amber-100/30 bg-amber-200/15 text-amber-50',
  derba: 'border-amber-100/30 bg-amber-200/15 text-amber-50',
  shuffle: 'border-violet-100/25 bg-violet-100/10 text-violet-50',
  draw: 'border-sky-100/25 bg-sky-100/10 text-sky-50',
  'round-over': 'border-emerald-100/25 bg-emerald-100/10 text-emerald-50',
}

export function GameHistory({ events, settings, formatMessage = (message) => message }: GameHistoryProps) {
  const visibleEvents = events.slice(0, 8)
  const olderCount = Math.max(0, events.length - visibleEvents.length)

  return (
    <section className="min-w-0 overflow-hidden rounded-lg border border-white/10 bg-white/5 p-2 shadow-card backdrop-blur-sm">
      <div className="mb-2 flex min-w-0 items-center justify-between gap-2 px-1">
        <div className="flex min-w-0 items-center gap-2 text-xs font-black uppercase tracking-normal text-amber-100">
          <Clock3 className="h-3.5 w-3.5 shrink-0" />
          <span className="truncate">{t(settings.language, 'history')}</span>
        </div>
        {olderCount > 0 && (
          <span className="shrink-0 rounded-full border border-white/10 bg-emerald-950/35 px-2 py-0.5 text-[0.65rem] font-black uppercase tracking-normal text-amber-50/55">
            +{olderCount}
          </span>
        )}
      </div>
      <div className="flex max-w-full min-w-0 gap-2 overflow-x-auto overscroll-x-contain pb-2 pr-1">
        {visibleEvents.length === 0 ? (
          <div className="w-full rounded-lg border border-white/10 bg-emerald-950/30 px-3 py-2 text-xs font-bold text-amber-50/55">
            {t(settings.language, 'cardsDealt')}
          </div>
        ) : (
          visibleEvents.map((event) => (
            <div
              key={event.id}
              className={cn(
                'w-40 flex-none rounded-lg border px-3 py-2 text-xs font-bold leading-5 sm:w-44',
                eventTone[event.type] ?? 'border-white/10 bg-emerald-950/30 text-amber-50/70',
              )}
            >
              <div className="font-black uppercase tracking-normal">
                {t(settings.language, 'turn')} {event.turn}
              </div>
              <div className="line-clamp-2">{formatMessage(event.message)}</div>
            </div>
          ))
        )}
      </div>
    </section>
  )
}
