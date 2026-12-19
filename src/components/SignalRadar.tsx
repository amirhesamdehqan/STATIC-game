import { RadarBlip } from '../game/types';
import { Language, formatNum, t } from '../game/i18n';

interface SignalRadarProps {
  language: Language;
  blips: RadarBlip[];
  range: number;
  regionLabel: string;
  accentColor?: string;
  expanded?: boolean;
  onToggleExpand?: () => void;
}

const KIND_COLOR: Record<RadarBlip['kind'], string> = {
  core: '#ffffff',
  transmitter: '#e5e5e5',
  beacon: '#d4d4d4',
  anomaly: '#a3a3a3',
  elite: '#e03131',
  enemy: '#e03131',
  unknown: '#7ce8ff',
};

export function SignalRadar({
  language,
  blips,
  range,
  regionLabel,
  accentColor = '#f0f0f0',
  expanded = false,
  onToggleExpand,
}: SignalRadarProps) {
  const size = expanded ? 188 : 124;
  const half = size / 2;
  const r = half - 10;

  return (
    <div
      className={`pointer-events-auto flex flex-col items-end gap-1 bg-[#050505]/84 border border-white/22 ${
        expanded ? 'p-3' : 'p-2'
      }`}
      style={{ borderColor: `${accentColor}44` }}
    >
      <div className="flex w-full items-center justify-between gap-3 font-mono-tech text-[9px] tracking-[0.14em] text-neutral-300">
        <span className="truncate max-w-[100px] sm:max-w-none flex items-center gap-1.5">
          <span
            className="inline-block h-1.5 w-1.5 shrink-0"
            style={{ backgroundColor: accentColor }}
            aria-hidden="true"
          />
          {regionLabel}
        </span>
        {onToggleExpand && (
          <button
            type="button"
            onClick={onToggleExpand}
            aria-label={t(language, expanded ? 'aria_collapse_radar' : 'aria_expand_radar')}
            className="text-neutral-400 hover:text-white cursor-pointer"
          >
            {expanded ? '−' : '+'}
          </button>
        )}
      </div>

      <button
        type="button"
        onClick={onToggleExpand}
        aria-label={t(language, 'aria_radar')}
        className="relative block cursor-pointer focus-visible:outline-2 focus-visible:outline-white"
        style={{ width: size, height: size }}
      >
        <svg viewBox={`0 0 ${size} ${size}`} width={size} height={size} className="block">
          {/* Radar phosphor ink background */}
          <circle cx={half} cy={half} r={r + 4} fill="#080808" stroke="rgba(255,255,255,0.28)" strokeWidth="1" />

          {/* Concentric range rings */}
          <circle cx={half} cy={half} r={r * 0.34} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth="0.75" />
          <circle cx={half} cy={half} r={r * 0.67} fill="none" stroke="rgba(255,255,255,0.14)" strokeWidth="0.75" />
          <circle cx={half} cy={half} r={r} fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="0.75" />

          {/* Crosshair ticks */}
          <line x1={half - r} y1={half} x2={half + r} y2={half} stroke="rgba(255,255,255,0.1)" strokeWidth="0.75" />
          <line x1={half} y1={half - r} x2={half} y2={half + r} stroke="rgba(255,255,255,0.1)" strokeWidth="0.75" />

          {/* Signal blips */}
          {blips.map((b, idx) => {
            const x = half + b.dx * (r - 2);
            const y = half + b.dy * (r - 2);
            const color = KIND_COLOR[b.kind];
            const opacity = b.clamped ? 0.55 + b.strength * 0.35 : 0.45 + b.strength * 0.55;
            const dotR =
              b.kind === 'core'
                ? expanded
                  ? 4.2
                  : 3.4
                : b.kind === 'transmitter'
                  ? expanded
                    ? 4.5
                    : 3.6
                  : b.kind === 'elite'
                    ? expanded
                      ? 3.8
                      : 3.1
                    : b.kind === 'enemy'
                      ? 2.2
                      : 3.0;

            if (b.kind === 'transmitter') {
              return (
                <g key={idx} opacity={opacity}>
                  <rect
                    x={x - dotR}
                    y={y - dotR}
                    width={dotR * 2}
                    height={dotR * 2}
                    fill="none"
                    stroke={color}
                    strokeWidth="1.2"
                  />
                  {b.clamped && (
                    <circle cx={x} cy={y} r="1.2" fill={color} />
                  )}
                </g>
              );
            }

            if (b.kind === 'elite') {
              return (
                <polygon
                  key={idx}
                  points={`${x},${y - dotR - 1} ${x + dotR + 1},${y} ${x},${y + dotR + 1} ${x - dotR - 1},${y}`}
                  fill={color}
                  opacity={opacity}
                />
              );
            }

            if (b.kind === 'unknown') {
              const uColor = accentColor;
              if (b.isDecoy) {
                return (
                  <g key={idx} opacity={opacity * 0.72}>
                    <circle
                      cx={x}
                      cy={y}
                      r={dotR + 2}
                      fill="none"
                      stroke={uColor}
                      strokeWidth="0.9"
                      strokeDasharray="2 2"
                    >
                      <animate
                        attributeName="opacity"
                        values="0.85;0.1;0.65;0.05;0.85"
                        dur="0.9s"
                        repeatCount="indefinite"
                      />
                    </circle>
                  </g>
                );
              }
              return (
                <g key={idx} opacity={opacity}>
                  <circle cx={x} cy={y} r={dotR + 3} fill="none" stroke={uColor} strokeWidth="0.9">
                    <animate
                      attributeName="r"
                      values={`${dotR + 1};${dotR + 6};${dotR + 1}`}
                      dur="1.7s"
                      repeatCount="indefinite"
                    />
                    <animate
                      attributeName="opacity"
                      values="0.9;0.15;0.9"
                      dur="1.7s"
                      repeatCount="indefinite"
                    />
                  </circle>
                  <polygon
                    points={`${x},${y - dotR - 1} ${x + dotR + 1},${y} ${x},${y + dotR + 1} ${x - dotR - 1},${y}`}
                    fill={uColor}
                  />
                </g>
              );
            }

            if (b.kind === 'core') {
              return (
                <g key={idx} opacity={opacity}>
                  <circle cx={x} cy={y} r={dotR + 2} fill="none" stroke="#ffffff" strokeWidth="0.8" opacity="0.55" />
                  <circle cx={x} cy={y} r={dotR} fill={color} />
                </g>
              );
            }

            return (
              <circle
                key={idx}
                cx={x}
                cy={y}
                r={dotR}
                fill={b.kind === 'beacon' ? 'none' : color}
                stroke={b.kind === 'beacon' ? color : undefined}
                strokeWidth={b.kind === 'beacon' ? 1.2 : undefined}
                opacity={opacity}
              />
            );
          })}

          {/* Rotating analog sweep arm */}
          <g style={{ transformOrigin: `${half}px ${half}px` }}>
            <line
              x1={half}
              y1={half}
              x2={half}
              y2={half - r}
              stroke={accentColor}
              strokeOpacity="0.55"
              strokeWidth="1"
            >
              <animateTransform
                attributeName="transform"
                type="rotate"
                from={`0 ${half} ${half}`}
                to={`360 ${half} ${half}`}
                dur="3.6s"
                repeatCount="indefinite"
              />
            </line>
          </g>

          {/* Center player marker */}
          <circle cx={half} cy={half} r="2.6" fill="#ffffff" />
        </svg>
      </button>

      <div className="flex w-full items-center justify-between gap-2 font-mono-tech text-[9px] tracking-[0.12em] text-neutral-400">
        <span>
          {t(language, 'rng')} {formatNum(Math.round(range), language)}
          {t(language, 'unit_suffix')}
        </span>
        <span>{t(language, expanded ? 'tab_close' : 'tab_detail')}</span>
      </div>
    </div>
  );
}
