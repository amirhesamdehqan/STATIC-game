import { Volume2, VolumeX } from 'lucide-react';
import { SaveData } from '../game/types';
import {
  Language,
  formatNum,
  formatScoreLocalized,
  formatTimeLocalized,
  getLocalizedRankTitle,
  t,
} from '../game/i18n';

interface TitleScreenProps {
  language: Language;
  save: SaveData;
  savedTutorialStep: number;
  onNewGame: () => void;
  onContinue: () => void;
  onOpenStory: () => void;
  onOpenTutorial: () => void;
  onResumeTutorial: () => void;
  onOpenArchive: () => void;
  onOpenStats: () => void;
  onOpenCredits: () => void;
  onOpenSettings: () => void;
  onOpenUpgrades: () => void;
  onToggleMute: () => void;
  showFirstTimePrompt: boolean;
  onDismissPrompt: () => void;
}

export function TitleScreen({
  language,
  save,
  savedTutorialStep,
  onNewGame,
  onContinue,
  onOpenStory,
  onOpenTutorial,
  onResumeTutorial,
  onOpenArchive,
  onOpenStats,
  onOpenCredits,
  onOpenSettings,
  onOpenUpgrades,
  onToggleMute,
  showFirstTimePrompt,
  onDismissPrompt,
}: TitleScreenProps) {
  const hasSavedRun = save.savedSession !== null;
  const isFa = language === 'fa';
  const regionCount = Math.max(
    Object.keys(save.regionRecords ?? {}).length,
    save.discoveredRegions.length
  );
  const canResumeTutorial = savedTutorialStep > 0 && savedTutorialStep < 9 && !save.tutorialCompleted;

  return (
    <div className="pointer-events-none absolute inset-0 overflow-hidden">
      {/* Subtle fixed dark ink scrim on reading-start edge so live TV static shines behind scrolling content */}
      <div
        className={`pointer-events-none fixed inset-y-0 w-full sm:w-[58%] ${
          isFa
            ? 'right-0 bg-gradient-to-l from-[#050505]/90 via-[#050505]/62 to-transparent'
            : 'left-0 bg-gradient-to-r from-[#050505]/90 via-[#050505]/62 to-transparent'
        }`}
        aria-hidden="true"
      />

      {/* Full-viewport smooth scrollable menu layer (mouse wheel, trackpad, touch gestures) */}
      <div className="crt-scroll pointer-events-auto relative z-10 h-full w-full">
        <div className="flex min-h-full flex-col justify-between gap-8 p-6 sm:p-10 md:p-14">
          {/* Top corner sound toggle & rank/best summary (NO duplicate language switcher) */}
          <div className="flex items-start justify-between gap-3">
            <div className="font-mono-tech text-xs tracking-wider text-neutral-200 flex flex-col gap-0.5">
              {save.bestScore > 0 ? (
                <span>
                  {t(language, 'best')} {formatScoreLocalized(save.bestScore, language)} ·{' '}
                  {formatTimeLocalized(save.longestSurvival, language)}
                </span>
              ) : (
                <span>{t(language, 'endless_survival')}</span>
              )}
              <span className="text-[11px] text-neutral-400">
                {getLocalizedRankTitle(save.rankIndex, language)} ·{' '}
                {formatNum(save.signalData, language)} {t(language, 'data')}
              </span>
            </div>
            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={onOpenUpgrades}
                className="h-10 sm:h-11 px-3.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-[11px] tracking-[0.14em] transition-colors hover:border-white hover:text-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'upgrades')} ({formatNum(save.signalData, language)})
              </button>
              <button
                type="button"
                onClick={onToggleMute}
                aria-label={t(language, save.settings.muted ? 'aria_unmute' : 'aria_mute')}
                className="flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border border-white/30 bg-[#050505]/85 text-neutral-100 transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
              >
                {save.settings.muted ? (
                  <VolumeX className="h-4 w-4" />
                ) : (
                  <Volume2 className="h-4 w-4" />
                )}
              </button>
            </div>
          </div>

          {/* Title lockup & professionally ordered Main Menu */}
          <div className="flex flex-col items-start gap-6 my-auto">
            <div className="flex flex-col gap-2.5">
              {isFa ? (
                <div className="flex flex-col items-start gap-2 drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]">
                  <h1 className="text-5xl sm:text-7xl md:text-8xl font-bold text-[#f8f8f8] leading-none">
                    {t(language, 'game_title')}
                  </h1>
                  <div className="flex items-center gap-2 w-60 sm:w-80" aria-hidden="true">
                    <span className="h-[2.5px] w-20 bg-[#e03131]" />
                    <span className="h-[1.2px] flex-1 bg-white/48" />
                  </div>
                  <div className="text-xl sm:text-3xl font-medium text-[#f0f0f0]">
                    {t(language, 'game_subtitle')}
                  </div>
                </div>
              ) : (
                <svg
                  viewBox="0 0 540 132"
                  className="w-[270px] sm:w-[400px] md:w-[490px] h-auto drop-shadow-[0_2px_10px_rgba(0,0,0,0.85)]"
                  role="img"
                  aria-label="STATIC: THE INVISIBLE"
                >
                  <rect x="0" y="64" width="108" height="2.5" fill="#e03131" />
                  <rect x="118" y="64" width="420" height="1.2" fill="#ffffff" opacity="0.48" />

                  <text
                    x="4"
                    y="55"
                    fill="#000000"
                    opacity="0.7"
                    fontFamily="Barlow Condensed, sans-serif"
                    fontWeight="700"
                    fontSize="74"
                    letterSpacing="12"
                  >
                    STATIC
                  </text>
                  <text
                    x="0"
                    y="55"
                    fill="#f8f8f8"
                    fontFamily="Barlow Condensed, sans-serif"
                    fontWeight="700"
                    fontSize="74"
                    letterSpacing="12"
                  >
                    STATIC
                  </text>

                  <text
                    x="2"
                    y="108"
                    fill="#f0f0f0"
                    fontFamily="IBM Plex Mono, monospace"
                    fontWeight="500"
                    fontSize="24"
                    letterSpacing="9"
                  >
                    THE INVISIBLE
                  </text>
                </svg>
              )}

              <p className="max-w-md text-sm sm:text-base leading-relaxed text-neutral-100 drop-shadow-[0_1px_4px_rgba(0,0,0,0.95)]">
                {t(language, 'game_tagline')}
              </p>
            </div>

            {/* Exact Main Menu structure */}
            <nav
              aria-label={t(language, 'main_menu')}
              className="flex flex-col items-start gap-2.5 w-full max-w-[272px]"
            >
              {/* 1. New Game */}
              <button
                type="button"
                onClick={onNewGame}
                className="w-full px-6 py-3 bg-[#f8f8f8] text-[#050505] font-display text-xl font-bold tracking-[0.18em] text-start transition-colors hover:bg-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'new_game')}
              </button>

              {/* 2. Continue */}
              <button
                type="button"
                disabled={!hasSavedRun}
                onClick={onContinue}
                className={`w-full px-5 py-2.5 border font-mono-tech text-xs tracking-[0.16em] text-start transition-colors whitespace-nowrap flex items-center justify-between ${
                  hasSavedRun
                    ? 'border-white/40 bg-[#050505]/85 text-neutral-100 hover:border-white hover:text-white cursor-pointer'
                    : 'border-white/15 bg-[#050505]/65 text-neutral-500 cursor-default'
                }`}
              >
                <span>{t(language, 'continue')}</span>
                {hasSavedRun && save.savedSession && (
                  <span className="text-[10px] text-neutral-400">
                    {formatTimeLocalized(save.savedSession.survivalTime, language)}
                  </span>
                )}
              </button>

              {/* 3. Story */}
              <button
                type="button"
                onClick={onOpenStory}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'story')}
              </button>

              {/* 4. First-Time Guide (+ optional Resume if mid-tutorial) */}
              <button
                type="button"
                onClick={canResumeTutorial ? onResumeTutorial : onOpenTutorial}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap flex items-center justify-between"
              >
                <span>
                  {t(language, canResumeTutorial ? 'resume_tutorial' : 'first_time_guide')}
                </span>
                {canResumeTutorial ? (
                  <span className="text-[10px] text-neutral-400">
                    {formatNum(savedTutorialStep + 1, language)}/{formatNum(10, language)}
                  </span>
                ) : (
                  !save.tutorialCompleted && (
                    <span className="text-[10px] text-[#e03131]">{t(language, 'new_badge')}</span>
                  )
                )}
              </button>

              {/* 5. Region Archive */}
              <button
                type="button"
                onClick={onOpenArchive}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap flex items-center justify-between"
              >
                <span>{t(language, 'region_archive')}</span>
                <span className="text-[10px] text-neutral-400">
                  {formatNum(regionCount, language)}
                </span>
              </button>

              {/* 6. Statistics */}
              <button
                type="button"
                onClick={onOpenStats}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'statistics')}
              </button>

              {/* 7. Credits */}
              <button
                type="button"
                onClick={onOpenCredits}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'credits')}
              </button>

              {/* 8. Settings (contains the ONLY Language selector in the game) */}
              <button
                type="button"
                onClick={onOpenSettings}
                className="w-full px-5 py-2.5 border border-white/30 bg-[#050505]/85 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] text-start transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer whitespace-nowrap"
              >
                {t(language, 'settings')}
              </button>
            </nav>
          </div>

          <div className="pt-2 font-mono-tech text-[11px] sm:text-xs tracking-[0.14em] text-neutral-200 drop-shadow-[0_1px_3px_rgba(0,0,0,0.9)]">
            {t(language, 'controls_footer')}
          </div>
        </div>
      </div>

      {/* Non-intrusive first-time player prompt asking whether to start the guide or skip */}
      {showFirstTimePrompt && (
        <div className="crt-scroll pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
          <div className="w-full max-w-md border border-white/30 bg-[#0b0b0b] p-6 sm:p-7 space-y-5">
            <div className="space-y-2">
              <div className="font-mono-tech text-[10px] tracking-[0.18em] text-neutral-400">
                {t(language, 'first_signal_detected')}
              </div>
              <h2 className="font-display text-2xl font-semibold tracking-[0.14em] text-white">
                {t(language, 'play_guide_title')}
              </h2>
              <p className="text-xs sm:text-sm leading-relaxed text-neutral-300">
                {t(language, 'play_guide_body')}
              </p>
            </div>
            <div className="flex flex-col gap-2.5">
              <button
                type="button"
                onClick={onOpenTutorial}
                className="w-full py-3 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white cursor-pointer"
              >
                {t(language, 'start_guide')}
              </button>
              <button
                type="button"
                onClick={onDismissPrompt}
                className="w-full py-2.5 border border-white/25 text-neutral-200 font-mono-tech text-xs tracking-[0.16em] hover:border-white hover:text-white cursor-pointer"
              >
                {t(language, 'skip_enter_menu')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
