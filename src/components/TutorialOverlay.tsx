import { ArrowLeft, ArrowRight, Check, RotateCcw, SkipForward, X } from 'lucide-react';
import { TutorialSnapshot, UpgradeLevels } from '../game/types';
import { FINAL_TUTORIAL_QUOTE, TUTORIAL_STEPS } from '../game/tutorial';
import { REGION_META, UPGRADE_DEFS, getUpgradeCost } from '../game/progression';
import { CORE_WORLDS } from '../game/regions';
import {
  FINAL_TUTORIAL_QUOTE_LOC,
  Language,
  formatNum,
  getHazardTypeLabel,
  getLocalizedTutorialStep,
  getLocalizedUpgrade,
  getUniqueEnemyRoleLabel,
  t,
  translateRegionName,
} from '../game/i18n';

interface TutorialOverlayProps {
  language: Language;
  tutorial: TutorialSnapshot;
  onPrev: () => void;
  onNext: () => void;
  onSkipStep: () => void;
  onRetry: () => void;
  onRestart: () => void;
  onTogglePalette: () => void;
  onSandboxUpgrade: (key: keyof UpgradeLevels) => boolean;
  onExit: () => void;
  onEnterWorld: () => void;
  onReplay: () => void;
}

function translateActionLabel(raw: string, lang: Language, regionName: string): string {
  if (lang === 'en') return raw;
  switch (raw) {
    case 'Movement verified':
      return t(lang, 'tut_move_done');
    case 'Static camouflage active':
      return t(lang, 'tut_hide_done');
    case 'Hidden! Now move to reappear':
      return t(lang, 'tut_hide_then_move');
    case 'Safely inside rear blind spot':
      return t(lang, 'tut_blindspot_done');
    case 'Blind spot verified — watching enemy turn':
      return t(lang, 'tut_blindspot_turn');
    case 'Stealth execution complete':
      return t(lang, 'tut_execute_done');
    case 'Noise Pulse activated':
      return t(lang, 'tut_pulse_done');
    case 'Move closer to the targets & pulse again':
      return t(lang, 'tut_pulse_closer');
    case 'Tutorial Signal Core collected':
      return t(lang, 'tut_core_done');
    case 'Unknown Signal located':
      return t(lang, 'tut_signal_done');
    case 'Sandbox upgrade tested':
      return t(lang, 'tut_sandbox_done');
    default:
      if (raw.startsWith('Tuned to ')) {
        return t(lang, 'tut_palette_done', { name: regionName });
      }
      return '';
  }
}

