import {
  DEFAULT_SETTINGS,
  RANKS,
  type Card,
  type CaptureResult,
  type Declaration,
  type GameSettings,
  type PlayerId,
  type PreviousPlay,
  type Rank,
} from '../types'

const rankPosition = new Map<Rank, number>(RANKS.map((rank, index) => [rank, index]))

export const getRankPosition = (rank: Rank): number => rankPosition.get(rank) ?? -1

export const compareRanks = (a: Rank, b: Rank): number => getRankPosition(a) - getRankPosition(b)

export const getNextRank = (rank: Rank): Rank | undefined => {
  const nextPosition = getRankPosition(rank) + 1
  return RANKS[nextPosition]
}

export const areRanksConsecutive = (low: Rank, high: Rank): boolean => getNextRank(low) === high

export const getRankLabel = (rank: Rank): string => {
  if (rank === 10) return 'J'
  if (rank === 11) return 'C'
  if (rank === 12) return 'R'
  return String(rank)
}

export const getSuitLabel = (suit: Card['suit']): string => {
  const labels: Record<Card['suit'], string> = {
    khal: 'Sticks',
    copas: 'Cups',
    chbada: 'Swords',
    dinar: 'Coins',
  }

  return labels[suit]
}

export const getCardsByRank = (cards: Card[], rank: Rank): Card[] =>
  cards.filter((card) => card.rank === rank)

export const getConsecutiveCaptureRanks = (table: Card[], startingRank: Rank): Rank[] => {
  const ranksOnTable = new Set(table.map((card) => card.rank))
  const ranks: Rank[] = []
  let current = getNextRank(startingRank)

  while (current && ranksOnTable.has(current)) {
    ranks.push(current)
    current = getNextRank(current)
  }

  return ranks
}

export const getCaptureTableCards = (playedCard: Card, table: Card[]): Card[] => {
  const matchingCards = getCardsByRank(table, playedCard.rank)

  if (matchingCards.length === 0) {
    return []
  }

  const consecutiveRanks = getConsecutiveCaptureRanks(table, playedCard.rank)
  const captureRanks = new Set<Rank>([playedCard.rank, ...consecutiveRanks])

  return table.filter((card) => captureRanks.has(card.rank))
}

export const hasMatchingCard = (card: Card, table: Card[]): boolean =>
  table.some((tableCard) => tableCard.rank === card.rank)

export const detectDerba = (
  playedCard: Card,
  capturedTableCards: Card[],
  previousPlay: PreviousPlay | undefined,
  playerId: PlayerId,
): boolean => {
  if (!previousPlay?.stayedOnTable || previousPlay.playerId === playerId) {
    return false
  }

  return (
    previousPlay.card.rank === playedCard.rank &&
    capturedTableCards.some((card) => card.id === previousPlay.card.id)
  )
}

export const evaluateCapture = (
  playedCard: Card,
  table: Card[],
  playerId: PlayerId,
  previousPlay?: PreviousPlay,
  settings: GameSettings = DEFAULT_SETTINGS,
): CaptureResult => {
  const capturedTableCards = getCaptureTableCards(playedCard, table)
  const capturedIds = new Set(capturedTableCards.map((card) => card.id))
  const remainingTable = table.filter((card) => !capturedIds.has(card.id))
  const isCapture = capturedTableCards.length > 0
  const isMissa = settings.missaEnabled && isCapture && remainingTable.length === 0
  const isDerba =
    settings.derbaEnabled && isCapture && detectDerba(playedCard, capturedTableCards, previousPlay, playerId)
  const points = (isMissa ? 1 : 0) + (isDerba ? 1 : 0)

  return {
    playedCard,
    capturedTableCards,
    capturedCards: isCapture ? [playedCard, ...capturedTableCards] : [],
    remainingTable,
    isCapture,
    isMissa,
    isDerba,
    points,
  }
}

export const detectDeclarations = (
  hand: Card[],
  settings: GameSettings = DEFAULT_SETTINGS,
): Declaration[] => {
  const byRank = new Map<Rank, Card[]>()

  for (const card of hand) {
    byRank.set(card.rank, [...(byRank.get(card.rank) ?? []), card])
  }

  const declarations: Declaration[] = []

  for (const [rank, cards] of byRank.entries()) {
    if (settings.tringaEnabled && cards.length >= 3) {
      declarations.push({
        type: 'tringa',
        rank,
        points: 5,
        cards: cards.slice(0, 3),
      })
      continue
    }

    if (cards.length >= 2) {
      declarations.push({
        type: 'ronda',
        rank,
        points: 1,
        cards: cards.slice(0, 2),
      })
    }
  }

  return declarations.sort((a, b) => b.points - a.points || compareRanks(b.rank, a.rank))
}

export const compareDeclarations = (a: Declaration, b: Declaration): number => {
  if (a.type !== b.type) {
    return a.type === 'tringa' ? 1 : -1
  }

  return compareRanks(a.rank, b.rank)
}

export const scoreContestedDeclarations = (
  declarations: Record<PlayerId, Declaration[]>,
): Record<PlayerId, number> => {
  const playerBest = declarations.player[0]
  const botBest = declarations.bot[0]

  if (!playerBest && !botBest) {
    return { player: 0, bot: 0 }
  }

  if (playerBest && !botBest) {
    return { player: playerBest.points, bot: 0 }
  }

  if (!playerBest && botBest) {
    return { player: 0, bot: botBest.points }
  }

  const total = declarations.player.reduce((sum, declaration) => sum + declaration.points, 0) +
    declarations.bot.reduce((sum, declaration) => sum + declaration.points, 0)
  const comparison = compareDeclarations(playerBest, botBest)

  if (comparison > 0) {
    return { player: total, bot: 0 }
  }

  if (comparison < 0) {
    return { player: 0, bot: total }
  }

  const split = Math.floor(total / 2)
  return { player: split, bot: split }
}

export const isOpeningTableValid = (table: Card[]): boolean => {
  if (table.length !== 4) {
    return false
  }

  const uniqueRanks = new Set(table.map((card) => card.rank))
  if (uniqueRanks.size !== table.length) {
    return false
  }

  const sortedRanks = [...uniqueRanks].sort(compareRanks)
  const isFourCardSequence = sortedRanks.every((rank, index) => {
    if (index === 0) return true
    return areRanksConsecutive(sortedRanks[index - 1], rank)
  })

  return !isFourCardSequence
}

export const getCapturePotential = (card: Card, table: Card[]): number =>
  getCaptureTableCards(card, table).length

export const getLeastUsefulCard = (hand: Card[], table: Card[]): Card => {
  const ranked = [...hand].sort((a, b) => {
    const captureDiff = getCapturePotential(a, table) - getCapturePotential(b, table)
    if (captureDiff !== 0) return captureDiff

    return compareRanks(a.rank, b.rank)
  })

  return ranked[0]
}
