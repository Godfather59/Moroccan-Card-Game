import {
  createDeck,
  createSeededRng,
  dealInitial,
  dealNextHands,
  drawCards,
  drawHez2Options,
  shuffleDeck,
  type RandomSource,
} from './deck'
import { calculateRoundScore } from './scoring'
import {
  detectDeclarations,
  evaluateCapture,
  getCaptureTableCards,
  chooseBestHez2Suit,
  getDrawCountForHez2,
  getRankLabel,
  getSuitLabel,
  isHez2Playable,
  isSpecialHez2Rank,
  scoreContestedDeclarations,
} from './rules'
import {
  DEFAULT_SETTINGS,
  PLAYER_NAMES,
  type Card,
  type GameEvent,
  type GameMode,
  type GameSettings,
  type PlayerId,
  type PlayerRoundStats,
  type PlayerState,
  type RondaGameState,
} from './types'

export const getOpponent = (playerId: PlayerId): PlayerId => (playerId === 'player' ? 'bot' : 'player')

export const createRoundStats = (): PlayerRoundStats => ({
  captures: 0,
  biggestCapture: 0,
  missa: 0,
  derba: 0,
  hez2: 0,
})

const getConfiguredPlayerName = (settings: GameSettings, playerId: PlayerId): string =>
  (playerId === 'player' ? settings.playerName : settings.opponentName).trim()

const createPlayer = (id: PlayerId, hand: Card[] = [], score = 0, name = ''): PlayerState => ({
  id,
  name,
  hand,
  captured: [],
  score,
  roundScore: 0,
  declarations: [],
})

const createEvent = (
  state: RondaGameState,
  type: GameEvent['type'],
  message: string,
  playerId?: PlayerId,
  points?: number,
  cards?: Card[],
): GameEvent => ({
  id: `${state.turn}-${state.events.length}-${type}`,
  type,
  playerId,
  message,
  points,
  cards,
  turn: state.turn,
})

const addEvent = (
  state: RondaGameState,
  type: GameEvent['type'],
  message: string,
  playerId?: PlayerId,
  points?: number,
  cards?: Card[],
): RondaGameState => {
  const baseState: RondaGameState = {
    ...state,
    events: [createEvent(state, type, message, playerId, points, cards), ...state.events].slice(0, 16),
  }

  if (!playerId || !['capture', 'missa', 'derba', 'hez2'].includes(type)) {
    return baseState
  }

  const stats = baseState.stats ?? {
    player: createRoundStats(),
    bot: createRoundStats(),
  }
  const playerStats = stats[playerId] ?? createRoundStats()
  const capturedCount = cards?.length ?? 0

  return {
    ...baseState,
    stats: {
      ...stats,
      [playerId]: {
        ...playerStats,
        captures: type === 'capture' ? playerStats.captures + 1 : playerStats.captures,
        biggestCapture: type === 'capture' ? Math.max(playerStats.biggestCapture, capturedCount) : playerStats.biggestCapture,
        missa: type === 'missa' ? playerStats.missa + 1 : playerStats.missa,
        derba: type === 'derba' ? playerStats.derba + 1 : playerStats.derba,
        hez2: type === 'hez2' ? playerStats.hez2 + 1 : playerStats.hez2,
      },
    },
  }
}

const addPoints = (state: RondaGameState, playerId: PlayerId, points: number): RondaGameState => {
  if (points <= 0) return state

  return {
    ...state,
    players: {
      ...state.players,
      [playerId]: {
        ...state.players[playerId],
        score: state.players[playerId].score + points,
        roundScore: state.players[playerId].roundScore + points,
      },
    },
  }
}

const applyDealDeclarations = (state: RondaGameState): RondaGameState => {
  let nextState = state
  const declarations: Record<PlayerId, ReturnType<typeof detectDeclarations>> = {
    player: detectDeclarations(nextState.players.player.hand, nextState.settings),
    bot: detectDeclarations(nextState.players.bot.hand, nextState.settings),
  }
  const declarationScores = scoreContestedDeclarations(declarations)

  for (const playerId of ['player', 'bot'] as PlayerId[]) {
    const playerDeclarations = declarations[playerId]

    if (playerDeclarations.length === 0) continue

    nextState = addPoints(nextState, playerId, declarationScores[playerId])
    nextState = {
      ...nextState,
      players: {
        ...nextState.players,
        [playerId]: {
          ...nextState.players[playerId],
          declarations: [...nextState.players[playerId].declarations, ...playerDeclarations],
        },
      },
    }

    for (const declaration of playerDeclarations) {
      const label = declaration.type === 'tringa' ? 'Tringa' : 'Ronda'
      const scored = declarationScores[playerId] > 0
      nextState = addEvent(
        nextState,
        declaration.type,
        scored
          ? `${PLAYER_NAMES[playerId]} won ${label} points`
          : `${PLAYER_NAMES[playerId]} declared ${label}`,
        playerId,
        scored ? declarationScores[playerId] : undefined,
        declaration.cards,
      )
    }
  }

  return nextState
}

