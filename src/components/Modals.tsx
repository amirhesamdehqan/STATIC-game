import { X } from 'lucide-react';
import { GameSettings, SaveData, SessionSummary } from '../game/types';
import {
  Language,
  formatNum,
  formatScoreLocalized,
  formatTimeLocalized,
  getEnemyName,
  getLocalizedRankTitle,
  t,
} from '../game/i18n';
import { LanguageSwitcher } from './LanguageSwitcher';

interface ModalFrameProps {
  title: string;
  language: Language;
  onClose?: () => void;
  children: React.ReactNode;
}

function ModalFrame({ title, language, onClose, children }: ModalFrameProps) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/75 p-4">
      <div className="relative w-full max-w-lg border border-white/25 bg-[#0b0b0b] p-6 sm:p-8 max-h-[90vh] crt-scroll">
        <div className="flex items-center justify-between border-b border-white/15 pb-4 mb-6">
          <h2 className="font-display text-2xl font-semibold tracking-[0.16em] text-white">
            {title}
          </h2>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label={t(language, 'aria_close')}
              className="flex h-10 w-10 items-center justify-center border border-white/20 text-neutral-300 transition-colors hover:border-white/60 hover:text-white cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
        {children}
      </div>
    </div>
  );
}

export function HowToPlayModal({
  language,
  onClose,
}: {
  language: Language;
  onClose: () => void;
}) {
  return (
    <ModalFrame title={t(language, 'how_to_play')} language={language} onClose={onClose}>
      <div className="space-y-5 text-sm leading-relaxed text-neutral-300">
        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_cores_title')}
          </h3>
          <p>{t(language, 'htp_cores_body')}</p>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_vision_title')}
          </h3>
          <p>{t(language, 'htp_vision_body')}</p>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_stealth_title')}
          </h3>
          <p>{t(language, 'htp_stealth_body')}</p>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_hidden_title')}
          </h3>
          <p>{t(language, 'htp_hidden_body')}</p>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_pulse_title')}
          </h3>
          <p>{t(language, 'htp_pulse_body')}</p>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-2">
            {t(language, 'htp_enemies_title')}
          </h3>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-neutral-300">
            <div className="border border-white/12 p-3">
              <div className="font-mono-tech text-white mb-1">
                {t(language, 'htp_seeker_listener')}
              </div>
              <div>{t(language, 'htp_seeker_listener_desc')}</div>
            </div>
            <div className="border border-white/12 p-3">
              <div className="font-mono-tech text-white mb-1">{t(language, 'htp_watcher')}</div>
              <div>{t(language, 'htp_watcher_desc')}</div>
            </div>
            <div className="border border-white/12 p-3">
              <div className="font-mono-tech text-white mb-1">
                {t(language, 'htp_phantom_glitch')}
              </div>
              <div>{t(language, 'htp_phantom_glitch_desc')}</div>
            </div>
            <div className="border border-white/12 p-3">
              <div className="font-mono-tech text-white mb-1">{t(language, 'htp_elites')}</div>
              <div>{t(language, 'htp_elites_desc')}</div>
            </div>
          </div>
        </div>

        <div>
          <h3 className="font-mono-tech text-xs tracking-[0.14em] text-white mb-1.5">
            {t(language, 'htp_upgrades_title')}
          </h3>
          <p>{t(language, 'htp_upgrades_body')}</p>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white cursor-pointer"
        >
          {t(language, 'return_btn')}
        </button>
      </div>
    </ModalFrame>
  );
}

interface SettingsModalProps {
  language: Language;
  onLanguageChange: (lang: Language) => void;
  settings: GameSettings;
  onChange: (partial: Partial<GameSettings>) => void;
  onClose: () => void;
}

function SliderRow({
  label,
  language,
  value,
  min = 0,
  max = 1,
  step = 0.05,
  format,
  onChange,
}: {
  label: string;
  language: Language;
  value: number;
  min?: number;
  max?: number;
  step?: number;
  format?: (v: number) => string;
  onChange: (v: number) => void;
}) {
  return (
    <label className="block space-y-2">
      <div className="flex items-center justify-between font-mono-tech text-xs tracking-[0.12em]">
        <span className="text-neutral-200">{label}</span>
        <span className="text-neutral-400">
          {format ? format(value) : `${formatNum(Math.round(value * 100), language)}%`}
        </span>
      </div>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(parseFloat(e.target.value))}
        className="crt-slider"
      />
    </label>
  );
}

