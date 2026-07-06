import { useRef, type CSSProperties } from 'react'
import { getSuitLabel } from '../game/rules'
import type { Card as RondaCard, Rank, Suit } from '../game/types'
import { cn } from '../utils/classNames'

interface CardProps {
  card?: RondaCard
  hidden?: boolean
  disabled?: boolean
  selected?: boolean
  highlighted?: boolean
  capturePreview?: boolean
  compact?: boolean
  large?: boolean
  animateDeal?: boolean
  animationsEnabled?: boolean
  index?: number
  onClick?: (card: RondaCard) => void
  onInspect?: (card: RondaCard) => void
  onPreview?: (card?: RondaCard) => void
}

interface SpritePosition {
  file: 'Galleria_01.jpg' | 'Galleria_02.jpg' | 'Galleria_03.jpg' | 'Galleria_04.jpg'
  cols: number
  rows: number
  col: number
  row: number
}

const MAROC_CARTES_BASE_URL = 'https://www.viaggiareincamper.org/Hobby_carte/Regionali/Maroc'
const MAROC_CARTES_BACK_URL = `${MAROC_CARTES_BASE_URL}/Dorso.jpg`

const spriteMap: Record<Suit, Record<Rank, SpritePosition>> = {
  dinar: {
    1: sprite('Galleria_01.jpg', 0, 0),
    2: sprite('Galleria_01.jpg', 1, 0),
    3: sprite('Galleria_01.jpg', 2, 0),
    4: sprite('Galleria_01.jpg', 3, 0),
    5: sprite('Galleria_01.jpg', 0, 1),
    6: sprite('Galleria_01.jpg', 1, 1),
    7: sprite('Galleria_01.jpg', 2, 1),
    10: sprite('Galleria_01.jpg', 3, 1),
    11: sprite('Galleria_01.jpg', 0, 2),
    12: sprite('Galleria_01.jpg', 1, 2),
  },
  khal: {
    1: sprite('Galleria_01.jpg', 2, 2),
    2: sprite('Galleria_01.jpg', 3, 2),
    3: sprite('Galleria_02.jpg', 0, 0),
    4: sprite('Galleria_02.jpg', 1, 0),
    5: sprite('Galleria_02.jpg', 2, 0),
    6: sprite('Galleria_02.jpg', 3, 0),
    7: sprite('Galleria_02.jpg', 0, 1),
    10: sprite('Galleria_02.jpg', 1, 1),
    11: sprite('Galleria_02.jpg', 2, 1),
    12: sprite('Galleria_02.jpg', 3, 1),
  },
  chbada: {
    1: sprite('Galleria_02.jpg', 0, 2),
    2: sprite('Galleria_02.jpg', 1, 2),
    3: sprite('Galleria_02.jpg', 2, 2),
    4: sprite('Galleria_02.jpg', 3, 2),
    5: sprite('Galleria_03.jpg', 0, 0),
    6: sprite('Galleria_03.jpg', 1, 0),
    7: sprite('Galleria_03.jpg', 2, 0),
    10: sprite('Galleria_03.jpg', 3, 0),
    11: sprite('Galleria_03.jpg', 0, 1),
    12: sprite('Galleria_03.jpg', 1, 1),
  },
  copas: {
    1: sprite('Galleria_03.jpg', 2, 1),
    2: sprite('Galleria_03.jpg', 3, 1),
    3: sprite('Galleria_03.jpg', 0, 2),
    4: sprite('Galleria_03.jpg', 1, 2),
    5: sprite('Galleria_03.jpg', 2, 2),
    6: sprite('Galleria_03.jpg', 3, 2),
    7: sprite('Galleria_04.jpg', 0, 0, 4, 1),
    10: sprite('Galleria_04.jpg', 1, 0, 4, 1),
    11: sprite('Galleria_04.jpg', 2, 0, 4, 1),
    12: sprite('Galleria_04.jpg', 3, 0, 4, 1),
  },
}

function sprite(
  file: SpritePosition['file'],
  col: number,
  row: number,
  cols = 4,
  rows = 3,
): SpritePosition {
  return {
    file,
    cols,
    rows,
    col,
    row,
  }
}

