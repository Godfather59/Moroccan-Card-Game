import { RANKS, SUITS, type Card, type PlayerId } from './types'
import { isOpeningTableValid } from './rules'

export type RandomSource = () => number

export interface InitialDeal {
  deck: Card[]
  hands: Record<PlayerId, Card[]>
  table: Card[]
}

export const createDeck = (): Card[] =>
  SUITS.flatMap((suit) =>
    RANKS.map((rank) => ({
      id: `${suit}-${rank}`,
      suit,
      rank,
    })),
  )

export const createSeededRng = (seed: number): RandomSource => {
  let value = seed % 2147483647
  if (value <= 0) value += 2147483646

  return () => {
    value = (value * 16807) % 2147483647
    return (value - 1) / 2147483646
  }
}

export const shuffleDeck = (cards: Card[], rng: RandomSource = Math.random): Card[] => {
  const shuffled = [...cards]

  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(rng() * (index + 1))
    ;[shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]]
  }

  return shuffled
}

export const drawCards = (deck: Card[], count: number): { drawn: Card[]; deck: Card[] } => ({
  drawn: deck.slice(0, count),
  deck: deck.slice(count),
})

const drawOpeningTable = (
  deck: Card[],
  rng: RandomSource,
  strictOpeningTable: boolean,
): { table: Card[]; deck: Card[] } => {
  if (!strictOpeningTable) {
    const { drawn, deck: remaining } = drawCards(deck, 4)
    return { table: drawn, deck: remaining }
  }

  let remaining = [...deck]

  for (let attempt = 0; attempt < 60; attempt += 1) {
    const { drawn, deck: rest } = drawCards(remaining, 4)
    if (isOpeningTableValid(drawn)) {
      return { table: drawn, deck: rest }
    }

    remaining = shuffleDeck([...rest, ...drawn], rng)
  }

  const { drawn, deck: rest } = drawCards(remaining, 4)
  return { table: drawn, deck: rest }
}

export const dealInitial = (
  deck: Card[],
  dealer: PlayerId,
  rng: RandomSource = Math.random,
  strictOpeningTable = true,
): InitialDeal => {
  const first: PlayerId = dealer === 'player' ? 'bot' : 'player'
  const second: PlayerId = dealer
  const firstDraw = drawCards(deck, 3)
  const secondDraw = drawCards(firstDraw.deck, 3)
  const tableDraw = drawOpeningTable(secondDraw.deck, rng, strictOpeningTable)

  return {
    deck: tableDraw.deck,
    hands: {
      [first]: firstDraw.drawn,
      [second]: secondDraw.drawn,
    } as Record<PlayerId, Card[]>,
    table: tableDraw.table,
  }
}

export const dealNextHands = (
  deck: Card[],
  starter: PlayerId,
): { deck: Card[]; hands: Record<PlayerId, Card[]> } => {
  const second: PlayerId = starter === 'player' ? 'bot' : 'player'
  const firstDraw = drawCards(deck, 3)
  const secondDraw = drawCards(firstDraw.deck, 3)

  return {
    deck: secondDraw.deck,
    hands: {
      [starter]: firstDraw.drawn,
      [second]: secondDraw.drawn,
    } as Record<PlayerId, Card[]>,
  }
}

export const drawHez2Options = (deck: Card[]): { options?: [Card, Card]; deck: Card[] } => {
  if (deck.length < 2) {
    return { deck }
  }

  return {
    options: [deck[0], deck[1]],
    deck: deck.slice(2),
  }
}
