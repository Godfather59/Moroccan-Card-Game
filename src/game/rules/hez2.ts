import { SUITS, type BotDifficulty, type Card, type PlayerId, type Rank, type Suit } from '../types'

export type Hez2PlayReason =
  | 'draw-two-stack'
  | 'same-rank'
  | 'same-suit'
  | 'same-rank-suit'
  | 'hez2'
  | 'stop'
  | 'choose-suit'

export interface Hez2MoveResult {
  nextPlayer: PlayerId
  activeSuit: Suit
  drawPenalty: number
  mustPlayAgain?: PlayerId
  winner?: PlayerId
  shouldChooseSuit: boolean
  drawnForForcedTen: Card[]
}

export const isHez2Playable = ({
  card,
  topCard,
  activeSuit,
  drawPenalty = 0,
}: {
  card: Card
  topCard: Card
  activeSuit?: Suit
  drawPenalty?: number
}): boolean => {
  if (drawPenalty > 0) {
    return card.rank === 2
  }

  return card.rank === topCard.rank || card.suit === (activeSuit ?? topCard.suit)
}

export const getHez2PlayableCards = (
  hand: Card[],
  topCard: Card,
  activeSuit?: Suit,
  drawPenalty = 0,
): Card[] => hand.filter((card) => isHez2Playable({ card, topCard, activeSuit, drawPenalty }))

export const getHez2PlayReason = ({
  card,
  topCard,
  activeSuit,
  drawPenalty = 0,
}: {
  card: Card
  topCard: Card
  activeSuit?: Suit
  drawPenalty?: number
}): Hez2PlayReason | undefined => {
  if (!isHez2Playable({ card, topCard, activeSuit, drawPenalty })) {
    return undefined
  }

  if (drawPenalty > 0) {
    return 'draw-two-stack'
  }

  if (card.rank === 2) return 'hez2'
  if (card.rank === 1) return 'stop'
  if (card.rank === 7) return 'choose-suit'

  const suitMatches = card.suit === (activeSuit ?? topCard.suit)
  const rankMatches = card.rank === topCard.rank

  if (rankMatches && suitMatches) return 'same-rank-suit'
  if (rankMatches) return 'same-rank'
  if (suitMatches) return 'same-suit'

  return undefined
}

export const chooseBestHez2Suit = (hand: Card[]): Suit => {
  const counts = new Map<Suit, number>(SUITS.map((suit) => [suit, 0]))

  for (const card of hand) {
    counts.set(card.suit, (counts.get(card.suit) ?? 0) + 1)
  }

  return [...counts.entries()].sort((a, b) => b[1] - a[1])[0][0]
}

export const scoreHez2Card = (card: Card, handAfterPlay: Card[], activeSuit?: Suit): number => {
  const suitCount = handAfterPlay.filter((handCard) => handCard.suit === card.suit).length
  const rankCount = handAfterPlay.filter((handCard) => handCard.rank === card.rank).length
  const special =
    (card.rank === 2 ? 30 : 0) +
    (card.rank === 7 ? 24 : 0) +
    (card.rank === 1 ? 20 : 0)
  const suitBonus = activeSuit && card.suit === activeSuit ? 3 : 0

  return special + suitCount * 3 + rankCount * 2 + suitBonus
}

export const chooseHez2BotCard = (
  hand: Card[],
  topCard: Card,
  activeSuit?: Suit,
  drawPenalty = 0,
  difficulty: BotDifficulty = 'normal',
): Card | undefined => {
  const playable = getHez2PlayableCards(hand, topCard, activeSuit, drawPenalty)
  if (playable.length === 0) return undefined

  if (difficulty === 'easy') {
    return [...playable].sort((a, b) => {
      const aScore = scoreHez2Card(a, hand.filter((card) => card.id !== a.id), activeSuit)
      const bScore = scoreHez2Card(b, hand.filter((card) => card.id !== b.id), activeSuit)
      return aScore - bScore || a.rank - b.rank
    })[0]
  }

  return playable
    .map((card) => ({
      card,
      score: scoreHez2Card(
        card,
        hand.filter((handCard) => handCard.id !== card.id),
        activeSuit,
      ) +
        (difficulty === 'smart' && hand.length <= 2 ? (card.rank === 2 || card.rank === 7 || card.rank === 1 ? 8 : 0) : 0),
    }))
    .sort((a, b) => b.score - a.score || b.card.rank - a.card.rank)[0]?.card
}

export const getDrawCountForHez2 = (drawPenalty: number): number => Math.max(1, drawPenalty)

export const isSpecialHez2Rank = (rank: Rank): boolean => rank === 1 || rank === 2 || rank === 7
