import { useState } from 'react';
import { Radio, X } from 'lucide-react';
import { FrequencyRegionRecord, RegionType, SaveData } from '../game/types';
import { CORE_WORLDS } from '../game/regions';
import {
  Language,
  formatNum,
  getHazardTypeLabel,
  getUniqueEnemyRoleLabel,
  t,
  translateDifficultyLabel,
  translateLoreFragment,
  translateRegionDescription,
  translateRegionName,
  translateSpecialEvent,
} from '../game/i18n';

interface RegionArchiveModalProps {
  language: Language;
  save: SaveData;
  onClose: () => void;
}

const CORE_ORDER: RegionType[] = [
  RegionType.QUIET_STATIC,
  RegionType.SIGNAL_RUINS,
  RegionType.CORRUPTED_STATIC,
  RegionType.HUNTING_GROUNDS,
  RegionType.DEAD_FREQUENCY,
];

function RegionTraitGrid({
  language,
  uniqueEnemyRole,
  hazardType,
  visionMult,
  speedMult,
  radarReliability,
  accent,
}: {
  language: Language;
  uniqueEnemyRole?: string;
  hazardType?: string;
  visionMult?: number;
  speedMult?: number;
  radarReliability?: number;
  accent: string;
}) {
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 gap-x-3 gap-y-1.5 border-t border-white/10 pt-2 mt-1.5 font-mono-tech text-[10px] tracking-[0.06em]">
      <div>
        <span className="text-neutral-500">{t(language, 'trait_enemy')}: </span>
        <span style={{ color: accent }}>{getUniqueEnemyRoleLabel(uniqueEnemyRole, language)}</span>
      </div>
      <div>
        <span className="text-neutral-500">{t(language, 'trait_hazard')}: </span>
        <span className="text-neutral-200">{getHazardTypeLabel(hazardType, language)}</span>
      </div>
      <div>
        <span className="text-neutral-500">{t(language, 'trait_vision')}: </span>
        <span className="text-neutral-200 ltr-keep">
          {formatNum((visionMult ?? 1).toFixed(2), language)}×
        </span>
      </div>
      <div>
        <span className="text-neutral-500">{t(language, 'trait_speed')}: </span>
        <span className="text-neutral-200 ltr-keep">
          {formatNum((speedMult ?? 1).toFixed(2), language)}×
        </span>
      </div>
      <div>
        <span className="text-neutral-500">{t(language, 'trait_radar')}: </span>
        <span className="text-neutral-200 ltr-keep">
          {formatNum(Math.round((radarReliability ?? 1) * 100), language)}%
        </span>
      </div>
    </div>
  );
}