const buildFreshRound = ({
  mode,
  settings,
  scores,
  dealer,
  rng,
}: {
  mode: GameMode
  settings: GameSettings
  scores: Record<PlayerId, number>
  dealer: PlayerId
  rng: RandomSource
}): RondaGameState => {
  const starter = getOpponent(dealer)
  const shuffled = shuffleDeck(createDeck(), rng)
  const initial = dealInitial(shuffled, dealer, rng, settings.strictOpeningTable)
  const baseState: RondaGameState = {
    mode,
    settings,
    phase: 'playing',
    deck: initial.deck,
    table: initial.table,
    discard: [],
    players: {
      player: createPlayer('player', initial.hands.player, scores.player, getConfiguredPlayerName(settings, 'player')),
      bot: createPlayer('bot', initial.hands.bot, scores.bot, getConfiguredPlayerName(settings, 'bot')),
    },
    currentPlayer: starter,
    dealer,
    starter,
    turn: 1,
    dealNumber: 1,
    lastPlayed: undefined,
    lastCaptureBy: undefined,
    pendingHez2: undefined,
    hez2UsedThisDeal: {
      player: false,
      bot: false,
    },
    activeSuit: undefined,
    drawPenalty: 0,
    mustPlayAgain: undefined,
    events: [],
    stats: {
      player: createRoundStats(),
      bot: createRoundStats(),
    },
    quickChat: [],
    winner: undefined,
  }

  return applyDealDeclarations(
    addEvent(baseState, 'deal', 'Cards dealt. The table is ready.', undefined, undefined, initial.table),
  )
}

const drawOpeningHez2Card = (deck: Card[]): { topCard: Card; deck: Card[] } => {
  const regularIndex = deck.findIndex((card) => !isSpecialHez2Rank(card.rank))
  const topIndex = regularIndex >= 0 ? regularIndex : 0
  const topCard = deck[topIndex]

  return {
    topCard,
    deck: deck.filter((_, index) => index !== topIndex),
  }
}

const buildFreshHez2Round = ({
  settings,
  scores,
  dealer,
  rng,
}: {
  settings: GameSettings
  scores: Record<PlayerId, number>
  dealer: PlayerId
  rng: RandomSource
}): RondaGameState => {
  const starter = getOpponent(dealer)
  const shuffled = shuffleDeck(createDeck(), rng)
  const playerDraw = drawCards(shuffled, 4)
  const botDraw = drawCards(playerDraw.deck, 4)
  const opening = drawOpeningHez2Card(botDraw.deck)
  const baseState: RondaGameState = {
    mode: 'hez2',
    settings,
    phase: 'playing',
    deck: opening.deck,
    table: [opening.topCard],
    discard: [opening.topCard],
    players: {
      player: createPlayer('player', playerDraw.drawn, scores.player, getConfiguredPlayerName(settings, 'player')),
      bot: createPlayer('bot', botDraw.drawn, scores.bot, getConfiguredPlayerName(settings, 'bot')),
    },
    currentPlayer: starter,
    dealer,
    starter,
    turn: 1,
    dealNumber: 1,
    lastPlayed: undefined,
    lastCaptureBy: undefined,
    pendingHez2: undefined,
    hez2UsedThisDeal: {
      player: false,
      bot: false,
    },
    activeSuit: opening.topCard.suit,
    drawPenalty: 0,
    mustPlayAgain: undefined,
    events: [],
    stats: {
      player: createRoundStats(),
      bot: createRoundStats(),
    },
    quickChat: [],
    winner: undefined,
  }

  return addEvent(baseState, 'deal', 'Hez2 cards dealt. Match the middle card.', undefined, undefined, [
    opening.topCard,
  ])
}

