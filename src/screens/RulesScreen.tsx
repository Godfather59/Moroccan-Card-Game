import { ArrowLeft, BookOpen, Sparkles } from 'lucide-react'

interface RulesScreenProps {
  onBack: () => void
}

export function RulesScreen({ onBack }: RulesScreenProps) {
  return (
    <main className="min-h-svh bg-emerald-950 px-4 py-5 text-white">
      <div className="absolute inset-0 opacity-35 moroccan-page-pattern" />
      <div className="relative mx-auto grid w-full max-w-2xl gap-4">
        <div className="flex items-center justify-between">
          <button
            type="button"
            className="inline-flex items-center gap-2 rounded-lg border border-white/15 bg-white/10 px-3 py-2 text-sm font-bold text-amber-50 backdrop-blur transition hover:bg-white/20"
            onClick={onBack}
          >
            <ArrowLeft className="h-4 w-4" />
            Back
          </button>
          <div className="flex items-center gap-2 text-amber-100">
            <BookOpen className="h-5 w-5" />
            <span className="text-sm font-black uppercase tracking-normal">Rules</span>
          </div>
        </div>

        <section className="rounded-lg border border-white/15 bg-white/10 p-5 shadow-card backdrop-blur-md">
          <h1 className="text-3xl font-black text-white">Classic Moroccan Ronda</h1>
          <div className="mt-4 grid gap-3 text-sm font-semibold leading-6 text-amber-50/78">
            <RuleLine title="Deck" body="40 Spanish/Moroccan cards: ranks 1-7, 10, 11, 12 across four suits." />
            <RuleLine title="Deal" body="Each player gets 3 cards. The opening table gets 4 visible cards." />
            <RuleLine title="Turn" body="Play one card. Matching a table rank captures that card and your played card." />
            <RuleLine title="Run capture" body="After a match, capture consecutive higher ranks on the table. Rank 7 connects to 10." />
            <RuleLine title="Missa" body="Clearing the table with a capture awards the missa point when enabled." />
            <RuleLine title="Derba" body="Capturing the opponent's immediately previous equal card awards the derba point when enabled." />
            <RuleLine title="Ronda" body="A pair in hand after a deal declares ronda for 1 point." />
            <RuleLine title="Tringa" body="Three of a kind declares tringa for 5 points when enabled." />
          </div>
        </section>

        <section className="rounded-lg border border-cyan-100/20 bg-cyan-100/10 p-5 shadow-card backdrop-blur-md">
          <div className="flex items-center gap-2 text-cyan-50">
            <Sparkles className="h-5 w-5" />
            <h2 className="text-xl font-black">Jben Gere3 / Hez 2</h2>
          </div>
          <p className="mt-3 text-sm font-semibold leading-6 text-cyan-50/78">
            Hez2 is a separate Moroccan discard game. Each player starts with 4 cards and one card opens in
            the middle. Play by matching suit or number, or draw from the deck. A 2 stacks draw-two, a 7
            changes the active suit, and a 1 is stop, skipping the opponent in this 2-player mode. A 10 plays
            as a normal card. When the deck is empty, the older played cards are shuffled into a new draw
            pile while the current middle card stays in place.
          </p>
        </section>

        <section className="rounded-lg border border-white/10 bg-white/5 p-4 text-xs font-semibold leading-5 text-amber-50/65 backdrop-blur-md">
          Card artwork is loaded from the Maroc Cartes gallery on viaggiareincamper.org for this local prototype.
        </section>
      </div>
    </main>
  )
}

function RuleLine({ title, body }: { title: string; body: string }) {
  return (
    <div className="rounded-lg border border-white/10 bg-emerald-950/25 p-3">
      <span className="block text-xs font-black uppercase tracking-normal text-amber-100">{title}</span>
      <span className="mt-1 block">{body}</span>
    </div>
  )
}
