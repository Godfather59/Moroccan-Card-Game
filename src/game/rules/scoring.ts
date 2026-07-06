import type { Card, GameSettings, PlayerId, RoundScoreBreakdown } from '../types'

export const createEmptyPointRecord = (): Record<PlayerId, number> => ({
  player: 0,
  bot: 0,
})

export const calculateCapturedCardPoints = (
  captured: Record<PlayerId, Card[]>,
  settings: GameSettings,
): Record<PlayerId, number> => {
  if (settings.capturedCardScoring === 'eachCard') {
    return {
      player: captured.player.length,
      bot: captured.bot.length,
    }
  }

  if (captured.player.length === captured.bot.length) {
    return createEmptyPointRecord()
  }

  const leader: PlayerId = captured.player.length > captured.bot.length ? 'player' : 'bot'
  const points = Math.max(0, captured[leader].length - 20)

  return {
    player: leader === 'player' ? points : 0,
    bot: leader === 'bot' ? points : 0,
  }
}

export const calculateRoundScore = ({
  captured,
  settings,
  lastCaptureBy,
  dealerFinalBonusWinner,
}: {
  captured: Record<PlayerId, Card[]>
  settings: GameSettings
  lastCaptureBy?: PlayerId
  dealerFinalBonusWinner?: PlayerId
}): RoundScoreBreakdown => {
  const capturedCardPoints = calculateCapturedCardPoints(captured, settings)
  const lastCaptureBonus = createEmptyPointRecord()
  const dealerFinalBonus = createEmptyPointRecord()

  if (settings.lastCaptureBonus && lastCaptureBy) {
    lastCaptureBonus[lastCaptureBy] = 1
  }

  if (settings.dealerFinalBonus && dealerFinalBonusWinner) {
    dealerFinalBonus[dealerFinalBonusWinner] = 5
  }

  return {
    capturedCardPoints,
    lastCaptureBonus,
    dealerFinalBonus,
    totals: {
      player: capturedCardPoints.player + lastCaptureBonus.player + dealerFinalBonus.player,
      bot: capturedCardPoints.bot + lastCaptureBonus.bot + dealerFinalBonus.bot,
    },
  }
}
