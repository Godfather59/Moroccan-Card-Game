import { Card } from './Card'
import type { Card as RondaCard } from '../game/types'

interface TableProps {
  cards: RondaCard[]
  highlightedIds?: Set<string>
  animateCards?: boolean
  animationsEnabled?: boolean
  onInspect?: (card: RondaCard) => void
}

export function Table({
  cards,
  highlightedIds = new Set(),
  animateCards = true,
  animationsEnabled = true,
  onInspect,
}: TableProps) {
  return (
    <section className="relative grid min-h-[180px] min-w-0 place-items-center rounded-lg border border-white/15 bg-white/10 p-3 shadow-card backdrop-blur-md sm:min-h-[230px] sm:p-5">
      <div className="absolute inset-0 rounded-lg opacity-35 moroccan-panel-pattern" />
      {cards.length === 0 ? (
        <div className="relative grid h-24 w-36 place-items-center rounded-lg border border-dashed border-amber-100/35 bg-emerald-950/20 text-sm font-semibold text-amber-50/70">
          Table clear
        </div>
      ) : (
        <div className="relative flex max-w-full flex-wrap items-center justify-center gap-2 sm:gap-3">
          {cards.map((card, index) => (
            <Card
              key={card.id}
              card={card}
              compact={cards.length > 7}
              capturePreview={highlightedIds.has(card.id)}
              animateDeal={animationsEnabled && animateCards}
              animationsEnabled={animationsEnabled}
              index={index}
              onInspect={onInspect}
            />
          ))}
        </div>
      )}
    </section>
  )
}
