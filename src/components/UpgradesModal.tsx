import { X } from 'lucide-react';
import { SaveData, UpgradeLevels } from '../game/types';
import { UPGRADE_DEFS, getUpgradeCost } from '../game/progression';
import {
  Language,
  formatNum,
  getLocalizedRankTitle,
  getLocalizedUpgrade,
  t,
} from '../game/i18n';

interface UpgradesModalProps {
  language: Language;
  save: SaveData;
  onPurchase: (key: keyof UpgradeLevels) => boolean;
  onClose: () => void;
}

export function UpgradesModal({ language, save, onPurchase, onClose }: UpgradesModalProps) {
  return (
    <div className="pointer-events-auto fixed inset-0 z-30 flex items-center justify-center bg-black/78 p-4">
      <div className="relative w-full max-w-2xl border border-white/25 bg-[#0b0b0b] p-5 sm:p-7 max-h-[90vh] crt-scroll">
        <div className="flex items-start justify-between border-b border-white/15 pb-4 mb-5 gap-4">
          <div>
            <h2 className="font-display text-2xl font-semibold tracking-[0.16em] text-white">
              {t(language, 'signal_upgrades')}
            </h2>
            <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tech text-[11px] tracking-[0.12em] text-neutral-300">
              <span>{getLocalizedRankTitle(save.rankIndex, language)}</span>
              <span aria-hidden="true">·</span>
              <span className="text-white">
                {formatNum(save.signalData, language)} {t(language, 'data')}
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={t(language, 'aria_close')}
            className="flex h-10 w-10 shrink-0 items-center justify-center border border-white/20 text-neutral-300 transition-colors hover:border-white/60 hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-white/12 border-y border-white/12">
          {UPGRADE_DEFS.map((def) => {
            const level = save.upgrades[def.key];
            const maxed = level >= def.maxLevel;
            const cost = getUpgradeCost(def, level);
            const canAfford = !maxed && save.signalData >= cost;
            const loc = getLocalizedUpgrade(def.key, level, language);

            return (
              <div
                key={def.key}
                className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 py-3.5"
              >
                <div className="space-y-1 flex-1 min-w-0">
                  <div className="flex flex-wrap items-center gap-2.5">
                    <span className="font-mono-tech text-xs font-medium tracking-[0.14em] text-white">
                      {loc.title}
                    </span>
                    <span className="font-mono-tech text-[11px] text-neutral-400">
                      {loc.effect}
                    </span>
                  </div>
                  <p className="text-xs text-neutral-400 leading-relaxed">{loc.description}</p>
                  <div
                    className="flex items-center gap-1 pt-0.5"
                    aria-label={t(language, 'level_of', { lvl: level, max: def.maxLevel })}
                  >
                    {Array.from({ length: def.maxLevel }).map((_, i) => (
                      <span
                        key={i}
                        className={`h-1.5 w-6 ${
                          i < level ? 'bg-[#f5f5f5]' : 'bg-white/15'
                        }`}
                      />
                    ))}
                  </div>
                </div>

                <button
                  type="button"
                  disabled={!canAfford}
                  onClick={() => onPurchase(def.key)}
                  className={`shrink-0 px-4 py-2.5 min-w-[116px] font-mono-tech text-[11px] font-medium tracking-[0.14em] border transition-colors ${
                    maxed
                      ? 'border-white/15 text-neutral-500 cursor-default'
                      : canAfford
                        ? 'border-white bg-[#f5f5f5] text-[#050505] hover:bg-white cursor-pointer'
                        : 'border-white/18 text-neutral-500 cursor-default'
                  }`}
                >
                  {maxed ? t(language, 'maxed') : t(language, 'buy', { cost })}
                </button>
              </div>
            );
          })}
        </div>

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