export function SettingsModal({
  language,
  onLanguageChange,
  settings,
  onChange,
  onClose,
}: SettingsModalProps) {
  return (
    <ModalFrame title={t(language, 'settings')} language={language} onClose={onClose}>
      <div className="space-y-5">
        {/* Single centralized language selector for the entire game */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between border-b border-white/12 pb-4 gap-3">
          <div className="space-y-1">
            <span className="block font-mono-tech text-xs tracking-[0.12em] text-neutral-100">
              {t(language, 'language_label')}
            </span>
            <p className="text-[11px] leading-relaxed text-neutral-400">
              {t(language, 'language_setting_desc')}
            </p>
          </div>
          <div className="shrink-0">
            <LanguageSwitcher language={language} onChange={onLanguageChange} />
          </div>
        </div>

        <SliderRow
          language={language}
          label={t(language, 'master_volume')}
          value={settings.masterVolume}
          onChange={(v) => onChange({ masterVolume: v })}
        />
        <SliderRow
          language={language}
          label={t(language, 'sound_effects')}
          value={settings.sfxVolume}
          onChange={(v) => onChange({ sfxVolume: v })}
        />
        <SliderRow
          language={language}
          label={t(language, 'static_ambience')}
          value={settings.musicVolume}
          onChange={(v) => onChange({ musicVolume: v })}
        />
        <div className="border-t border-white/12 pt-5 space-y-5">
          <SliderRow
            language={language}
            label={t(language, 'screen_effects')}
            value={settings.screenEffects}
            onChange={(v) => onChange({ screenEffects: v })}
          />
          <SliderRow
            language={language}
            label={t(language, 'visual_noise')}
            value={settings.noiseIntensity}
            onChange={(v) => onChange({ noiseIntensity: v })}
          />
          <SliderRow
            language={language}
            label={t(language, 'control_sensitivity')}
            value={settings.controlSensitivity}
            min={0.6}
            max={1.5}
            step={0.05}
            format={(v) => `${formatNum(v.toFixed(2), language)}×`}
            onChange={(v) => onChange({ controlSensitivity: v })}
          />
        </div>

        <div className="border-t border-white/12 pt-4 flex flex-col gap-3">
          <label className="flex items-center justify-between cursor-pointer font-mono-tech text-xs tracking-[0.12em] text-neutral-200">
            <span>{t(language, 'mute_all_audio')}</span>
            <input
              type="checkbox"
              checked={settings.muted}
              onChange={(e) => onChange({ muted: e.target.checked })}
              className="h-4 w-4 accent-white cursor-pointer"
            />
          </label>
          <label className="flex items-center justify-between cursor-pointer font-mono-tech text-xs tracking-[0.12em] text-neutral-200">
            <span>{t(language, 'reduced_flashing')}</span>
            <input
              type="checkbox"
              checked={settings.reducedFlashing}
              onChange={(e) => onChange({ reducedFlashing: e.target.checked })}
              className="h-4 w-4 accent-white cursor-pointer"
            />
          </label>
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full py-3 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white cursor-pointer"
        >
          {t(language, 'done')}
        </button>
      </div>
    </ModalFrame>
  );
}

export function HighScoresModal({
  language,
  save,
  onClear,
  onClose,
}: {
  language: Language;
  save: SaveData;
  onClear: () => void;
  onClose: () => void;
}) {
  const rows = [
    { label: t(language, 'current_rank'), value: getLocalizedRankTitle(save.rankIndex, language) },
    { label: t(language, 'signal_data'), value: formatNum(save.signalData, language) },
    { label: t(language, 'best_score'), value: formatScoreLocalized(save.bestScore, language) },
    {
      label: t(language, 'longest_survival'),
      value: formatTimeLocalized(save.longestSurvival, language),
    },
    {
      label: t(language, 'highest_difficulty'),
      value: formatNum(save.highestDifficulty.toFixed(2), language),
    },
    {
      label: t(language, 'cores_collected'),
      value: formatNum(save.totalCoresCollected, language),
    },
    {
      label: t(language, 'transmitters_activated'),
      value: formatNum(save.totalTransmittersActivated, language),
    },
    {
      label: t(language, 'missions_completed'),
      value: formatNum(save.totalMissionsCompleted, language),
    },
    {
      label: t(language, 'enemies_eliminated'),
      value: formatNum(save.totalEnemiesEliminated, language),
    },
    {
      label: t(language, 'regions_discovered'),
      value: `${formatNum(save.discoveredRegions.length, language)} / ${formatNum(5, language)}`,
    },
    {
      label: t(language, 'total_distance'),
      value: `${formatScoreLocalized(save.totalDistance, language)} ${t(language, 'meter_unit')}`,
    },
    { label: t(language, 'runs_played'), value: formatNum(save.totalGames, language) },
  ];

  return (
    <ModalFrame title={t(language, 'statistics')} language={language} onClose={onClose}>
      <div className="space-y-6">
        <div className="divide-y divide-white/12 border-y border-white/12">
          {rows.map((r) => (
            <div key={r.label} className="flex items-center justify-between gap-3 py-3.5">
              <span className="font-mono-tech text-xs tracking-[0.14em] text-neutral-400">
                {r.label}
              </span>
              <span className="font-mono-tech text-base font-medium text-white text-end">
                {r.value}
              </span>
            </div>
          ))}
        </div>

        <div className="flex items-center gap-3">
          <button
            type="button"
            onClick={onClose}
            className="flex-1 py-3 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white cursor-pointer"
          >
            {t(language, 'close')}
          </button>
          {save.totalGames > 0 && (
            <button
              type="button"
              onClick={onClear}
              className="px-4 py-3 border border-white/20 text-neutral-300 font-mono-tech text-xs tracking-[0.14em] hover:border-[#e03131] hover:text-[#e03131] cursor-pointer"
            >
              {t(language, 'reset')}
            </button>
          )}
        </div>
      </div>
    </ModalFrame>
  );
}

export function PauseModal({
  language,
  onResume,
  onRestart,
  onOpenTutorial,
  onOpenUpgrades,
  onOpenSettings,
  onMainMenu,
}: {
  language: Language;
  onResume: () => void;
  onRestart: () => void;
  onOpenTutorial: () => void;
  onOpenUpgrades: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}) {
  return (
    <ModalFrame title={t(language, 'paused')} language={language}>
      <div className="flex flex-col gap-3">
        <button
          type="button"
          onClick={onResume}
          className="w-full py-3.5 bg-[#f5f5f5] text-[#050505] font-display text-lg font-bold tracking-[0.18em] hover:bg-white cursor-pointer"
        >
          {t(language, 'resume')}
        </button>
        <button
          type="button"
          onClick={onOpenUpgrades}
          className="w-full py-3 border border-white/25 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] hover:border-white/70 hover:text-white cursor-pointer"
        >
          {t(language, 'upgrades')}
        </button>
        <button
          type="button"
          onClick={onOpenTutorial}
          className="w-full py-3 border border-white/25 text-neutral-100 font-mono-tech text-xs tracking-[0.16em] hover:border-white/70 hover:text-white cursor-pointer"
        >
          {t(language, 'tutorial')}
        </button>
        <button
          type="button"
          onClick={onRestart}
          className="w-full py-3 border border-white/20 text-neutral-200 font-mono-tech text-xs tracking-[0.16em] hover:border-white/60 hover:text-white cursor-pointer"
        >
          {t(language, 'restart_run')}
        </button>
        <button
          type="button"
          onClick={onOpenSettings}
          className="w-full py-3 border border-white/20 text-neutral-200 font-mono-tech text-xs tracking-[0.16em] hover:border-white/60 hover:text-white cursor-pointer"
        >
          {t(language, 'settings')}
        </button>
        <button
          type="button"
          onClick={onMainMenu}
          className="w-full py-3 border border-white/20 text-neutral-300 font-mono-tech text-xs tracking-[0.16em] hover:border-white/55 hover:text-white cursor-pointer"
        >
          {t(language, 'main_menu')}
        </button>
      </div>
    </ModalFrame>
  );
}

export function GameOverModal({
  language,
  rankIndex,
  summary,
  onRetry,
  onOpenSettings,
  onMainMenu,
}: {
  language: Language;
  rankIndex: number;
  summary: SessionSummary;
  onRetry: () => void;
  onOpenSettings: () => void;
  onMainMenu: () => void;
}) {
  const stats = [
    { label: t(language, 'final_score'), value: formatScoreLocalized(summary.score, language) },
    {
      label: t(language, 'survival_time'),
      value: formatTimeLocalized(summary.survivalTime, language),
    },
    { label: t(language, 'rank'), value: getLocalizedRankTitle(rankIndex, language) },
    {
      label: t(language, 'signal_data_earned'),
      value: `+${formatNum(summary.signalDataEarned, language)}`,
    },
    { label: t(language, 'cores_collected'), value: formatNum(summary.coresCollected, language) },
    {
      label: t(language, 'transmitters_activated'),
      value: formatNum(summary.transmittersActivated, language),
    },
    {
      label: t(language, 'missions_completed'),
      value: formatNum(summary.missionsCompleted, language),
    },
    { label: t(language, 'stealth_kills'), value: formatNum(summary.stealthKills, language) },
    { label: t(language, 'enemies_cleared'), value: formatNum(summary.enemiesDestroyed, language) },
    {
      label: t(language, 'max_difficulty'),
      value: formatNum(summary.maxDifficulty.toFixed(2), language),
    },
    {
      label: t(language, 'distance'),
      value: `${formatNum(summary.distance, language)} ${t(language, 'meter_unit')}`,
    },
    {
      label: t(language, 'personal_best'),
      value: formatScoreLocalized(summary.bestScore, language),
    },
  ];

  return (
    <ModalFrame title={t(language, 'signal_lost')} language={language}>
      <div className="space-y-6">
        <div className="flex items-center justify-between text-xs font-mono-tech tracking-[0.14em]">
          <span className="text-[#e03131]">
            {summary.caughtBy
              ? t(language, 'caught_by', { enemy: getEnemyName(summary.caughtBy, language) })
              : t(language, 'connection_terminated')}
          </span>
          {summary.isNewRecord && <span className="text-white">{t(language, 'new_record')}</span>}
        </div>

        <div className="divide-y divide-white/12 border-y border-white/12">
          {stats.map((s) => (
            <div key={s.label} className="flex items-center justify-between gap-3 py-2.5">
              <span className="font-mono-tech text-xs tracking-[0.12em] text-neutral-400">
                {s.label}
              </span>
              <span className="font-mono-tech text-base font-medium text-white text-end">
                {s.value}
              </span>
            </div>
          ))}
        </div>

        <div className="flex flex-col gap-2.5">
          <button
            type="button"
            onClick={onRetry}
            className="w-full py-3.5 bg-[#f5f5f5] text-[#050505] font-display text-lg font-bold tracking-[0.18em] hover:bg-white cursor-pointer"
          >
            {t(language, 'try_again')}
          </button>
          <div className="grid grid-cols-2 gap-2.5">
            <button
              type="button"
              onClick={onOpenSettings}
              className="py-2.5 border border-white/20 text-neutral-200 font-mono-tech text-xs tracking-[0.14em] hover:border-white/60 hover:text-white cursor-pointer"
            >
              {t(language, 'sound')}
            </button>
            <button
              type="button"
              onClick={onMainMenu}
              className="py-2.5 border border-white/20 text-neutral-200 font-mono-tech text-xs tracking-[0.14em] hover:border-white/60 hover:text-white cursor-pointer"
            >
              {t(language, 'main_menu')}
            </button>
          </div>
        </div>
      </div>
    </ModalFrame>
  );
}

