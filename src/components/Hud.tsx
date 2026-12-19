import {
  Crosshair,
  HelpCircle,
  Pause,
  Radio,
  Shield,
  SlidersHorizontal,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { EventType, HudSnapshot, ObjectiveKind } from '../game/types';
import {
  Language,
  TranslationKey,
  formatNum,
  formatScoreLocalized,
  formatTimeLocalized,
  getLocalizedDiscoveryMeta,
  getLocalizedEventLabel,
  getLocalizedRankTitle,
  getMissionDisplay,
  t,
  translateRegionName,
  translateRegionQuote,
} from '../game/i18n';
import { SignalRadar } from './SignalRadar';

interface HudProps {
  language: Language;
  hud: HudSnapshot;
  showDetails: boolean;
  onToggleDetails: () => void;
  onPause: () => void;
  onToggleMute: () => void;
  onPulse: () => void;
  onInteract: () => void;
  onOpenUpgrades: () => void;
  onOpenHelp: () => void;
}

export function Hud({
  language,
  hud,
  showDetails,
  onToggleDetails,
  onPause,
  onToggleMute,
  onPulse,
  onInteract,
  onOpenUpgrades,
  onOpenHelp,
}: HudProps) {
  const visPct = Math.round(hud.visibility * 100);
  const visState = hud.isHidden
    ? t(language, 'hidden_immune')
    : hud.visibility < 0.58
      ? t(language, 'fading')
      : t(language, 'visible');
  const pulseReady = hud.pulseCooldown <= 0.05;
  const pulseFill = Math.max(0, Math.min(1, 1 - hud.pulseCooldown / hud.pulseMaxCooldown));
  const mission = hud.mission;
  const missionDisplay = mission ? getMissionDisplay(mission, language) : null;
  const missionPct =
    mission && mission.target > 0 ? Math.min(1, mission.progress / mission.target) : 0;

  const regionNameLoc = translateRegionName(hud.regionId, hud.regionLabel, language);

  const toastText = hud.toast
    ? hud.toast.key
      ? (() => {
          const vars = hud.toast.vars ? { ...hud.toast.vars } : undefined;
          if (vars) {
            if (vars.rankIndex !== undefined) {
              vars.rank = getLocalizedRankTitle(Number(vars.rankIndex), language);
            }
            if (vars.eventType !== undefined) {
              vars.label = getLocalizedEventLabel(vars.eventType as EventType, language);
            }
          }
          return t(language, hud.toast.key as TranslationKey, vars);
        })()
      : hud.toast.text
    : null;

  const interactLabel = hud.interactPrompt
    ? hud.interactPrompt.kind === ObjectiveKind.TRANSMITTER
      ? hud.interactPrompt.canInteract
        ? t(language, 'activate')
        : t(
            language,
            (hud.interactPrompt.requiresCores ?? 1) > 1 ? 'need_cores' : 'need_core',
            { n: hud.interactPrompt.requiresCores ?? 1 }
          )
      : hud.interactPrompt.kind === ObjectiveKind.SIGNAL_CORE
        ? t(language, 'collect')
        : t(language, 'inspect')
    : '';

  const eventLabel = hud.activeEvent
    ? getLocalizedEventLabel(hud.activeEvent.type, language)
    : '';

  return (
    <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-3 sm:p-5">
      {/* Top perimeter row */}
      <div className="flex items-start justify-between gap-3">
        {/* Top-start: Current Objective / Signal Core tracker */}
        <div className="flex flex-col gap-1.5 min-w-[205px] max-w-[280px] sm:max-w-[320px] bg-[#050505]/82 border border-white/18 px-3 py-2.5">
          <div className="flex items-center justify-between gap-3 font-mono-tech text-[10px] tracking-[0.14em] text-neutral-400">
            <span>{t(language, mission ? 'current_objective' : 'signal_status')}</span>
            <span className="text-neutral-200">
              {t(language, 'cores')} {formatNum(hud.coresCarried, language)}/
              {formatNum(hud.energyCapacity, language)}
            </span>
          </div>
          {mission && missionDisplay ? (
            <>
              <div className="font-mono-tech text-xs sm:text-sm font-medium tracking-[0.06em] text-white leading-snug">
                {missionDisplay.title}
              </div>
              <div className="flex items-center justify-between gap-2 font-mono-tech text-[10px] tracking-[0.1em] text-neutral-300">
                <span className="truncate">{missionDisplay.subtitle}</span>
                <span className="shrink-0 text-white">
                  {formatNum(mission.progress, language)}/{formatNum(mission.target, language)}
                </span>
              </div>
              <div className="h-1 w-full bg-white/15 overflow-hidden">
                <div
                  className="h-full origin-left rtl:origin-right transition-transform duration-150"
                  style={{
                    transform: `scaleX(${missionPct})`,
                    backgroundColor: hud.regionAccent,
                  }}
                />
              </div>
              {showDetails && (
                <div className="pt-1 border-t border-white/12 flex flex-col gap-0.5 font-mono-tech text-[10px] tracking-[0.1em] text-neutral-300">
                  <span>
                    {t(language, 'transmitter_label')}:{' '}
                    {t(language, mission.transmitterKnown ? 'signal_locked' : 'unknown_label')}
                  </span>
                  <span>
                    {t(language, 'reward_label')}: +{formatNum(mission.rewardData, language)}{' '}
                    {t(language, 'data')} · +{formatNum(mission.rewardScore, language)}{' '}
                    {t(language, 'pts')}
                  </span>
                </div>
              )}
            </>
          ) : (
            <div className="font-mono-tech text-xs text-neutral-200">
              {t(language, 'scanning_frequency')}
            </div>
          )}
        </div>

        {/* Top-center: Transient event warning, stealth prompt, or action toast */}
        <div className="hidden md:flex flex-col items-center gap-1.5 text-center max-w-sm">
          {hud.activeEvent && (
            <div
              className={`bg-[#050505]/84 border border-white/20 px-3 py-1 font-mono-tech text-xs tracking-[0.16em] ${
                hud.activeEvent.phase === 'warning' ? 'text-[#e03131]' : 'text-white'
              }`}
            >
              {eventLabel}{' '}
              {hud.activeEvent.phase === 'warning'
                ? t(language, 'in_sec', { s: hud.activeEvent.timer.toFixed(1) })
                : `· ${formatNum(Math.ceil(hud.activeEvent.timer), language)}s`}
            </div>
          )}
          {hud.executeApproaching && (
            <div className="bg-[#050505]/84 border border-white/35 px-3 py-1 font-mono-tech text-[11px] tracking-[0.14em] text-white">
              {t(language, 'approaching_target')}
            </div>
          )}
          {!hud.executeApproaching && hud.hasExecuteTarget && (
            <div className="bg-[#050505]/84 border border-white/28 px-3 py-1 font-mono-tech text-[11px] tracking-[0.14em] text-white flex items-center gap-1.5">
              <Crosshair className="h-3 w-3" />
              {t(language, 'click_to_execute')}
            </div>
          )}
          {hud.interactPrompt && (
            <button
              type="button"
              onClick={onInteract}
              className="pointer-events-auto bg-[#050505]/88 border border-white/55 px-3 py-1 font-mono-tech text-[11px] tracking-[0.14em] text-white hover:bg-white/15 cursor-pointer"
            >
              <span className="ltr-keep">[E]</span> {interactLabel}
            </button>
          )}
          {hud.toast && toastText && (
            <div
              className={`bg-[#050505]/84 px-3 py-1 font-mono-tech text-[11px] tracking-[0.14em] ${
                hud.toast.tone === 'danger'
                  ? 'text-[#e03131]'
                  : hud.toast.tone === 'warning'
                    ? 'text-neutral-100'
                    : 'text-neutral-200'
              }`}
            >
              {toastText}
            </div>
          )}
        </div>

        {/* Top-end: Survival time, Score, Rank, Difficulty, Language Switcher & Pause/Mute */}
        <div className="flex flex-col items-end gap-2">
          <div className="flex items-start gap-1.5 sm:gap-2">
            <div className="flex flex-col items-end bg-[#050505]/82 border border-white/18 px-3 py-2 min-w-[136px]">
              <div className="flex items-baseline gap-2.5">
                <span className="font-mono-tech text-sm sm:text-base font-semibold text-white">
                  {formatTimeLocalized(hud.survivalTime, language)}
                </span>
                <span className="font-mono-tech text-[11px] text-neutral-300">
                  {t(language, 'diff')} {formatNum(hud.difficulty.toFixed(2), language)}
                </span>
              </div>
              <div className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.1em] text-neutral-300">
                <span>{formatScoreLocalized(hud.score, language)}</span>
                {hud.multiplier > 1 && (
                  <span className="text-white ltr-keep">
                    ×{formatNum(hud.multiplier.toFixed(2).replace(/\.00$/, ''), language)}
                  </span>
                )}
                {hud.isNewRecord && (
                  <span className="text-[#e03131]">{t(language, 'rec')}</span>
                )}
              </div>
              <div className="mt-1 w-full flex flex-col items-end gap-0.5">
                <span className="font-mono-tech text-[9px] tracking-[0.12em] text-neutral-400 truncate max-w-[180px]">
                  {getLocalizedRankTitle(hud.rankIndex, language)}
                </span>
                <div className="h-1 w-full bg-white/15 overflow-hidden">
                  <div
                    className="h-full origin-left rtl:origin-right bg-[#d4d4d4]"
                    style={{ transform: `scaleX(${Math.max(0, Math.min(1, hud.rankProgress))})` }}
                  />
                </div>
              </div>
            </div>

            <button
              type="button"
              onClick={onOpenHelp}
              aria-label={t(language, 'aria_help')}
              className="pointer-events-auto flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border border-white/25 bg-[#050505]/84 text-neutral-100 transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              <HelpCircle className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={onToggleMute}
              aria-label={t(language, hud.muted ? 'aria_unmute' : 'aria_mute')}
              className="pointer-events-auto flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border border-white/25 bg-[#050505]/84 text-neutral-100 transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              {hud.muted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
            </button>
            <button
              type="button"
              onClick={onPause}
              aria-label={t(language, 'aria_pause')}
              className="pointer-events-auto flex h-10 w-10 sm:h-11 sm:w-11 items-center justify-center border border-white/25 bg-[#050505]/84 text-neutral-100 transition-colors hover:border-white hover:text-white focus-visible:outline-2 focus-visible:outline-white cursor-pointer"
            >
              <Pause className="h-4 w-4" />
            </button>
          </div>
          {hud.isFrozen && (
            <div className="bg-[#081c2c]/88 border border-[#7ce8ff]/60 px-2.5 py-1 font-mono-tech text-[10px] tracking-[0.12em] text-[#7ce8ff]">
              {t(language, 'frozen_status')}
            </div>
          )}
        </div>
      </div>

      {/* Off-screen directional pointer toward closest Unknown Signal */}
      {hud.unknownSignalDir && !hud.unknownSignalDir.onScreen && (
        <div
          className="pointer-events-none fixed left-1/2 top-1/2 z-10 flex items-center gap-1.5"
          style={{
            transform: `translate(-50%, -50%) translate(${Math.cos(hud.unknownSignalDir.angle) * 38}vw, ${Math.sin(hud.unknownSignalDir.angle) * 34}vh)`,
          }}
        >
          <div
            className="flex items-center gap-1.5 bg-[#050505]/86 border px-2 py-1 font-mono-tech text-[10px] tracking-[0.12em]"
            style={{ borderColor: hud.regionAccent, color: hud.regionAccent }}
          >
            <span
              className="inline-block text-xs leading-none"
              style={{ transform: `rotate(${hud.unknownSignalDir.angle}rad)` }}
              aria-hidden="true"
            >
              ▸
            </span>
            <span>{t(language, 'unknown_dist', { d: hud.unknownSignalDir.dist })}</span>
          </div>
        </div>
      )}

      {/* Cinematic Frequency World Transition Title Card */}
      {hud.regionBanner && (() => {
        const b = hud.regionBanner;
        const progress = b.ttl / b.maxTtl;
        const opacity =
          progress > 0.85 ? (1 - progress) / 0.15 : progress < 0.25 ? progress / 0.25 : 1;
        return (
          <div
            className="pointer-events-none fixed inset-x-0 top-[20%] z-20 flex justify-center px-4 transition-opacity duration-150"
            style={{ opacity: Math.max(0, Math.min(1, opacity)) }}
          >
            <div
              className="max-w-lg w-full bg-[#050505]/76 border-y px-6 py-4 text-center space-y-1.5"
              style={{ borderColor: `${b.accent}88` }}
            >
              <div className="font-mono-tech text-[10px] tracking-[0.26em] text-neutral-300">
                {t(language, b.isNew ? 'new_frequency_archived' : 'entering_frequency')}
              </div>
              <div
                className="font-display text-3xl sm:text-4xl font-bold tracking-[0.18em]"
                style={{ color: b.accent }}
              >
                {translateRegionName(b.worldId, b.name, language)}
              </div>
              <div className="font-mono-tech text-[11px] italic text-neutral-200/90 leading-snug">
                &ldquo;{translateRegionQuote(b.worldId, b.quote, language)}&rdquo;
              </div>
            </div>
          </div>
        );
      })()}

      {/* Smooth Unknown Signal Discovery Banner */}
      {hud.discoveryBanner && (() => {
        const d = hud.discoveryBanner;
        const progress = d.ttl / d.maxTtl;
        const opacity =
          progress > 0.85 ? (1 - progress) / 0.15 : progress < 0.22 ? progress / 0.22 : 1;
        const localized = d.kind
          ? getLocalizedDiscoveryMeta(d.kind, language, {
              loreText: d.loreText,
              regionName:
                d.regionId && d.regionName
                  ? translateRegionName(d.regionId, d.regionName, language)
                  : d.regionName,
            })
          : { kicker: d.kicker, title: d.title, subtitle: d.subtitle };
        return (
          <div
            className="pointer-events-none fixed inset-x-0 bottom-28 sm:bottom-32 z-20 flex justify-center px-4"
            style={{ opacity: Math.max(0, Math.min(1, opacity)) }}
          >
            <div
              className="max-w-md w-full bg-[#050505]/90 border px-5 py-3 text-center space-y-1"
              style={{ borderColor: `${d.accent}cc` }}
            >
              <div className="font-mono-tech text-[10px] tracking-[0.22em] text-neutral-300">
                {localized.kicker}
              </div>
              <div
                className="font-display text-xl sm:text-2xl font-bold tracking-[0.14em]"
                style={{ color: d.accent }}
              >
                {localized.title}
              </div>
              <div className="font-mono-tech text-[10px] tracking-[0.06em] text-neutral-200 leading-relaxed">
                {localized.subtitle}
              </div>
            </div>
          </div>
        );
      })()}

      {/* Mobile transient alert line */}
      <div className="md:hidden flex flex-col items-center gap-1 text-center pointer-events-none">
        {hud.activeEvent && (
          <div
            className={`bg-[#050505]/84 px-2.5 py-0.5 font-mono-tech text-[11px] tracking-[0.14em] ${
              hud.activeEvent.phase === 'warning' ? 'text-[#e03131]' : 'text-white'
            }`}
          >
            {eventLabel} · {formatNum(Math.ceil(hud.activeEvent.timer), language)}s
          </div>
        )}
        {hud.executeApproaching && (
          <div className="bg-[#050505]/84 px-2.5 py-0.5 font-mono-tech text-[10px] tracking-[0.12em] text-white">
            {t(language, 'approaching_short')}
          </div>
        )}
        {hud.toast && toastText && (
          <div
            className={`bg-[#050505]/84 px-2.5 py-0.5 font-mono-tech text-[10px] tracking-[0.12em] ${
              hud.toast.tone === 'danger' ? 'text-[#e03131]' : 'text-neutral-100'
            }`}
          >
            {toastText}
          </div>
        )}
      </div>

      {/* Bottom perimeter strip: Start Data/Upgrades | Center Visibility/Pulse | End Signal Radar */}
      <div className="flex items-end justify-between gap-3">
        {/* Bottom-start: Signal Data & Upgrades */}
        <div className="hidden sm:flex flex-col gap-1.5 bg-[#050505]/82 border border-white/18 px-3 py-2 min-w-[148px]">
          <div className="flex items-center justify-between gap-3 font-mono-tech text-[10px] tracking-[0.12em]">
            <span className="text-neutral-400">{t(language, 'data')}</span>
            <span className="text-sm font-medium text-white">
              {formatNum(hud.signalData, language)}
            </span>
          </div>
          <div className="flex items-center justify-between gap-3 font-mono-tech text-[10px] tracking-[0.1em] text-neutral-400">
            <span>
              {t(language, 'cleared')} {formatNum(hud.enemiesDestroyed, language)}
            </span>
            <span>
              {formatNum(hud.stealthKills, language)} {t(language, 'stl')}
            </span>
          </div>
          <button
            type="button"
            onClick={onOpenUpgrades}
            className="pointer-events-auto mt-0.5 flex items-center justify-center gap-1.5 border border-white/30 px-2.5 py-1.5 font-mono-tech text-[10px] tracking-[0.14em] text-neutral-100 hover:border-white hover:bg-white/10 cursor-pointer"
          >
            <SlidersHorizontal className="h-3 w-3" />
            {t(language, 'upgrades')}
          </button>
        </div>

        {/* Bottom-center: Visibility/Immunity gauge + Pulse cooldown + Buffs */}
        <div className="flex items-end gap-2.5 sm:gap-4 mx-auto sm:mx-0">
          <div className="flex flex-col gap-1.5 w-36 sm:w-48 bg-[#050505]/84 border border-white/18 px-3 py-2">
            <div className="flex items-center justify-between font-mono-tech text-[10px] tracking-[0.12em]">
              <span
                className={
                  hud.isHidden
                    ? 'text-neutral-300'
                    : hud.dangerLevel > 0.72
                      ? 'text-[#e03131]'
                      : 'text-white'
                }
              >
                {visState}
              </span>
              <span className="text-neutral-300">
                {formatNum(visPct, language)}%
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/18 overflow-hidden">
              <div
                className="h-full transition-transform duration-100 origin-left rtl:origin-right"
                style={{
                  transform: `scaleX(${hud.visibility})`,
                  backgroundColor:
                    hud.dangerLevel > 0.72 && !hud.isHidden ? '#e03131' : '#f5f5f5',
                }}
              />
            </div>
          </div>

          <button
            type="button"
            onClick={onPulse}
            disabled={!pulseReady}
            aria-label={t(language, 'aria_pulse')}
            className={`pointer-events-auto flex flex-col gap-1.5 w-32 sm:w-40 bg-[#050505]/84 border border-white/18 px-3 py-2 text-start focus-visible:outline-2 focus-visible:outline-white ${
              pulseReady ? 'cursor-pointer hover:border-white/60' : 'cursor-default opacity-85'
            }`}
          >
            <div className="flex items-center justify-between font-mono-tech text-[10px] tracking-[0.12em]">
              <span className="flex items-center gap-1 text-white">
                <Radio className="h-3 w-3" />
                {t(language, 'pulse')} {formatNum(hud.pulseRadius, language)}
              </span>
              <span className={pulseReady ? 'text-white' : 'text-neutral-400'}>
                {pulseReady
                  ? t(language, 'ready')
                  : `${formatNum(hud.pulseCooldown.toFixed(1), language)}s`}
              </span>
            </div>
            <div className="h-1.5 w-full bg-white/18 overflow-hidden">
              <div
                className="h-full origin-left rtl:origin-right bg-[#f5f5f5]"
                style={{
                  transform: `scaleX(${pulseFill})`,
                  opacity: pulseReady ? 1 : 0.45,
                }}
              />
            </div>
          </button>

          {(hud.shieldCharges > 0 || hud.stabilityTimer > 0.1 || hud.overdriveTimer > 0.1) && (
            <div className="hidden md:flex items-center gap-2.5 bg-[#050505]/84 border border-white/18 px-2.5 py-2 font-mono-tech text-[11px] text-white">
              {hud.overdriveTimer > 0.1 && (
                <span className="flex items-center gap-1 text-[#6ef5a4]">
                  <Zap className="h-3.5 w-3.5" />
                  {t(language, 'overdrive')} {formatNum(Math.ceil(hud.overdriveTimer), language)}s
                </span>
              )}
              {hud.shieldCharges > 0 && (
                <span className="flex items-center gap-1">
                  <Shield className="h-3.5 w-3.5" />
                  {formatNum(hud.shieldCharges, language)}
                </span>
              )}
              {hud.stabilityTimer > 0.1 && (
                <span>
                  {t(language, 'stb')} {formatNum(Math.ceil(hud.stabilityTimer), language)}s
                </span>
              )}
            </div>
          )}
        </div>

        {/* Bottom-end: Analog Signal Radar */}
        <div className="hidden sm:block">
          <SignalRadar
            language={language}
            blips={hud.radarBlips}
            range={hud.radarRange}
            regionLabel={regionNameLoc}
            accentColor={hud.regionAccent}
            expanded={showDetails}
            onToggleExpand={onToggleDetails}
          />
        </div>
      </div>
    </div>
  );
}

