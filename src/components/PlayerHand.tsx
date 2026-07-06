import { Card } from './Card'
import { SUITS, type Card as RondaCard, type HandSortMode } from '../game/types'

const categoryOrder = new Map(SUITS.map((suit, index) => [suit, index]))

const sortHandByCategoryThenRank = (cards: RondaCard[]): RondaCard[] =>
  [...cards].sort((first, second) => {
    const categoryDifference = (categoryOrder.get(first.suit) ?? 0) - (categoryOrder.get(second.suit) ?? 0)
    if (categoryDifference !== 0) return categoryDifference

    return first.rank - second.rank
  })

const sortHandByRankThenCategory = (cards: RondaCard[]): RondaCard[] =>
  [...cards].sort((first, second) => {
    const rankDifference = first.rank - second.rank
    if (rankDifference !== 0) return rankDifference

    return (categoryOrder.get(first.suit) ?? 0) - (categoryOrder.get(second.suit) ?? 0)
  })

const sortHandCards = (cards: RondaCard[], sortMode: HandSortMode): RondaCard[] => {
  if (sortMode === 'manual') return cards
  if (sortMode === 'rank') return sortHandByRankThenCategory(cards)
  return sortHandByCategoryThenRank(cards)
}

interface PlayerHandProps {
  cards: RondaCard[]
  active: boolean
  selectedCardId?: string
  captureCardIds?: Set<string>
  cardHints?: Map<string, string>
  sortMode?: HandSortMode
  animateCards?: boolean
  animationsEnabled?: boolean
  onPlay: (card: RondaCard) => void
  onInspect?: (card: RondaCard) => void
  onPreview: (card?: RondaCard) => void
}

export function PlayerHand({
  cards,
  active,
  selectedCardId,
  captureCardIds = new Set(),
  cardHints = new Map(),
  sortMode = 'category',
  animateCards = false,
  animationsEnabled = true,
  onPlay,
  onInspect,
  onPreview,
}: PlayerHandProps) {
  const sortedCards = sortHandCards(cards, sortMode)

  return (
    <div className="flex w-full min-w-0 items-end justify-start gap-2 overflow-x-auto px-2 pb-1 pt-4 sm:justify-center sm:gap-3">
      {sortedCards.map((card, index) => {
        const hint = cardHints.get(card.id)

        return (
          <div key={card.id} className="grid shrink-0 justify-items-center gap-1">
            <Card
              card={card}
              disabled={!active}
              selected={selectedCardId === card.id}
              highlighted={captureCardIds.has(card.id)}
              animateDeal={animationsEnabled && animateCards}
              animationsEnabled={animationsEnabled}
              index={index}
              onClick={onPlay}
              onInspect={onInspect}
              onPreview={onPreview}
            />
            <div className="h-5">
              {hint && (
                <span className="block max-w-[4.5rem] truncate rounded-full border border-amber-100/25 bg-amber-200/15 px-2 py-0.5 text-center text-[0.62rem] font-black uppercase tracking-normal text-amber-50 sm:max-w-[5.65rem]">
                  {hint}
                </span>
              )}
            </div>
          </div>
        )
      })}
    </div>
  )
}