export const createNewGame = (
  mode: GameMode = 'classic',
  settingsOverride: Partial<GameSettings> = {},
  seed?: number,
): RondaGameState => {
  const settings: GameSettings = {
    ...DEFAULT_SETTINGS,
    ...settingsOverride,
  }
  const rng = seed === undefined ? Math.random : createSeededRng(seed)

  if (mode === 'hez2') {
    return buildFreshHez2Round({
      settings,
      scores: { player: 0, bot: 0 },
      dealer: 'bot',
      rng,
    })
  }

  return buildFreshRound({
    mode,
    settings,
    scores: { player: 0, bot: 0 },
    dealer: 'bot',
    rng,
  })
}

export const startNextRound = (state: RondaGameState, seed?: number): RondaGameState => {
  const rng = seed === undefined ? Math.random : createSeededRng(seed)
  const nextDealer = getOpponent(state.dealer)

  if (state.mode === 'hez2') {
    return buildFreshHez2Round({
      settings: state.settings,
      scores: {
        player: state.players.player.score,
        bot: state.players.bot.score,
      },
      dealer: nextDealer,
      rng,
    })
  }

  return buildFreshRound({
    mode: state.mode,
    settings: state.settings,
    scores: {
      player: state.players.player.score,
      bot: state.players.bot.score,
    },
    dealer: nextDealer,
    rng,
  })
}

export const canTriggerHez2 = (state: RondaGameState, playerId: PlayerId): boolean =>
  state.mode === 'hez2' &&
  state.phase === 'playing' &&
  state.currentPlayer === playerId &&
  !state.hez2UsedThisDeal[playerId] &&
  state.deck.length >= 2 &&
  state.players[playerId].hand.length > 0

export const triggerHez2 = (state: RondaGameState, playerId: PlayerId): RondaGameState => {
  if (!canTriggerHez2(state, playerId)) {
    return state
  }

  const draw = drawHez2Options(state.deck)
  if (!draw.options) {
    return state
  }

  return addEvent(
    {
      ...state,
      phase: 'hez2-choice',
      deck: draw.deck,
      pendingHez2: {
        playerId,
        options: draw.options,
      },
      hez2UsedThisDeal: {
        ...state.hez2UsedThisDeal,
        [playerId]: true,
      },
    },
    'hez2',
    `${PLAYER_NAMES[playerId]} triggered Hez 2`,
    playerId,
    undefined,
    draw.options,
  )
}

export const resolveHez2Choice = (
  state: RondaGameState,
  playerId: PlayerId,
  chosenCardId: string,
): RondaGameState => {
  if (state.phase !== 'hez2-choice' || state.pendingHez2?.playerId !== playerId) {
    return state
  }

  const chosen = state.pendingHez2.options.find((card) => card.id === chosenCardId)
  const unchosen = state.pendingHez2.options.find((card) => card.id !== chosenCardId)

  if (!chosen || !unchosen) {
    return state
  }

  const nextDeck = state.settings.hez2UnchosenDestination === 'deck' ? [...state.deck, unchosen] : state.deck
  const nextDiscard =
    state.settings.hez2UnchosenDestination === 'discard' ? [...state.discard, unchosen] : state.discard
  const nextTable =
    state.settings.hez2UnchosenDestination === 'table' ? [...state.table, unchosen] : state.table

  return addEvent(
    {
      ...state,
      phase: 'playing',
      deck: nextDeck,
      discard: nextDiscard,
      table: nextTable,
      pendingHez2: undefined,
      players: {
        ...state.players,
        [playerId]: {
          ...state.players[playerId],
          hand: [...state.players[playerId].hand, chosen],
        },
      },
    },
    'hez2',
    `${PLAYER_NAMES[playerId]} kept ${getRankLabel(chosen.rank)} ${getSuitLabel(chosen.suit)}`,
    playerId,
    undefined,
    [chosen],
  )
}

export const getHez2TopCard = (state: RondaGameState): Card | undefined =>
  state.discard[state.discard.length - 1] ?? state.table[0]

export const getHez2PlayableCards = (state: RondaGameState, playerId: PlayerId): Card[] => {
  const topCard = getHez2TopCard(state)
  if (!topCard || state.mode !== 'hez2') return []

  return state.players[playerId].hand.filter((card) =>
    isHez2Playable({
      card,
      topCard,
      activeSuit: state.activeSuit,
      drawPenalty: state.drawPenalty,
    }),
  )
}

