import type { GameEvent } from '../game/types'

type SoundName = 'card' | 'capture' | 'shuffle' | 'draw' | 'special' | 'win'

const frequencies: Record<SoundName, [number, number]> = {
  card: [420, 0.045],
  capture: [620, 0.08],
  shuffle: [190, 0.12],
  draw: [330, 0.055],
  special: [760, 0.11],
  win: [880, 0.16],
}

let audioContext: AudioContext | undefined

const getAudioContext = (): AudioContext | undefined => {
  if (typeof window === 'undefined') return undefined
  const AudioCtor = window.AudioContext ?? window.webkitAudioContext
  if (!AudioCtor) return undefined

  audioContext ??= new AudioCtor()
  return audioContext
}

export const playSound = (sound: SoundName, enabled: boolean): void => {
  if (!enabled) return

  const context = getAudioContext()
  if (!context) return

  const [frequency, duration] = frequencies[sound]
  const oscillator = context.createOscillator()
  const gain = context.createGain()
  const now = context.currentTime

  oscillator.type = sound === 'shuffle' ? 'sawtooth' : 'triangle'
  oscillator.frequency.setValueAtTime(frequency, now)
  oscillator.frequency.exponentialRampToValueAtTime(Math.max(80, frequency * 0.65), now + duration)
  gain.gain.setValueAtTime(0.0001, now)
  gain.gain.exponentialRampToValueAtTime(0.08, now + 0.01)
  gain.gain.exponentialRampToValueAtTime(0.0001, now + duration)

  oscillator.connect(gain)
  gain.connect(context.destination)
  oscillator.start(now)
  oscillator.stop(now + duration + 0.02)
}

export const playSoundForEvent = (event: GameEvent | undefined, enabled: boolean): void => {
  if (!event) return

  if (event.type === 'capture') playSound('capture', enabled)
  else if (event.type === 'shuffle') playSound('shuffle', enabled)
  else if (event.type === 'draw') playSound('draw', enabled)
  else if (event.type === 'round-over') playSound('win', enabled)
  else if (['missa', 'derba', 'ronda', 'tringa', 'hez2', 'skip', 'suit'].includes(event.type)) {
    playSound('special', enabled)
  } else if (event.type === 'deal' || event.type === 'pass') {
    playSound('card', enabled)
  }
}

declare global {
  interface Window {
    webkitAudioContext?: typeof AudioContext
  }
}