export function RegionArchiveModal({ language, save, onClose }: RegionArchiveModalProps) {
  const [tab, setTab] = useState<'worlds' | 'lore'>('worlds');
  const records = save.regionRecords ?? {};
  const coreIds = new Set(CORE_ORDER.map((r) => CORE_WORLDS[r].id));

  const discoveredCore = CORE_ORDER.filter((region) => {
    const spec = CORE_WORLDS[region];
    return Boolean(records[spec.id]) || save.discoveredRegions.includes(region);
  });
  const undiscoveredCore = CORE_ORDER.filter((region) => !discoveredCore.includes(region));
  const proceduralRecords: FrequencyRegionRecord[] = Object.values(records).filter(
    (rec) => !coreIds.has(rec.id)
  );
  const totalDiscovered = discoveredCore.length + proceduralRecords.length;

  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
      <div className="relative w-full max-w-2xl border border-white/25 bg-[#0b0b0b] p-5 sm:p-7 max-h-[90vh] crt-scroll">
        <div className="flex items-start justify-between border-b border-white/15 pb-4 mb-4 gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-[0.16em] text-white">
              {t(language, 'region_archive')}
            </h2>
            <p className="mt-1 font-mono-tech text-[11px] tracking-[0.12em] text-neutral-400">
              {t(language, 'archive_summary', {
                worlds: totalDiscovered,
                signals: save.totalUnknownSignals,
                logs: save.loreFragments.length,
              })}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(language, 'aria_close')}
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/20 text-neutral-300 hover:border-white/60 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Clean tab switcher */}
        <div className="flex flex-wrap gap-2 mb-4">
          <button
            type="button"
            onClick={() => setTab('worlds')}
            className={`px-3.5 py-1.5 border font-mono-tech text-[10px] tracking-[0.14em] cursor-pointer ${
              tab === 'worlds'
                ? 'border-white bg-white text-[#050505] font-semibold'
                : 'border-white/20 text-neutral-300 hover:border-white/50'
            }`}
          >
            {t(language, 'frequency_worlds_tab', { n: totalDiscovered })}
          </button>
          <button
            type="button"
            onClick={() => setTab('lore')}
            className={`px-3.5 py-1.5 border font-mono-tech text-[10px] tracking-[0.14em] cursor-pointer flex items-center gap-1.5 ${
              tab === 'lore'
                ? 'border-white bg-white text-[#050505] font-semibold'
                : 'border-white/20 text-neutral-300 hover:border-white/50'
            }`}
          >
            <Radio className="h-3 w-3" />
            {t(language, 'transmissions_tab', { n: save.loreFragments.length })}
          </button>
        </div>

        {tab === 'worlds' ? (
          <div className="space-y-5">
            {/* Discovered Core & Procedural Regions */}
            <div className="space-y-3">
              <div className="font-mono-tech text-[10px] tracking-[0.18em] text-neutral-300 border-b border-white/12 pb-1.5">
                {t(language, 'discovered_section', { n: totalDiscovered })}
              </div>

              {discoveredCore.map((region) => {
                const spec = CORE_WORLDS[region];
                const rec = records[spec.id];
                return (
                  <div
                    key={spec.id}
                    className="border border-white/24 bg-white/[0.03] p-4 flex items-start gap-4"
                  >
                    <div
                      className="h-11 w-11 shrink-0 border border-white/30"
                      style={{
                        background: `linear-gradient(135deg, ${spec.palette.secondarySwatch} 0%, ${spec.palette.swatch} 100%)`,
                      }}
                      aria-hidden="true"
                    />
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className="font-mono-tech text-xs font-medium tracking-[0.14em]"
                          style={{ color: spec.palette.uiAccent }}
                        >
                          {translateRegionName(spec.id, spec.name, language)}
                        </span>
                        <span className="font-mono-tech text-[10px] tracking-[0.12em] text-neutral-400">
                          {translateDifficultyLabel(spec.difficultyLabel, language)}
                        </span>
                      </div>
                      <p className="text-xs text-neutral-300 leading-relaxed">
                        {translateRegionDescription(
                          spec.id,
                          spec.description,
                          spec.specialEventLabel,
                          language
                        )}
                      </p>
                      <RegionTraitGrid
                        language={language}
                        uniqueEnemyRole={rec?.uniqueEnemyRole ?? spec.gameplay.uniqueEnemyRole}
                        hazardType={rec?.hazardType ?? spec.gameplay.hazardType}
                        visionMult={rec?.visionMult ?? spec.gameplay.visionRangeMult}
                        speedMult={rec?.speedMult ?? spec.gameplay.speedMult}
                        radarReliability={
                          rec?.radarReliability ?? spec.gameplay.radarReliability
                        }
                        accent={spec.palette.uiAccent}
                      />
                      <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tech text-[10px] tracking-[0.08em] text-neutral-400 pt-1">
                        <span>
                          {translateSpecialEvent(spec.id, spec.specialEventLabel, language)}
                        </span>
                        {rec && (
                          <>
                            <span>
                              · {formatNum(rec.distance, language)} {t(language, 'meter_unit')}
                            </span>
                            <span>· {t(language, 'stat_cores', { n: rec.cores })}</span>
                            <span>· {t(language, 'stat_missions', { n: rec.missions })}</span>
                            <span>· {t(language, 'stat_events', { n: rec.events })}</span>
                            <span>· {t(language, 'stat_elites', { n: rec.elites })}</span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>
                );
              })}

              {proceduralRecords.length > 0 && (
                <div className="pt-1 space-y-2.5">
                  <div className="font-mono-tech text-[10px] tracking-[0.18em] text-neutral-400 border-t border-white/10 pt-2.5">
                    {t(language, 'procedural_section', { n: proceduralRecords.length })}
                  </div>
                  {proceduralRecords.map((rec) => (
                    <div
                      key={rec.id}
                      className="border border-white/22 bg-white/[0.03] p-4 flex items-start gap-4"
                    >
                      <div
                        className="h-11 w-11 shrink-0 border border-white/30"
                        style={{
                          background: `linear-gradient(135deg, ${rec.secondarySwatch} 0%, ${rec.swatch} 100%)`,
                        }}
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0 space-y-1">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span
                            className="font-mono-tech text-xs font-medium tracking-[0.14em]"
                            style={{ color: rec.swatch }}
                          >
                            {translateRegionName(rec.id, rec.name, language)}
                          </span>
                          <span className="font-mono-tech text-[10px] tracking-[0.12em] text-neutral-400">
                            {translateDifficultyLabel(rec.difficultyLabel, language)} ·{' '}
                            <span className="ltr-keep">
                              {formatNum(rec.discoveredAt, language)}
                            </span>
                          </span>
                        </div>
                        <p className="text-xs text-neutral-300 leading-relaxed">
                          {translateRegionDescription(
                            rec.id,
                            rec.description,
                            rec.specialEventLabel,
                            language
                          )}
                        </p>
                        <RegionTraitGrid
                          language={language}
                          uniqueEnemyRole={rec.uniqueEnemyRole}
                          hazardType={rec.hazardType}
                          visionMult={rec.visionMult}
                          speedMult={rec.speedMult}
                          radarReliability={rec.radarReliability}
                          accent={rec.swatch}
                        />
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono-tech text-[10px] tracking-[0.08em] text-neutral-400 pt-1">
                          <span>
                            {formatNum(rec.distance, language)} {t(language, 'meter_unit')}
                          </span>
                          <span>· {t(language, 'stat_cores', { n: rec.cores })}</span>
                          <span>· {t(language, 'stat_missions', { n: rec.missions })}</span>
                          <span>· {t(language, 'stat_events', { n: rec.events })}</span>
                          <span>· {t(language, 'stat_elites', { n: rec.elites })}</span>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>

            {/* Undiscovered Regions (locked — no spoiler details) */}
            {undiscoveredCore.length > 0 && (
              <div className="space-y-2.5">
                <div className="font-mono-tech text-[10px] tracking-[0.18em] text-neutral-500 border-b border-white/10 pb-1.5">
                  {t(language, 'undiscovered_section', { n: undiscoveredCore.length })}
                </div>
                {undiscoveredCore.map((region) => {
                  const spec = CORE_WORLDS[region];
                  return (
                    <div
                      key={spec.id}
                      className="border border-white/10 bg-white/[0.01] p-3.5 flex items-center gap-4 opacity-60"
                    >
                      <div
                        className="h-10 w-10 shrink-0 border border-white/15 bg-[#141414]"
                        aria-hidden="true"
                      />
                      <div className="flex-1 min-w-0 space-y-0.5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="font-mono-tech text-xs tracking-[0.14em] text-neutral-400">
                            {t(language, 'undiscovered_frequency')}
                          </span>
                          <span className="font-mono-tech text-[10px] tracking-[0.12em] text-neutral-500">
                            {t(language, 'signal_locked_badge')}
                          </span>
                        </div>
                        <p className="text-xs text-neutral-500 leading-relaxed">
                          {t(language, 'undiscovered_desc')}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-2.5">
            {save.loreFragments.length === 0 ? (
              <div className="border border-white/12 p-6 text-center font-mono-tech text-xs text-neutral-400 leading-relaxed">
                {t(language, 'no_lore_yet')}
              </div>
            ) : (
              save.loreFragments.map((frag, idx) => (
                <div
                  key={idx}
                  className="border border-white/18 bg-white/[0.03] px-4 py-3 font-mono-tech text-xs text-neutral-200 leading-relaxed"
                >
                  {translateLoreFragment(frag, language)}
                </div>
              ))
            )}
          </div>
        )}

        <button
          type="button"
          onClick={onClose}
          className="mt-5 w-full py-3 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white cursor-pointer"
        >
          {t(language, 'return_btn')}
        </button>
      </div>
    </div>
  );
}