const drawFromHez2Deck = (
  state: RondaGameState,
  count: number,
): { drawn: Card[]; deck: Card[]; discard: Card[]; recycled: number } => {
  let deck = [...state.deck]
  let discard = [...state.discard]
  let recycled = 0

  if (deck.length < count && discard.length > 1) {
    const topCard = discard[discard.length - 1]
    const recycledCards = shuffleDeck(discard.slice(0, -1))
    recycled = recycledCards.length
    deck = [...deck, ...recycledCards]
    discard = [topCard]
  }

  const draw = drawCards(deck, Math.min(count, deck.length))

  return {
    drawn: draw.drawn,
    deck: draw.deck,
    discard,
    recycled,
  }
}

export const canRecycleHez2Discard = (state: RondaGameState): boolean =>
  state.mode === 'hez2' && state.discard.length > 1

const completeHez2Turn = (
  state: RondaGameState,
  playerId: PlayerId,
  playedCard: Card,
  handAfterPlay: Card[],
  options: {
    autoChooseSuitForBot?: boolean
  } = {},
): RondaGameState => {
  const opponent = getOpponent(playerId)
  const discard = [...state.discard, playedCard]
  const table = [playedCard]
  let nextState: RondaGameState = {
    ...state,
    turn: state.turn + 1,
    table,
    discard,
    activeSuit: playedCard.suit,
    mustPlayAgain: undefined,
    players: {
      ...state.players,
      [playerId]: {
        ...state.players[playerId],
        hand: handAfterPlay,
      },
    },
  }

  if (handAfterPlay.length === 0) {
    return addEvent(
      {
        ...nextState,
        phase: 'round-over',
        currentPlayer: opponent,
        winner: playerId,
        players: {
          ...nextState.players,
          [playerId]: {
            ...nextState.players[playerId],
            score: nextState.players[playerId].score + 1,
            roundScore: nextState.players[playerId].roundScore + 1,
          },
        },
      },
      'round-over',
      `${PLAYER_NAMES[playerId]} finished their hand.`,
      playerId,
      1,
      [playedCard],
    )
  }

  if (playedCard.rank === 2) {
    nextState = {
      ...nextState,
      currentPlayer: opponent,
      drawPenalty: state.drawPenalty + 2,
    }
    return addEvent(nextState, 'hez2', `${PLAYER_NAMES[playerId]} played 2. Hez 2!`, playerId, undefined, [
      playedCard,
    ])
  }

  if (playedCard.rank === 7) {
    if (playerId === 'bot' && options.autoChooseSuitForBot !== false) {
      const chosenSuit = chooseBestHez2Suit(handAfterPlay)
      return addEvent(
        {
          ...nextState,
          currentPlayer: opponent,
          activeSuit: chosenSuit,
          drawPenalty: 0,
        },
        'suit',
        `Bot changed suit to ${getSuitLabel(chosenSuit)}`,
        playerId,
        undefined,
        [playedCard],
      )
    }

    return addEvent(
      {
        ...nextState,
        phase: 'suit-choice',
        currentPlayer: playerId,
        drawPenalty: 0,
      },
      'suit',
      'Choose the next suit',
      playerId,
      undefined,
      [playedCard],
    )
  }

  if (playedCard.rank === 1) {
    return addEvent(
      {
        ...nextState,
        currentPlayer: playerId,
        drawPenalty: 0,
        mustPlayAgain: playerId,
      },
      'skip',
      `${PLAYER_NAMES[playerId]} played 1. Stop!`,
      playerId,
      undefined,
      [playedCard],
    )
  }

  return {
    ...nextState,
    currentPlayer: opponent,
    drawPenalty: 0,
  }
}

export const playHez2Card = (
  state: RondaGameState,
  playerId: PlayerId,
  cardId: string,
  options: {
    autoChooseSuitForBot?: boolean
  } = {},
): RondaGameState => {
  if (state.mode !== 'hez2' || state.phase !== 'playing' || state.currentPlayer !== playerId) {
    return state
  }

  const topCard = getHez2TopCard(state)
  const card = state.players[playerId].hand.find((handCard) => handCard.id === cardId)
  if (!topCard || !card) {
    return state
  }

  if (!isHez2Playable({ card, topCard, activeSuit: state.activeSuit, drawPenalty: state.drawPenalty })) {
    return state
  }

  const handAfterPlay = state.players[playerId].hand.filter((handCard) => handCard.id !== cardId)
  return completeHez2Turn(state, playerId, card, handAfterPlay, options)
}

