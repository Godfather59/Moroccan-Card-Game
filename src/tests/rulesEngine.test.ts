import { describe, expect, it } from 'vitest'
import { chooseBotMove } from '../game/bot'
import {
  canPassHez2Turn,
  createNewGame,
  drawHez2Cards,
  passHez2Turn,
  playCard,
  playHez2Card,
} from '../game/gameState'
import { calculateRoundScore } from '../game/scoring'
import {
  chooseHez2BotCard,
  detectDeclarations,
  evaluateCapture,
  getCaptureTableCards,
  getHez2PlayReason,
  hasMatchingCard,
  isHez2Playable,
  scoreContestedDeclarations,
} from '../game/rules'
import { DEFAULT_SETTINGS, type Card, type Rank, type Suit } from '../game/types'

const card = (rank: Rank, suit: Suit = 'khal'): Card => ({
  id: `${suit}-${rank}`,
  rank,
  suit,
})

describe('Ronda rules engine', () => {
  it('matches cards by rank and captures consecutive higher ranks', () => {
    const played = card(6, 'khal')
    const table = [card(1, 'dinar'), card(6, 'copas'), card(7, 'chbada'), card(10, 'dinar'), card(12, 'khal')]

    expect(hasMatchingCard(played, table)).toBe(true)
    expect(getCaptureTableCards(played, table).map((captured) => captured.rank)).toEqual([6, 7, 10])
  })

  it('detects missa when a capture clears the table', () => {
    const result = evaluateCapture(card(4, 'khal'), [card(4, 'copas')], 'player', undefined, DEFAULT_SETTINGS)

    expect(result.isCapture).toBe(true)
    expect(result.isMissa).toBe(true)
    expect(result.points).toBe(1)
  })

  it('detects derba when capturing the immediately previous equal card', () => {
    const previous = card(5, 'copas')
    const result = evaluateCapture(card(5, 'khal'), [previous], 'player', {
      card: previous,
      playerId: 'bot',
      stayedOnTable: true,
      turn: 2,
      dealNumber: 1,
    })

    expect(result.isDerba).toBe(true)
  })

  it('detects ronda declarations for pairs', () => {
    const declarations = detectDeclarations([card(2, 'khal'), card(2, 'copas'), card(4, 'dinar')])

    expect(declarations[0]).toMatchObject({
      type: 'ronda',
      rank: 2,
      points: 1,
    })
  })

  it('detects tringa declarations when enabled', () => {
    const declarations = detectDeclarations([card(11, 'khal'), card(11, 'copas'), card(11, 'dinar')])

    expect(declarations[0]).toMatchObject({
      type: 'tringa',
      rank: 11,
      points: 5,
    })
  })

  it('scores contested ronda declarations for the higher declaration', () => {
    const playerDeclarations = detectDeclarations([card(4, 'khal'), card(4, 'copas'), card(7, 'dinar')])
    const botDeclarations = detectDeclarations([card(11, 'khal'), card(11, 'copas'), card(1, 'dinar')])

    expect(
      scoreContestedDeclarations({
        player: playerDeclarations,
        bot: botDeclarations,
      }),
    ).toEqual({
      player: 0,
      bot: 2,
    })
  })

  it('calculates end-round score with captured card margin and last-capture bonus', () => {
    const captured = {
      player: Array.from({ length: 26 }, (_, index) => card(((index % 7) + 1) as Rank)),
      bot: Array.from({ length: 14 }, (_, index) => card(((index % 7) + 1) as Rank, 'copas')),
    }

    const score = calculateRoundScore({
      captured,
      settings: DEFAULT_SETTINGS,
      lastCaptureBy: 'player',
    })

    expect(score.capturedCardPoints.player).toBe(6)
    expect(score.lastCaptureBonus.player).toBe(1)
    expect(score.totals.player).toBe(7)
  })

  it('does not award missa for the dealer final card', () => {
    const state = createNewGame('classic', { ...DEFAULT_SETTINGS, lastCaptureBonus: false }, 8)
    const finalCard = card(4, 'khal')
    const next = playCard(
      {
        ...state,
        dealer: 'player',
        currentPlayer: 'player',
        deck: [],
        table: [card(4, 'copas')],
        players: {
          ...state.players,
          player: {
            ...state.players.player,
            hand: [finalCard],
            score: 0,
            roundScore: 0,
            captured: [],
          },
          bot: {
            ...state.players.bot,
            hand: [],
            score: 0,
            roundScore: 0,
            captured: [],
          },
        },
      },
      'player',
      finalCard.id,
    )

    expect(next.players.player.roundScore).toBe(0)
  })

  it('deals real Hez2 with 4 cards each and one middle card', () => {
    const state = createNewGame('hez2', DEFAULT_SETTINGS, 4)

    expect(state.players.player.hand).toHaveLength(4)
    expect(state.players.bot.hand).toHaveLength(4)
    expect(state.discard).toHaveLength(1)
    expect(state.deck).toHaveLength(31)
  })

  it('validates Hez2 matching and draw-two stacking', () => {
    const topCard = card(6, 'dinar')

    expect(isHez2Playable({ card: card(6, 'khal'), topCard, activeSuit: 'dinar' })).toBe(true)
    expect(isHez2Playable({ card: card(4, 'dinar'), topCard, activeSuit: 'dinar' })).toBe(true)
    expect(isHez2Playable({ card: card(2, 'khal'), topCard, activeSuit: 'dinar', drawPenalty: 2 })).toBe(true)
    expect(isHez2Playable({ card: card(6, 'khal'), topCard, activeSuit: 'dinar', drawPenalty: 2 })).toBe(false)
  })

  it('explains why a Hez2 card is playable', () => {
    const topCard = card(6, 'dinar')

    expect(getHez2PlayReason({ card: card(6, 'khal'), topCard, activeSuit: 'dinar' })).toBe('same-rank')
    expect(getHez2PlayReason({ card: card(4, 'dinar'), topCard, activeSuit: 'dinar' })).toBe('same-suit')
    expect(getHez2PlayReason({ card: card(2, 'khal'), topCard, activeSuit: 'dinar', drawPenalty: 2 })).toBe(
      'draw-two-stack',
    )
    expect(getHez2PlayReason({ card: card(4, 'khal'), topCard, activeSuit: 'dinar' })).toBeUndefined()
  })

  it('bot chooses a playable Hez2 special card when useful', () => {
    const topCard = card(5, 'copas')
    const hez2Card = card(2, 'copas')
    const choice = chooseHez2BotCard([card(3, 'dinar'), hez2Card, card(5, 'khal')], topCard, 'copas')

    expect(choice?.id).toBe(hez2Card.id)
  })

  it('does nothing when drawing in Hez2 with an empty deck', () => {
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'player' as const,
      deck: [],
    }

    expect(drawHez2Cards(state, 'player')).toBe(state)
  })

  it('recycles played Hez2 cards into the deck when drawing from an empty deck', () => {
    const topCard = card(6, 'dinar')
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'player' as const,
      deck: [],
      discard: [card(3, 'khal'), card(4, 'copas'), topCard],
      table: [topCard],
      players: {
        ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players,
        player: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.player,
          hand: [card(5, 'chbada')],
        },
      },
    }

    const next = drawHez2Cards(state, 'player')

    expect(next.events[0].type).toBe('shuffle')
    expect(next.players.player.hand).toHaveLength(2)
    expect(next.discard).toEqual([topCard])
    expect(next.deck).toHaveLength(1)
  })

  it('passes Hez2 turn when deck is empty and no card is playable', () => {
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'bot' as const,
      deck: [],
      table: [card(3, 'dinar')],
      discard: [card(3, 'dinar')],
      activeSuit: 'dinar' as const,
      players: {
        ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players,
        player: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.player,
          hand: [card(7, 'dinar')],
        },
        bot: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.bot,
          hand: [card(4, 'khal'), card(5, 'copas')],
        },
      },
    }

    expect(canPassHez2Turn(state, 'bot')).toBe(true)
    const next = passHez2Turn(state, 'bot')

    expect(next.currentPlayer).toBe('player')
    expect(next.events[0].type).toBe('pass')
  })

  it('uses 1 as stop in Hez2', () => {
    const stopCard = card(1, 'khal')
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'player' as const,
      table: [card(5, 'khal')],
      discard: [card(5, 'khal')],
      activeSuit: 'khal' as const,
      players: {
        ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players,
        player: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.player,
          hand: [stopCard, card(3, 'copas')],
        },
        bot: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.bot,
          hand: [card(4, 'dinar')],
        },
      },
    }

    const next = playHez2Card(state, 'player', stopCard.id)

    expect(next.currentPlayer).toBe('player')
    expect(next.events[0].type).toBe('skip')
  })

  it('lets online player two choose a suit after playing 7 in Hez2', () => {
    const sevenCard = card(7, 'khal')
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'bot' as const,
      table: [card(5, 'khal')],
      discard: [card(5, 'khal')],
      activeSuit: 'khal' as const,
      players: {
        ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players,
        player: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.player,
          hand: [card(4, 'dinar')],
        },
        bot: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.bot,
          hand: [sevenCard, card(3, 'copas')],
        },
      },
    }

    const next = playHez2Card(state, 'bot', sevenCard.id, {
      autoChooseSuitForBot: false,
    })

    expect(next.phase).toBe('suit-choice')
    expect(next.currentPlayer).toBe('bot')
  })

  it('treats 10 as a normal Hez2 card', () => {
    const tenCard = card(10, 'khal')
    const state = {
      ...createNewGame('hez2', DEFAULT_SETTINGS, 4),
      currentPlayer: 'player' as const,
      table: [card(5, 'khal')],
      discard: [card(5, 'khal')],
      activeSuit: 'khal' as const,
      players: {
        ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players,
        player: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.player,
          hand: [tenCard, card(3, 'copas')],
        },
        bot: {
          ...createNewGame('hez2', DEFAULT_SETTINGS, 4).players.bot,
          hand: [card(4, 'dinar')],
        },
      },
    }

    const next = playHez2Card(state, 'player', tenCard.id)

    expect(next.currentPlayer).toBe('bot')
    expect(next.mustPlayAgain).toBeUndefined()
  })

  it('bot move selection prefers capture moves', () => {
    const state = createNewGame('classic', DEFAULT_SETTINGS, 8)
    const captureCard = card(6, 'khal')
    const throwaway = card(2, 'copas')
    const move = chooseBotMove({
      ...state,
      table: [card(6, 'dinar'), card(7, 'chbada')],
      players: {
        ...state.players,
        bot: {
          ...state.players.bot,
          hand: [throwaway, captureCard],
        },
        player: {
          ...state.players.player,
          hand: [card(12, 'dinar')],
        },
      },
    })

    expect(move.card.id).toBe(captureCard.id)
  })
})
