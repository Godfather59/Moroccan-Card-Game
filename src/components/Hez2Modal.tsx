import { Sparkles } from 'lucide-react'
import { Card } from './Card'
import type { Card as RondaCard, UnchosenHez2Destination } from '../game/types'

interface Hez2ModalProps {
  options: [RondaCard, RondaCard]
  destination: UnchosenHez2Destination
  onChoose: (card: RondaCard) => void
}

const destinationText: Record<UnchosenHez2Destination, string> = {
  deck: 'Unchosen card returns to deck',
  discard: 'Unchosen card goes to discard',
  table: 'Unchosen card goes to table',
}

export function Hez2Modal({ options, destination, onChoose }: Hez2ModalProps) {
  return (
    <div className="fixed inset-0 z-40 grid place-items-center bg-emerald-950/70 p-4 backdrop-blur-md">
      <div className="w-full max-w-sm rounded-lg border border-amber-100/25 bg-[linear-gradient(160deg,rgba(12,70,58,0.94),rgba(68,38,22,0.92))] p-5 text-center shadow-card">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-full border border-amber-200/30 bg-amber-200/15 text-amber-100">
          <Sparkles className="h-6 w-6" />
        </div>
        <h2 className="mt-3 text-2xl font-black text-white">Hez 2!</h2>
        <p className="mt-1 text-sm font-semibold text-amber-50/70">{destinationText[destination]}</p>

        <div className="mt-5 flex items-center justify-center gap-4">
          {options.map((card, index) => (
            <div key={card.id} className="animate-hezSlide" style={{ animationDelay: `${index * 120}ms` }}>
              <Card card={card} highlighted index={index} onClick={onChoose} />
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