function getBackgroundPosition({ col, row, cols, rows }: SpritePosition): string {
  const x = cols === 1 ? 0 : (col / (cols - 1)) * 100
  const y = rows === 1 ? 0 : (row / (rows - 1)) * 100

  return `${x}% ${y}%`
}

function getCardStyle(card: RondaCard): CSSProperties {
  const spritePosition = spriteMap[card.suit][card.rank]

  return {
    backgroundImage: `url(${MAROC_CARTES_BASE_URL}/${spritePosition.file})`,
    backgroundPosition: getBackgroundPosition(spritePosition),
    backgroundSize: `${spritePosition.cols * 100}% ${spritePosition.rows * 100}%`,
  }
}

export function Card({
  card,
  hidden = false,
  disabled = false,
  selected = false,
  highlighted = false,
  capturePreview = false,
  compact = false,
  large = false,
  animateDeal = true,
  animationsEnabled = true,
  index = 0,
  onClick,
  onInspect,
  onPreview,
}: CardProps) {
  const pressTimer = useRef<number | undefined>(undefined)
  const longPressTriggered = useRef(false)
  const canPlay = Boolean(card && onClick && !disabled && !hidden)
  const canInspect = Boolean(card && onInspect && !hidden)
  const isButton = canPlay || canInspect
  const sizeClass = large
    ? 'h-[23rem] max-h-[72vh] w-[14.7rem] max-w-[82vw]'
    : compact
      ? 'h-[5.25rem] w-[3.45rem]'
      : 'h-32 w-[5.1rem] sm:h-36 sm:w-[5.65rem]'
  const label = hidden || !card ? 'Hidden card' : `${card.rank} ${getSuitLabel(card.suit)}`

  const cardClass = cn(
    'relative shrink-0 overflow-hidden rounded-[2px] bg-white bg-no-repeat shadow-card transition duration-200 will-change-transform maroc-card-face',
    sizeClass,
    animateDeal && animationsEnabled && 'animate-deal',
    selected && 'translate-y-[-10px] shadow-glow',
    highlighted && 'ring-2 ring-amber-300/80',
    capturePreview && 'scale-105 ring-2 ring-cyan-200/80',
    disabled && 'opacity-60',
    canPlay &&
      cn(
        'hover:-translate-y-2 hover:rotate-1 hover:shadow-glow active:scale-95',
        animationsEnabled && 'active:animate-cardPlay',
      ),
    canInspect && !canPlay && 'cursor-zoom-in hover:shadow-glow',
  )

  const style = {
    ...(animateDeal && animationsEnabled ? { animationDelay: `${index * 42}ms` } : {}),
    ...(hidden || !card
      ? {
          backgroundImage: `url(${MAROC_CARTES_BACK_URL})`,
          backgroundSize: '100% 100%',
        }
      : getCardStyle(card)),
  }

  const clearPressTimer = () => {
    if (pressTimer.current !== undefined) {
      window.clearTimeout(pressTimer.current)
      pressTimer.current = undefined
    }
  }

  const startInspectPress = () => {
    if (!canInspect || !card) return
    clearPressTimer()
    longPressTriggered.current = false
    pressTimer.current = window.setTimeout(() => {
      longPressTriggered.current = true
      onInspect?.(card)
    }, 360)
  }

  if (!isButton || !card) {
    return <div className={cardClass} style={style} aria-label={label} />
  }

  const playableCard = card

  return (
    <button
      type="button"
      className={cardClass}
      style={style}
      onClick={() => {
        if (longPressTriggered.current) {
          longPressTriggered.current = false
          return
        }
        if (canPlay) onClick?.(playableCard)
      }}
      onPointerDown={startInspectPress}
      onPointerUp={clearPressTimer}
      onPointerCancel={clearPressTimer}
      onPointerLeave={clearPressTimer}
      onContextMenu={(event) => {
        if (!canInspect) return
        event.preventDefault()
        clearPressTimer()
        onInspect?.(playableCard)
      }}
      onMouseEnter={() => onPreview?.(playableCard)}
      onMouseLeave={() => onPreview?.(undefined)}
      onFocus={() => onPreview?.(playableCard)}
      onBlur={() => onPreview?.(undefined)}
      aria-disabled={disabled || undefined}
      aria-label={canPlay ? `Play ${label}` : `View ${label}`}
      title={label}
    />
  )
}
