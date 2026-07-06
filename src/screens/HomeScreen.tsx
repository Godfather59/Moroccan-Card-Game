import { BookOpen, CalendarDays, Cog, Play, RotateCcw, Sparkles, Trophy, Wifi } from 'lucide-react'
import type { ReactNode } from 'react'
import { Card } from '../components/Card'
import type { AppLanguage, Card as RondaCard, GameMode } from '../game/types'
import { t } from '../utils/i18n'
import type { PlayerProfile } from '../utils/storage'

interface HomeScreenProps {
  language: AppLanguage
  profile: PlayerProfile
  savedMode?: GameMode
  onPlay: (mode: GameMode) => void
  onDailyChallenge: () => void
  onResume: () => void
  onOnline: () => void
  onSettings: () => void
  onRules: () => void
}

const previewCards: RondaCard[] = [
  { id: 'home-dinar-1', suit: 'dinar', rank: 1 },
  { id: 'home-khal-12', suit: 'khal', rank: 12 },
  { id: 'home-copas-10', suit: 'copas', rank: 10 },
]

export function HomeScreen({
  language,
  profile,
  savedMode,
  onPlay,
  onDailyChallenge,
  onResume,
  onOnline,
  onSettings,
  onRules,
}: HomeScreenProps) {
  return (
    <main className="min-h-svh overflow-hidden bg-emerald-950 text-white">
      <div className="relative mx-auto flex min-h-svh w-full max-w-5xl flex-col px-4 py-5 sm:px-6">
        <div className="absolute inset-0 opacity-45 moroccan-page-pattern" />
        <div className="absolute inset-x-0 top-0 h-64 bg-[radial-gradient(circle_at_50%_0%,rgba(249,199,79,0.24),transparent_58%)]" />

        <nav className="relative z-10 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="grid h-10 w-10 place-items-center rounded-lg border border-amber-100/30 bg-white/10 shadow-card backdrop-blur">
              <Sparkles className="h-5 w-5 text-amber-100" />
            </div>
            <div>
              <p className="text-xs font-black uppercase tracking-normal text-amber-100">Ronda Plus</p>
              <p className="text-[0.7rem] font-semibold text-amber-50/60">{t(language, 'playerVsBot')}</p>
            </div>
          </div>
          <div className="flex gap-2">
            <IconButton label={t(language, 'rules')} onClick={onRules}>
              <BookOpen className="h-4 w-4" />
            </IconButton>
            <IconButton label={t(language, 'settings')} onClick={onSettings}>
              <Cog className="h-4 w-4" />
            </IconButton>
          </div>
        </nav>

        <section className="relative z-10 flex flex-1 flex-col justify-center pb-8 pt-10">
          <div className="grid gap-8 lg:grid-cols-[1fr_0.85fr] lg:items-center">
            <div>
              <div className="mb-4 inline-flex rounded-full border border-amber-100/25 bg-amber-100/10 px-3 py-1 text-xs font-black uppercase tracking-normal text-amber-100">
                Classic Ronda plus Hez 2
              </div>
              <h1 className="max-w-xl text-5xl font-black leading-[0.96] tracking-normal text-white sm:text-7xl">
                Ronda Plus
              </h1>
              <p className="mt-4 max-w-lg text-base font-semibold leading-7 text-amber-50/75">
                A warm Moroccan card table built for quick local rounds against the bot.
              </p>

              <div className="mt-5 grid max-w-lg grid-cols-3 gap-2">
                <ProfileStat label={t(language, 'wins')} value={profile.wins} />
                <ProfileStat label={t(language, 'played')} value={profile.gamesPlayed} />
                <ProfileStat label={t(language, 'best')} value={profile.bestScore} />
              </div>

              <div className="mt-7 grid gap-3 sm:max-w-md">
                {savedMode && (
                  <button
                    type="button"
                    className="group inline-flex items-center justify-between rounded-lg border border-emerald-100/25 bg-white/[0.12] px-5 py-4 text-left text-base font-black text-emerald-50 shadow-card backdrop-blur transition hover:-translate-y-1 hover:bg-white/20 active:scale-[0.98]"
                    onClick={onResume}
                  >
                    <span>
                      <span className="block">{t(language, 'resumeSavedGame')}</span>
                      <span className="mt-1 block text-xs uppercase tracking-normal text-amber-100/75">
                        {t(language, 'savedOnPhone')} · {savedMode === 'hez2' ? t(language, 'hez2') : t(language, 'classic')}
                      </span>
                    </span>
                    <RotateCcw className="h-5 w-5 transition group-hover:-rotate-45" />
                  </button>
                )}
                <button
                  type="button"
                  className="group inline-flex items-center justify-between rounded-lg border border-amber-100/30 bg-amber-300 px-5 py-4 text-left text-base font-black text-emerald-950 shadow-card transition hover:-translate-y-1 hover:bg-amber-200 active:scale-[0.98]"
                  onClick={() => onPlay('classic')}
                >
                {t(language, 'playClassic')}
                  <Play className="h-5 w-5 transition group-hover:translate-x-1" />
                </button>
                <button
                  type="button"
                  className="group inline-flex items-center justify-between rounded-lg border border-cyan-100/25 bg-cyan-100/15 px-5 py-4 text-left text-base font-black text-cyan-50 shadow-card backdrop-blur transition hover:-translate-y-1 hover:bg-cyan-100/25 active:scale-[0.98]"
                  onClick={() => onPlay('hez2')}
                >
                  {t(language, 'playHez2')}
                  <Sparkles className="h-5 w-5 transition group-hover:rotate-12" />
                </button>
                <button
                  type="button"
                  className="group inline-flex items-center justify-between rounded-lg border border-violet-100/25 bg-violet-100/15 px-5 py-4 text-left text-base font-black text-violet-50 shadow-card backdrop-blur transition hover:-translate-y-1 hover:bg-violet-100/25 active:scale-[0.98]"
                  onClick={onDailyChallenge}
                >
                  <span>
                    <span className="block">{t(language, 'dailyChallenge')}</span>
                    <span className="mt-1 block text-xs uppercase tracking-normal text-amber-100/75">
                      {t(language, 'best')}: {profile.dailyChallengeBest ?? 0}
                    </span>
                  </span>
                  <CalendarDays className="h-5 w-5 transition group-hover:scale-110" />
                </button>
                <button
                  type="button"
                  className="group inline-flex items-center justify-between rounded-lg border border-emerald-100/25 bg-white/10 px-5 py-4 text-left text-base font-black text-emerald-50 shadow-card backdrop-blur transition hover:-translate-y-1 hover:bg-white/20 active:scale-[0.98]"
                  onClick={onOnline}
                >
                  {t(language, 'onlineMultiplayer')}
                  <Wifi className="h-5 w-5 transition group-hover:scale-110" />
                </button>
              </div>
            </div>

            <div className="relative mx-auto aspect-[3/4] w-full max-w-[280px] sm:max-w-sm">
              <div className="absolute inset-0 rounded-lg border border-amber-100/25 bg-white/10 shadow-card backdrop-blur-md" />
              <div className="absolute inset-3 rounded-lg border border-amber-100/20 bg-[radial-gradient(circle_at_50%_35%,rgba(249,199,79,0.22),rgba(8,61,52,0.92)_62%)]" />
              <div className="absolute left-1/2 top-1/2 h-48 w-48 -translate-x-1/2 -translate-y-1/2 rounded-full border border-amber-100/30" />
              <div className="absolute left-8 top-10 rotate-[-12deg]">
                <Card card={previewCards[0]} compact />
              </div>
              <div className="absolute right-8 top-16 rotate-[10deg]">
                <Card hidden compact />
              </div>
              <div className="absolute bottom-16 left-12 rotate-[7deg]">
                <Card card={previewCards[1]} compact />
              </div>
              <div className="absolute bottom-10 right-12 rotate-[-9deg]">
                <Card card={previewCards[2]} compact />
              </div>
            </div>
          </div>
        </section>
      </div>
    </main>
  )
}

function ProfileStat({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-lg border border-white/10 bg-white/10 p-3 shadow-card backdrop-blur">
      <div className="flex items-center gap-1.5 text-[0.62rem] font-black uppercase tracking-normal text-amber-100/70">
        <Trophy className="h-3.5 w-3.5" />
        {label}
      </div>
      <div className="mt-1 text-2xl font-black text-white">{value}</div>
    </div>
  )
}

function IconButton({
  label,
  children,
  onClick,
}: {
  label: string
  children: ReactNode
  onClick: () => void
}) {
  return (
    <button
      type="button"
      className="grid h-10 w-10 place-items-center rounded-lg border border-white/15 bg-white/10 text-amber-50 backdrop-blur transition hover:bg-white/20"
      onClick={onClick}
      aria-label={label}
      title={label}
    >
      {children}
    </button>
  )
}