export const drawHez2Cards = (state: RondaGameState, playerId: PlayerId): RondaGameState => {
  if (state.mode !== 'hez2' || state.phase !== 'playing' || state.currentPlayer !== playerId) {
    return state
  }

  if (state.deck.length === 0 && !canRecycleHez2Discard(state)) {
    return state
  }

  const count = getDrawCountForHez2(state.drawPenalty)
  const draw = drawFromHez2Deck(state, count)
  const opponent = getOpponent(playerId)

  const nextState: RondaGameState = {
    ...state,
    turn: state.turn + 1,
    deck: draw.deck,
    discard: draw.discard,
    drawPenalty: 0,
    mustPlayAgain: undefined,
    currentPlayer: opponent,
    players: {
      ...state.players,
      [playerId]: {
        ...state.players[playerId],
        hand: [...state.players[playerId].hand, ...draw.drawn],
      },
    },
  }
  const message =
    draw.recycled > 0
      ? `${PLAYER_NAMES[playerId]} shuffled played cards and drew ${draw.drawn.length}.`
      : `${PLAYER_NAMES[playerId]} drew ${draw.drawn.length} card${draw.drawn.length === 1 ? '' : 's'}.`

  return addEvent(
    nextState,
    draw.recycled > 0 ? 'shuffle' : 'draw',
    message,
    playerId,
    undefined,
    draw.drawn,
  )
}

export const canPassHez2Turn = (state: RondaGameState, playerId: PlayerId): boolean =>
  state.mode === 'hez2' &&
  state.phase === 'playing' &&
  state.currentPlayer === playerId &&
  state.deck.length === 0 &&
  !canRecycleHez2Discard(state) &&
  getHez2PlayableCards(state, playerId).length === 0

export const passHez2Turn = (state: RondaGameState, playerId: PlayerId): RondaGameState => {
  if (!canPassHez2Turn(state, playerId)) {
    return state
  }

  return addEvent(
    {
      ...state,
      turn: state.turn + 1,
      currentPlayer: getOpponent(playerId),
      drawPenalty: 0,
      mustPlayAgain: undefined,
    },
    'pass',
    `${PLAYER_NAMES[playerId]} passed.`,
    playerId,
  )
}

export const chooseHez2Suit = (
  state: RondaGameState,
  playerId: PlayerId,
  suit: Card['suit'],
): RondaGameState => {
  if (state.mode !== 'hez2' || state.phase !== 'suit-choice' || state.currentPlayer !== playerId) {
    return state
  }

  return addEvent(
    {
      ...state,
      phase: 'playing',
      activeSuit: suit,
      currentPlayer: getOpponent(playerId),
    },
    'suit',
    `${PLAYER_NAMES[playerId]} changed suit to ${getSuitLabel(suit)}`,
    playerId,
  )
}

const dealMoreCardsIfNeeded = (state: RondaGameState, nextPlayer: PlayerId): RondaGameState => {
  if (state.players.player.hand.length > 0 || state.players.bot.hand.length > 0 || state.deck.length === 0) {
    return {
      ...state,
      currentPlayer: nextPlayer,
    }
  }

  const deal = dealNextHands(state.deck, state.starter)
  const dealtState: RondaGameState = {
    ...state,
    deck: deal.deck,
    dealNumber: state.dealNumber + 1,
    currentPlayer: nextPlayer,
    lastPlayed: undefined,
    hez2UsedThisDeal: {
      player: false,
      bot: false,
    },
    players: {
      player: {
        ...state.players.player,
        hand: deal.hands.player,
      },
      bot: {
        ...state.players.bot,
        hand: deal.hands.bot,
      },
    },
  }

  return applyDealDeclarations(addEvent(dealtState, 'deal', 'Three new cards each.', undefined, undefined))
}

const getDealerFinalBonusWinner = (
  state: RondaGameState,
  playedBy: PlayerId,
  playedCard: Card,
  didCapture: boolean,
): PlayerId | undefined => {
  if (!state.settings.dealerFinalBonus || playedBy !== state.dealer) {
    return undefined
  }

  if (didCapture && playedCard.rank === 12) {
    return state.dealer
  }

  if (!didCapture || playedCard.rank === 1) {
    return getOpponent(state.dealer)
  }

  return undefined
}

