import { canTriggerHez2 } from '../gameState'
import {
  compareRanks,
  evaluateCapture,
  getCapturePotential,
  getLeastUsefulCard,
  hasMatchingCard,
} from '../rules'
import type { BotDifficulty, Card, PlayerId, RondaGameState } from '../types'

export interface BotMove {
  type: 'play-card'
  card: Card
  score: number
}

export const scoreCardForMove = (
  card: Card,
  state: RondaGameState,
  playerId: PlayerId = 'bot',
): number => {
  const capture = evaluateCapture(card, state.table, playerId, state.lastPlayed, state.settings)
  const immediate = capture.capturedCards.length * 4
  const special = (capture.isDerba ? 9 : 0) + (capture.isMissa ? 8 : 0)
  const rankSafety = 12 - compareRanks(card.rank, 12)

  if (capture.isCapture) {
    return immediate + special + rankSafety * 0.1
  }

  const opponentCanDerba = state.players[getOpponentForBot(playerId)].hand.some(
    (opponentCard) => opponentCard.rank === card.rank,
  )

  return -rankSafety - (opponentCanDerba ? 6 : 0)
}

const getOpponentForBot = (playerId: PlayerId): PlayerId => (playerId === 'bot' ? 'player' : 'bot')

export const chooseBotMove = (
  state: RondaGameState,
  playerId: PlayerId = 'bot',
  difficulty: BotDifficulty = 'normal',
): BotMove => {
  const hand = state.players[playerId].hand
  const scored = hand.map((card) => ({
    card,
    score: scoreCardForMove(card, state, playerId),
  }))
  const captureMoves = scored.filter(({ card }) => hasMatchingCard(card, state.table))

  if (difficulty === 'easy') {
    const playable = captureMoves.length > 0 ? captureMoves : scored
    const weakest = [...playable].sort((a, b) => a.score - b.score || compareRanks(a.card.rank, b.card.rank))[0]
    return {
      type: 'play-card',
      card: weakest.card,
      score: weakest.score,
    }
  }

  if (captureMoves.length > 0) {
    const best = [...captureMoves].sort((a, b) => {
      const scoreDiff = b.score - a.score
      if (scoreDiff !== 0) return scoreDiff
      return difficulty === 'smart' ? compareRanks(a.card.rank, b.card.rank) : compareRanks(b.card.rank, a.card.rank)
    })[0]
    return {
      type: 'play-card',
      card: best.card,
      score: best.score,
    }
  }

  const leastUseful = getLeastUsefulCard(hand, state.table)

  return {
    type: 'play-card',
    card: leastUseful,
    score: scored.find(({ card }) => card.id === leastUseful.id)?.score ?? 0,
  }
}

export const scoreHez2Option = (card: Card, state: RondaGameState, playerId: PlayerId = 'bot'): number => {
  const capture = evaluateCapture(card, state.table, playerId, state.lastPlayed, state.settings)
  const handSynergy = state.players[playerId].hand.filter((handCard) => handCard.rank === card.rank).length * 2
  const opponentRisk = state.players[getOpponentForBot(playerId)].hand.some(
    (opponentCard) => opponentCard.rank === card.rank,
  )
    ? -1
    : 0

  return getCapturePotential(card, state.table) * 5 + (capture.isMissa ? 3 : 0) + handSynergy + opponentRisk
}

export const chooseHez2Card = (
  options: [Card, Card],
  state: RondaGameState,
  playerId: PlayerId = 'bot',
): Card => {
  const scored = options.map((card) => ({
    card,
    score: scoreHez2Option(card, state, playerId),
  }))

  return scored.sort((a, b) => b.score - a.score || compareRanks(b.card.rank, a.card.rank))[0].card
}

export const shouldBotTriggerHez2 = (state: RondaGameState): boolean => {
  if (!canTriggerHez2(state, 'bot')) {
    return false
  }

  const bestMove = chooseBotMove(state, 'bot')
  return bestMove.score < 8
}