export function TutorialOverlay({
  language,
  tutorial,
  onPrev,
  onNext,
  onSkipStep,
  onRetry,
  onRestart,
  onTogglePalette,
  onSandboxUpgrade,
  onExit,
  onEnterWorld,
  onReplay,
}: TutorialOverlayProps) {
  const rawStep = TUTORIAL_STEPS[tutorial.stepIndex] ?? TUTORIAL_STEPS[0];
  const step = getLocalizedTutorialStep(tutorial.stepIndex, language, rawStep);
  const isFirst = tutorial.stepIndex === 0;
  const isLast = tutorial.stepIndex === tutorial.totalSteps - 1;
  const canContinue = !rawStep.requiresAction || tutorial.actionCompleted;
  const paletteMeta = REGION_META[tutorial.paletteRegion];
  const paletteWorld = CORE_WORLDS[tutorial.paletteRegion];
  const paletteName = translateRegionName(paletteWorld.id, paletteMeta.label, language);
  const isFa = language === 'fa';
  const PrevIcon = isFa ? ArrowRight : ArrowLeft;
  const NextIcon = isFa ? ArrowLeft : ArrowRight;

  const localizedActionLabel =
    translateActionLabel(tutorial.actionLabel, language, paletteName) ||
    (tutorial.actionCompleted ? step.controls : step.actionGoal || step.controls);

  // Final Step 10 summary screen with exact required quote
  if (isLast) {
    return (
      <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
        <div className="w-full max-w-xl max-h-[90vh] crt-scroll border border-white/30 bg-[#080808]/95 p-6 sm:p-9 space-y-6 text-center">
          <div className="flex items-center justify-center">
            <div className="font-mono-tech text-[11px] tracking-[0.18em] text-neutral-400">
              {t(language, 'step_of', { cur: tutorial.totalSteps, total: tutorial.totalSteps })} ·{' '}
              {step.title}
            </div>
          </div>

          <blockquote className="font-display text-2xl sm:text-3xl font-semibold tracking-[0.1em] text-white leading-snug whitespace-pre-line border-y border-white/15 py-6">
            {FINAL_TUTORIAL_QUOTE_LOC[language] ?? FINAL_TUTORIAL_QUOTE}
          </blockquote>

          <div className="text-xs font-mono-tech tracking-[0.1em] text-neutral-300 leading-relaxed">
            {step.body[0]}
          </div>

          <div className="flex flex-col sm:flex-row gap-3 pt-1">
            <button
              type="button"
              onClick={onEnterWorld}
              className="flex-1 py-3.5 bg-[#f5f5f5] text-[#050505] font-display text-lg font-bold tracking-[0.18em] hover:bg-white cursor-pointer"
            >
              {t(language, 'enter_signal_world')}
            </button>
            <button
              type="button"
              onClick={onReplay}
              className="px-5 py-3.5 border border-white/28 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] hover:border-white hover:text-white cursor-pointer"
            >
              {t(language, 'replay_tutorial')}
            </button>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="pointer-events-none absolute inset-x-0 top-14 sm:top-16 z-20 flex justify-center px-3 sm:px-6">
      <div className="pointer-events-auto w-full max-w-xl max-h-[42vh] crt-scroll border border-white/28 bg-[#060606]/90 px-4 py-3 sm:px-5 sm:py-3.5 space-y-2.5">
        {/* Header & Exit */}
        <div className="flex items-start justify-between gap-3">
          <div className="space-y-0.5 min-w-0">
            <div className="font-mono-tech text-[10px] tracking-[0.16em] text-neutral-400">
              {t(language, 'step_of', {
                cur: tutorial.stepIndex + 1,
                total: tutorial.totalSteps,
              })}
            </div>
            <h2 className="font-display text-lg sm:text-2xl font-semibold tracking-[0.14em] text-white leading-tight">
              {step.title}
            </h2>
          </div>
          <button
            type="button"
            onClick={onExit}
            aria-label={t(language, 'exit')}
            className="flex items-center gap-1.5 px-2.5 h-9 border border-white/20 font-mono-tech text-[10px] tracking-[0.14em] text-neutral-300 hover:border-white/60 hover:text-white cursor-pointer shrink-0"
          >
            <X className="h-3.5 w-3.5" />
            {t(language, 'exit')}
          </button>
        </div>

        {/* Short focused instructions */}
        <div className="space-y-1 text-xs sm:text-[13px] leading-relaxed text-neutral-200">
          {step.body.map((line, i) => (
            <p key={i}>{line}</p>
          ))}
        </div>

        {/* Live Step 3 alert feedback */}
        {tutorial.stepIndex === 2 && tutorial.enemySawPlayer && (
          <div className="font-mono-tech text-[10px] tracking-[0.12em] text-[#e03131] border border-[#e03131]/40 bg-[#e03131]/10 px-2.5 py-1">
            {t(language, 'tut_saw_warning')}
          </div>
        )}

        {/* Step 8 live Frequency World switcher + real gameplay traits */}
        {tutorial.stepIndex === 7 && (
          <div className="border border-white/15 bg-black/55 px-3 py-2 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5 font-mono-tech text-[11px] tracking-[0.12em] text-white">
                <span
                  className="inline-block h-3.5 w-3.5 border border-white/40 shrink-0"
                  style={{ backgroundColor: paletteMeta.palette.swatch }}
                />
                <span>{paletteName}</span>
              </div>
              <button
                type="button"
                onClick={onTogglePalette}
                className="px-3 py-1.5 bg-[#f5f5f5] text-[#050505] font-mono-tech text-[10px] font-semibold tracking-[0.14em] hover:bg-white cursor-pointer"
              >
                {t(language, 'switch_frequency')}
              </button>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5 font-mono-tech text-[10px] tracking-[0.08em] text-neutral-300 border-t border-white/10 pt-1.5">
              <div>
                <span className="text-neutral-500">{t(language, 'trait_enemy')}: </span>
                <span style={{ color: paletteMeta.palette.uiAccent }}>
                  {getUniqueEnemyRoleLabel(paletteWorld.gameplay.uniqueEnemyRole, language)}
                </span>
              </div>
              <div>
                <span className="text-neutral-500">{t(language, 'trait_hazard')}: </span>
                <span className="text-neutral-200">
                  {getHazardTypeLabel(paletteWorld.gameplay.hazardType, language)}
                </span>
              </div>
            </div>
          </div>
        )}

        {/* Step 9 Interactive Sandbox Upgrades (zero impact on permanent save) */}
        {tutorial.stepIndex === 8 && (
          <div className="border border-white/18 bg-black/60 p-2.5 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-white/10 pb-1.5">
              <span className="font-mono-tech text-[10px] tracking-[0.12em] text-neutral-300">
                {t(language, 'tut_sandbox_title')}
              </span>
              <span className="font-mono-tech text-[10px] tracking-[0.12em] text-white">
                {t(language, 'tut_sandbox_data')}: {formatNum(tutorial.sandboxData, language)}
              </span>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-1.5">
              {UPGRADE_DEFS.slice(0, 4).map((def) => {
                const level = tutorial.sandboxUpgrades[def.key];
                const maxed = level >= def.maxLevel;
                const cost = getUpgradeCost(def, level);
                const canAfford = !maxed && tutorial.sandboxData >= cost;
                const loc = getLocalizedUpgrade(def.key, level, language);
                return (
                  <button
                    key={def.key}
                    type="button"
                    disabled={!canAfford}
                    onClick={() => onSandboxUpgrade(def.key)}
                    className={`flex items-center justify-between gap-2 border px-2.5 py-1.5 text-start font-mono-tech text-[10px] transition-colors ${
                      canAfford
                        ? 'border-white/35 text-white hover:bg-white hover:text-[#050505] cursor-pointer'
                        : 'border-white/12 text-neutral-500 cursor-default'
                    }`}
                  >
                    <span className="truncate">{loc.title}</span>
                    <span className="shrink-0">
                      {maxed ? t(language, 'maxed') : `${formatNum(cost, language)}`}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        )}

        {/* Interactive action goal & progress bar */}
        <div className="space-y-1">
          <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] tracking-[0.12em]">
            <span
              className={`flex items-center gap-1.5 min-w-0 ${
                tutorial.actionCompleted ? 'text-white' : 'text-neutral-300'
              }`}
            >
              {tutorial.actionCompleted && <Check className="h-3.5 w-3.5 shrink-0 text-white" />}
              <span className="truncate">{localizedActionLabel}</span>
            </span>
            <span className="text-neutral-400 shrink-0">{step.controls}</span>
          </div>
          {rawStep.requiresAction && (
            <div className="h-1 w-full bg-white/15 overflow-hidden">
              <div
                className="h-full origin-left rtl:origin-right bg-[#f5f5f5] transition-transform duration-150"
                style={{ transform: `scaleX(${tutorial.actionProgress})` }}
              />
            </div>
          )}
        </div>

        {/* Navigation controls: Back, Retry, Restart, Skip Step, Continue */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/12 pt-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <button
              type="button"
              disabled={isFirst}
              onClick={onPrev}
              className={`flex items-center gap-1 px-2.5 py-1.5 border font-mono-tech text-[10px] tracking-[0.12em] ${
                isFirst
                  ? 'border-white/10 text-neutral-600 cursor-default'
                  : 'border-white/25 text-neutral-200 hover:border-white hover:text-white cursor-pointer'
              }`}
            >
              <PrevIcon className="h-3 w-3" />
              {t(language, 'back')}
            </button>
            {rawStep.allowRetry && (
              <button
                type="button"
                onClick={onRetry}
                className="flex items-center gap-1 px-2.5 py-1.5 border border-white/25 text-neutral-200 font-mono-tech text-[10px] tracking-[0.12em] hover:border-white hover:text-white cursor-pointer"
              >
                <RotateCcw className="h-3 w-3" />
                {t(language, 'retry')}
              </button>
            )}
            <button
              type="button"
              onClick={onRestart}
              className="px-2.5 py-1.5 border border-white/18 text-neutral-400 font-mono-tech text-[10px] tracking-[0.12em] hover:border-white/55 hover:text-white cursor-pointer"
            >
              {t(language, 'tut_restart')}
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            {rawStep.requiresAction && !tutorial.actionCompleted && (
              <button
                type="button"
                onClick={onSkipStep}
                className="flex items-center gap-1 px-2.5 py-1.5 border border-white/22 text-neutral-300 font-mono-tech text-[10px] tracking-[0.12em] hover:border-white/60 hover:text-white cursor-pointer"
              >
                <SkipForward className="h-3 w-3" />
                {t(language, 'skip_step')}
              </button>
            )}
            <button
              type="button"
              disabled={!canContinue}
              onClick={onNext}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 font-mono-tech text-[10px] font-semibold tracking-[0.14em] ${
                canContinue
                  ? 'bg-[#f5f5f5] text-[#050505] hover:bg-white cursor-pointer'
                  : 'bg-white/15 text-neutral-500 cursor-default'
              }`}
            >
              {t(language, 'continue_btn')}
              <NextIcon className="h-3 w-3" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