const finalizeRound = (
  state: RondaGameState,
  playedBy: PlayerId,
  playedCard: Card,
  didCapture: boolean,
): RondaGameState => {
  const captured = {
    player: [...state.players.player.captured],
    bot: [...state.players.bot.captured],
  }

  if (state.table.length > 0 && state.lastCaptureBy) {
    captured[state.lastCaptureBy] = [...captured[state.lastCaptureBy], ...state.table]
  }

  const scoring = calculateRoundScore({
    captured,
    settings: state.settings,
    lastCaptureBy: state.lastCaptureBy,
    dealerFinalBonusWinner: getDealerFinalBonusWinner(state, playedBy, playedCard, didCapture),
  })

  const playerScore = state.players.player.score + scoring.totals.player
  const botScore = state.players.bot.score + scoring.totals.bot
  const winner =
    playerScore >= state.settings.targetScore || botScore >= state.settings.targetScore
      ? playerScore >= botScore
        ? 'player'
        : 'bot'
      : undefined

  const finishedState: RondaGameState = {
    ...state,
    phase: 'round-over',
    table: [],
    players: {
      player: {
        ...state.players.player,
        captured: captured.player,
        score: playerScore,
        roundScore: state.players.player.roundScore + scoring.totals.player,
      },
      bot: {
        ...state.players.bot,
        captured: captured.bot,
        score: botScore,
        roundScore: state.players.bot.roundScore + scoring.totals.bot,
      },
    },
    winner,
  }

  const playerCards = captured.player.length
  const botCards = captured.bot.length
  const message = `Round scored: You ${playerCards} cards, Bot ${botCards} cards.`

  return addEvent(finishedState, 'round-over', message)
}

export const playCard = (state: RondaGameState, playerId: PlayerId, cardId: string): RondaGameState => {
  if (state.phase !== 'playing' || state.currentPlayer !== playerId) {
    return state
  }

  const card = state.players[playerId].hand.find((handCard) => handCard.id === cardId)
  if (!card) {
    return state
  }

  const nextHand = state.players[playerId].hand.filter((handCard) => handCard.id !== cardId)
  const capture = evaluateCapture(card, state.table, playerId, state.lastPlayed, state.settings)
  const opponent = getOpponent(playerId)
  const isFinalCardOfRound =
    state.deck.length === 0 &&
    nextHand.length === 0 &&
    state.players[opponent].hand.length === 0
  const suppressMissaPoint = isFinalCardOfRound && playerId === state.dealer
  let nextState: RondaGameState = {
    ...state,
    turn: state.turn + 1,
    table: capture.isCapture ? capture.remainingTable : [...state.table, card],
    currentPlayer: opponent,
    lastCaptureBy: capture.isCapture ? playerId : state.lastCaptureBy,
    lastPlayed: {
      playerId,
      card,
      stayedOnTable: !capture.isCapture,
      turn: state.turn,
      dealNumber: state.dealNumber,
    },
    players: {
      ...state.players,
      [playerId]: {
        ...state.players[playerId],
        hand: nextHand,
        captured: capture.isCapture
          ? [...state.players[playerId].captured, ...capture.capturedCards]
          : state.players[playerId].captured,
      },
    },
  }

  if (capture.isCapture) {
    nextState = addEvent(
      nextState,
      'capture',
      `${PLAYER_NAMES[playerId]} captured ${capture.capturedCards.length} cards`,
      playerId,
      undefined,
      capture.capturedCards,
    )
  }

  if (capture.isDerba) {
    nextState = addPoints(nextState, playerId, 1)
    nextState = addEvent(nextState, 'derba', 'Derba!', playerId, 1, [card])
  }

  if (capture.isMissa && !suppressMissaPoint) {
    nextState = addPoints(nextState, playerId, 1)
    nextState = addEvent(nextState, 'missa', 'Missa!', playerId, 1, capture.capturedCards)
  }

  const handsAreEmpty = nextState.players.player.hand.length === 0 && nextState.players.bot.hand.length === 0

  if (handsAreEmpty && nextState.deck.length === 0) {
    return finalizeRound(nextState, playerId, card, capture.isCapture)
  }

  return dealMoreCardsIfNeeded(nextState, opponent)
}

export const getPossibleCaptureIds = (state: RondaGameState, card: Card): Set<string> =>
  new Set(getCaptureTableCards(card, state.table).map((tableCard) => tableCard.id))
