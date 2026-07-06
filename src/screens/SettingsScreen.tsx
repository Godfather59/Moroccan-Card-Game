import { ArrowLeft, Check, SlidersHorizontal } from 'lucide-react'
import type { ReactNode } from 'react'
import type { AnimationLevel, AppLanguage, BotDifficulty, BotSpeed, GameSettings, HandSortMode } from '../game/types'
import { cn } from '../utils/classNames'
import { t } from '../utils/i18n'

interface SettingsScreenProps {
  settings: GameSettings
  onChange: (settings: GameSettings) => void
  onBack: () => void
}

export function SettingsScreen({ settings, onChange, onBack }: SettingsScreenProps) {
  const update = <Key extends keyof GameSettings>(key: Key, value: GameSettings[Key]) => {
    onChange({
      ...settings,
      [key]: value,
    })
  }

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
            {t(settings.language, 'back')}
          </button>
          <div className="flex items-center gap-2 text-amber-100">
            <SlidersHorizontal className="h-5 w-5" />
            <span className="text-sm font-black uppercase tracking-normal">{t(settings.language, 'settings')}</span>
          </div>
        </div>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h1 className="text-3xl font-black text-white">{t(settings.language, 'localRules')}</h1>
          <div className="mt-4 grid gap-3">
            <ToggleRow
              label="Tringa declarations"
              description="Award 5 points for three cards of the same rank after a deal."
              checked={settings.tringaEnabled}
              onChange={(checked) => update('tringaEnabled', checked)}
            />
            <ToggleRow
              label="Missa points"
              description="Award 1 point when a capture clears every card from the table."
              checked={settings.missaEnabled}
              onChange={(checked) => update('missaEnabled', checked)}
            />
            <ToggleRow
              label="Derba points"
              description="Award 1 point for capturing the opponent's immediately previous equal card."
              checked={settings.derbaEnabled}
              onChange={(checked) => update('derbaEnabled', checked)}
            />
            <ToggleRow
              label="Last capture bonus"
              description="Award 1 point to the last player who captured cards in the round."
              checked={settings.lastCaptureBonus}
              onChange={(checked) => update('lastCaptureBonus', checked)}
            />
            <ToggleRow
              label="Dealer final bonus"
              description="Use the 12/1 final-card local variation for the dealer."
              checked={settings.dealerFinalBonus}
              onChange={(checked) => update('dealerFinalBonus', checked)}
            />
            <ToggleRow
              label="Strict opening table"
              description="Opening table avoids duplicate ranks and four-card runs."
              checked={settings.strictOpeningTable}
              onChange={(checked) => update('strictOpeningTable', checked)}
            />
          </div>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'playerNames')}</h2>
          <div className="mt-3 grid gap-3 sm:grid-cols-2">
            <NameInput
              label={t(settings.language, 'yourName')}
              value={settings.playerName}
              placeholder={t(settings.language, 'you')}
              onChange={(value) => update('playerName', value)}
            />
            <NameInput
              label={t(settings.language, 'opponentName')}
              value={settings.opponentName}
              placeholder={t(settings.language, 'bot')}
              onChange={(value) => update('opponentName', value)}
            />
          </div>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'scoring')}</h2>
          <div className="mt-3 grid grid-cols-2 gap-2 rounded-lg bg-emerald-950/35 p-1">
            <SegmentButton
              active={settings.capturedCardScoring === 'marginOver20'}
              onClick={() => update('capturedCardScoring', 'marginOver20')}
            >
              Margin over 20
            </SegmentButton>
            <SegmentButton
              active={settings.capturedCardScoring === 'eachCard'}
              onClick={() => update('capturedCardScoring', 'eachCard')}
            >
              Each card
            </SegmentButton>
          </div>
          <label className="mt-4 grid gap-2 text-sm font-bold text-amber-50/85">
            {t(settings.language, 'targetScore')}: {settings.targetScore}
            <input
              type="range"
              min={21}
              max={61}
              step={5}
              value={settings.targetScore}
              onChange={(event) => update('targetScore', Number(event.target.value))}
              className="accent-amber-300"
            />
          </label>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'handSorting')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-emerald-950/35 p-1">
            {(['category', 'rank', 'manual'] as HandSortMode[]).map((sortMode) => (
              <SegmentButton
                key={sortMode}
                active={settings.handSortMode === sortMode}
                onClick={() => update('handSortMode', sortMode)}
              >
                {t(settings.language, sortMode)}
              </SegmentButton>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'botDifficulty')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-emerald-950/35 p-1">
            {(['easy', 'normal', 'smart'] as BotDifficulty[]).map((difficulty) => (
              <SegmentButton
                key={difficulty}
                active={settings.botDifficulty === difficulty}
                onClick={() => update('botDifficulty', difficulty)}
              >
                {t(settings.language, difficulty)}
              </SegmentButton>
            ))}
          </div>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'gameSpeed')}</h2>
          <div className="mt-3">
            <div className="mb-2 text-xs font-black uppercase tracking-normal text-amber-100/80">
              {t(settings.language, 'botSpeed')}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-emerald-950/35 p-1">
              {(['fast', 'normal', 'slow'] as BotSpeed[]).map((speed) => (
                <SegmentButton
                  key={speed}
                  active={settings.botSpeed === speed}
                  onClick={() => update('botSpeed', speed)}
                >
                  {t(settings.language, speed)}
                </SegmentButton>
              ))}
            </div>
          </div>
          <div className="mt-4">
            <div className="mb-2 text-xs font-black uppercase tracking-normal text-amber-100/80">
              {t(settings.language, 'animationSpeed')}
            </div>
            <div className="grid grid-cols-3 gap-2 rounded-lg bg-emerald-950/35 p-1">
              {(['off', 'normal', 'fancy'] as AnimationLevel[]).map((level) => (
                <SegmentButton
                  key={level}
                  active={settings.animationLevel === level}
                  onClick={() => update('animationLevel', level)}
                >
                  {t(settings.language, level)}
                </SegmentButton>
              ))}
            </div>
          </div>
        </section>

        <section className="rounded-lg border border-white/15 bg-white/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'language')}</h2>
          <div className="mt-3 grid grid-cols-3 gap-2 rounded-lg bg-emerald-950/35 p-1">
            {(['en', 'fr', 'darija'] as AppLanguage[]).map((language) => (
              <SegmentButton
                key={language}
                active={settings.language === language}
                onClick={() => update('language', language)}
              >
                {language === 'en' ? 'English' : language === 'fr' ? 'Francais' : 'Darija'}
              </SegmentButton>
            ))}
          </div>
          <div className="mt-3">
            <ToggleRow
              label={t(settings.language, 'sound')}
              description="Play small card, shuffle, capture, and win sounds."
              checked={settings.soundEnabled}
              onChange={(checked) => update('soundEnabled', checked)}
            />
          </div>
        </section>

        <section className="rounded-lg border border-cyan-100/20 bg-cyan-100/10 p-4 shadow-card backdrop-blur-md">
          <h2 className="text-xl font-black text-white">{t(settings.language, 'onlineMultiplayer')}</h2>
          <p className="mt-2 text-sm font-semibold leading-6 text-cyan-50/75">
            {t(settings.language, 'onlineReady')}: adapter types, room state, and message contracts are in
            <span className="font-black"> src/game/online</span>.
          </p>
        </section>

      </div>
    </main>
  )
}

function NameInput({
  label,
  value,
  placeholder,
  onChange,
}: {
  label: string
  value: string
  placeholder: string
  onChange: (value: string) => void
}) {
  return (
    <label className="grid gap-2 text-sm font-bold text-amber-50/85">
      {label}
      <input
        value={value}
        maxLength={16}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value.slice(0, 16))}
        className="rounded-lg border border-white/15 bg-emerald-950/45 px-3 py-3 text-base font-black text-white outline-none transition placeholder:text-amber-50/35 focus:border-amber-200"
      />
    </label>
  )
}

function ToggleRow({
  label,
  description,
  checked,
  onChange,
}: {
  label: string
  description: string
  checked: boolean
  onChange: (checked: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-3 rounded-lg border border-white/10 bg-emerald-950/25 p-3">
      <span>
        <span className="block text-sm font-black text-white">{label}</span>
        <span className="mt-1 block text-xs font-semibold leading-5 text-amber-50/60">{description}</span>
      </span>
      <button
        type="button"
        className={cn(
          'relative h-8 w-14 shrink-0 rounded-full border transition',
          checked ? 'border-amber-200 bg-amber-300' : 'border-white/15 bg-emerald-950',
        )}
        onClick={() => onChange(!checked)}
        aria-pressed={checked}
      >
        <span
          className={cn(
            'absolute top-1 grid h-6 w-6 place-items-center rounded-full bg-white text-emerald-950 transition',
            checked ? 'left-7' : 'left-1',
          )}
        >
          {checked && <Check className="h-3.5 w-3.5" />}
        </span>
      </button>
    </label>
  )
}

function SegmentButton({
  active,
  onClick,
  children,
}: {
  active: boolean
  onClick: () => void
  children: ReactNode
}) {
  return (
    <button
      type="button"
      className={cn(
        'rounded-lg px-3 py-2 text-sm font-black transition',
        active ? 'bg-amber-300 text-emerald-950 shadow-card' : 'text-amber-50/75 hover:bg-white/10',
      )}
      onClick={onClick}
    >
      {children}
    </button>
  )
}
