import {
  EnemyType,
  FrequencyRegionRecord,
  RegionGameplayConfig,
  RegionHazardType,
  RegionType,
  UniqueEnemyRole,
} from './types';
import { clamp, hashCoords, mulberry32 } from './rng';

export type RegionBehavior =
  | 'baseline'
  | 'fast_investigate'
  | 'decoy_maker'
  | 'resource_guard'
  | 'erratic_patrol';

export interface WorldPalette {
  bgDark: [number, number, number];
  bgMid: [number, number, number];
  bgBright: [number, number, number];
  playerRgb: [number, number, number];
  enemyRgb: [number, number, number];
  coreRgb: [number, number, number];
  anomalyRgb: [number, number, number];
  uiAccent: string;
  swatch: string;
  secondarySwatch: string;
}

export interface FrequencyWorldSpec {
  id: string;
  baseType: RegionType;
  isProcedural: boolean;
  name: string;
  description: string;
  quote: string;
  difficultyLabel: string;
  difficultyMult: number;
  behavior: RegionBehavior;
  specialEventLabel: string;
  minEnemies: number;
  maxEnemies: number;
  eliteChance: number;
  noiseBias: number;
  palette: WorldPalette;
  missionPrefix: string;
  gameplay: RegionGameplayConfig;
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  const hh = ((h % 360) + 360) % 360;
  const c = (1 - Math.abs(2 * l - 1)) * s;
  const x = c * (1 - Math.abs(((hh / 60) % 2) - 1));
  const m = l - c / 2;
  let r = 0,
    g = 0,
    b = 0;
  if (hh < 60) [r, g, b] = [c, x, 0];
  else if (hh < 120) [r, g, b] = [x, c, 0];
  else if (hh < 180) [r, g, b] = [0, c, x];
  else if (hh < 240) [r, g, b] = [0, x, c];
  else if (hh < 300) [r, g, b] = [x, 0, c];
  else [r, g, b] = [c, 0, x];
  return [
    Math.round((r + m) * 255),
    Math.round((g + m) * 255),
    Math.round((b + m) * 255),
  ];
}

function rgbToHex([r, g, b]: [number, number, number]): string {
  const h = (n: number) => clamp(Math.round(n), 0, 255).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`;
}

export function lerpRgb(
  a: [number, number, number],
  b: [number, number, number],
  t: number
): [number, number, number] {
  return [
    Math.round(a[0] + (b[0] - a[0]) * t),
    Math.round(a[1] + (b[1] - a[1]) * t),
    Math.round(a[2] + (b[2] - a[2]) * t),
  ];
}

export function lerpPalette(a: WorldPalette, b: WorldPalette, t: number): WorldPalette {
  const k = clamp(t, 0, 1);
  return {
    bgDark: lerpRgb(a.bgDark, b.bgDark, k),
    bgMid: lerpRgb(a.bgMid, b.bgMid, k),
    bgBright: lerpRgb(a.bgBright, b.bgBright, k),
    playerRgb: lerpRgb(a.playerRgb, b.playerRgb, k),
    enemyRgb: lerpRgb(a.enemyRgb, b.enemyRgb, k),
    coreRgb: lerpRgb(a.coreRgb, b.coreRgb, k),
    anomalyRgb: lerpRgb(a.anomalyRgb, b.anomalyRgb, k),
    uiAccent: k >= 0.5 ? b.uiAccent : a.uiAccent,
    swatch: k >= 0.5 ? b.swatch : a.swatch,
    secondarySwatch: k >= 0.5 ? b.secondarySwatch : a.secondarySwatch,
  };
}

/**
 * The 5 Signature Frequency Worlds (mapped onto existing RegionType enum
 * so saved data remains fully backwards-compatible).
 */
export const CORE_WORLDS: Record<RegionType, FrequencyWorldSpec> = {
  [RegionType.QUIET_STATIC]: {
    id: 'dead_frequency',
    baseType: RegionType.QUIET_STATIC,
    isProcedural: false,
    name: 'DEAD FREQUENCY',
    description: 'Mysterious abandoned digital broadcast drifting in monochrome silver snow.',
    quote: 'Every abandoned channel still remembers its last listener.',
    difficultyLabel: 'BEGINNER',
    difficultyMult: 1.0,
    behavior: 'baseline',
    specialEventLabel: 'Occasional Weak Signals',
    minEnemies: 5,
    maxEnemies: 8,
    eliteChance: 0.05,
    noiseBias: -0.04,
    missionPrefix: 'Static',
    gameplay: {
      visionRangeMult: 1.0,
      fovMult: 1.0,
      speedMult: 1.0,
      patrolIntervalMult: 1.0,
      investigationDurationMult: 1.0,
      awarenessDelayMult: 1.0,
      specialCooldownMult: 1.0,
      hazardFrequency: 0.0,
      radarReliability: 1.0,
      resourceSpawnMult: 1.15,
      uniqueEnemyRole: 'standard',
      hazardType: 'none',
      regionEnemyWeights: {
        [EnemyType.SEEKER]: 0.52,
        [EnemyType.LISTENER]: 0.34,
        [EnemyType.WATCHER]: 0.14,
      },
    },
    palette: {
      bgDark: [5, 5, 6],
      bgMid: [54, 56, 60],
      bgBright: [222, 224, 228],
      playerRgb: [250, 250, 255],
      enemyRgb: [206, 210, 216],
      coreRgb: [255, 255, 255],
      anomalyRgb: [230, 232, 238],
      uiAccent: '#f0f0f0',
      swatch: '#cfcfcf',
      secondarySwatch: '#3b3d42',
    },
  },
  [RegionType.SIGNAL_RUINS]: {
    id: 'frozen_signal',
    baseType: RegionType.SIGNAL_RUINS,
    isProcedural: false,
    name: 'FROZEN SIGNAL',
    description: 'Deep navy and cyan drift where cold echoes lock onto disturbances rapidly.',
    quote: 'The transmission is fading into an endless field of frozen frequencies.',
    difficultyLabel: 'MODERATE',
    difficultyMult: 1.15,
    behavior: 'fast_investigate',
    specialEventLabel: 'Frozen Signal Storm',
    minEnemies: 8,
    maxEnemies: 13,
    eliteChance: 0.11,
    noiseBias: 0.02,
    missionPrefix: 'Frozen',
    gameplay: {
      visionRangeMult: 1.06,
      fovMult: 0.96,
      speedMult: 0.96,
      patrolIntervalMult: 1.38, // longer patrol pauses
      investigationDurationMult: 1.25,
      awarenessDelayMult: 0.78, // quick reaction once movement is spotted
      specialCooldownMult: 1.0,
      hazardFrequency: 0.78, // frequent freezing zones
      radarReliability: 0.95,
      resourceSpawnMult: 1.05,
      uniqueEnemyRole: 'frost_seeker',
      hazardType: 'freezing_zone',
      regionEnemyWeights: {
        [EnemyType.SEEKER]: 0.56,
        [EnemyType.LISTENER]: 0.2,
        [EnemyType.WATCHER]: 0.14,
        [EnemyType.PHANTOM]: 0.1,
      },
    },
    palette: {
      bgDark: [4, 10, 26],
      bgMid: [24, 78, 118],
      bgBright: [162, 236, 252],
      playerRgb: [195, 248, 255],
      enemyRgb: [104, 206, 236],
      coreRgb: [215, 252, 255],
      anomalyRgb: [110, 238, 255],
      uiAccent: '#7ce8ff',
      swatch: '#42c9e8',
      secondarySwatch: '#0e2d54',
    },
  },
  [RegionType.CORRUPTED_STATIC]: {
    id: 'corrupted_frequency',
    baseType: RegionType.CORRUPTED_STATIC,
    isProcedural: false,
    name: 'CORRUPTED FREQUENCY',
    description: 'Unstable violet and magenta interference that spawns misleading signal echoes.',
    quote: 'Not every beacon on your radar wants to be found.',
    difficultyLabel: 'HAZARDOUS',
    difficultyMult: 1.28,
    behavior: 'decoy_maker',
    specialEventLabel: 'False Signal Wave',
    minEnemies: 9,
    maxEnemies: 14,
    eliteChance: 0.14,
    noiseBias: 0.08,
    missionPrefix: 'Corrupted',
    gameplay: {
      visionRangeMult: 1.0,
      fovMult: 1.06,
      speedMult: 1.02,
      patrolIntervalMult: 0.92,
      investigationDurationMult: 1.15,
      awarenessDelayMult: 0.94,
      specialCooldownMult: 0.95,
      hazardFrequency: 0.72, // illusion resource nodes
      radarReliability: 0.66, // unreliable radar with misleading decoys
      resourceSpawnMult: 1.18,
      uniqueEnemyRole: 'mimic',
      hazardType: 'illusion_nodes',
      regionEnemyWeights: {
        [EnemyType.SEEKER]: 0.28,
        [EnemyType.LISTENER]: 0.24,
        [EnemyType.GLITCH]: 0.28,
        [EnemyType.PHANTOM]: 0.2,
      },
    },
    palette: {
      bgDark: [18, 4, 28],
      bgMid: [88, 26, 112],
      bgBright: [242, 134, 226],
      playerRgb: [248, 198, 255],
      enemyRgb: [222, 92, 196],
      coreRgb: [255, 196, 244],
      anomalyRgb: [255, 92, 214],
      uiAccent: '#f08ce8',
      swatch: '#c84cd4',
      secondarySwatch: '#3b0e54',
    },
  },
  [RegionType.HUNTING_GROUNDS]: {
    id: 'solar_distortion',
    baseType: RegionType.HUNTING_GROUNDS,
    isProcedural: false,
    name: 'SOLAR DISTORTION',
    description: 'Scorching amber and golden static surges guarding dense resource clusters.',
    quote: 'Too much signal burns brighter than the dark.',
    difficultyLabel: 'DANGEROUS',
    difficultyMult: 1.38,
    behavior: 'resource_guard',
    specialEventLabel: 'Solar Interference',
    minEnemies: 12,
    maxEnemies: 18,
    eliteChance: 0.18,
    noiseBias: -0.06,
    missionPrefix: 'Solar',
    gameplay: {
      visionRangeMult: 1.16,
      fovMult: 0.92,
      speedMult: 1.0,
      patrolIntervalMult: 1.15,
      investigationDurationMult: 1.0,
      awarenessDelayMult: 0.88,
      specialCooldownMult: 0.92,
      hazardFrequency: 0.74, // electromagnetic interference zones
      radarReliability: 0.76, // jitter during solar pulses
      resourceSpawnMult: 1.38, // rare high-value resources appear more often
      uniqueEnemyRole: 'solar_watcher',
      hazardType: 'solar_interference',
      regionEnemyWeights: {
        [EnemyType.WATCHER]: 0.36,
        [EnemyType.SEEKER]: 0.32,
        [EnemyType.LISTENER]: 0.18,
        [EnemyType.GLITCH]: 0.14,
      },
    },
    palette: {
      bgDark: [18, 8, 2],
      bgMid: [112, 48, 10],
      bgBright: [255, 196, 78],
      playerRgb: [255, 232, 152],
      enemyRgb: [248, 134, 48],
      coreRgb: [255, 224, 118],
      anomalyRgb: [255, 174, 42],
      uiAccent: '#ffc654',
      swatch: '#f09428',
      secondarySwatch: '#4c2006',
    },
  },
  [RegionType.DEAD_FREQUENCY]: {
    id: 'lost_dimension',
    baseType: RegionType.DEAD_FREQUENCY,
    isProcedural: false,
    name: 'LOST DIMENSION',
    description: 'Emerald digital void crackling with strange dimensional echoes and rare anomalies.',
    quote: 'Between two dead channels lies a place that should not exist.',
    difficultyLabel: 'EXTREME',
    difficultyMult: 1.5,
    behavior: 'erratic_patrol',
    specialEventLabel: 'Dimensional Echo',
    minEnemies: 14,
    maxEnemies: 21,
    eliteChance: 0.24,
    noiseBias: -0.08,
    missionPrefix: 'Dimensional',
    gameplay: {
      visionRangeMult: 1.04,
      fovMult: 1.0,
      speedMult: 1.06,
      patrolIntervalMult: 0.78, // dynamic shifting patrols
      investigationDurationMult: 1.18,
      awarenessDelayMult: 0.9,
      specialCooldownMult: 0.88,
      hazardFrequency: 0.82, // shifting spatial barriers
      radarReliability: 0.82,
      resourceSpawnMult: 1.24,
      uniqueEnemyRole: 'phantom_echo',
      hazardType: 'shifting_paths',
      regionEnemyWeights: {
        [EnemyType.PHANTOM]: 0.44,
        [EnemyType.SEEKER]: 0.24,
        [EnemyType.GLITCH]: 0.2,
        [EnemyType.WATCHER]: 0.12,
      },
    },
    palette: {
      bgDark: [2, 16, 10],
      bgMid: [16, 86, 48],
      bgBright: [118, 248, 168],
      playerRgb: [176, 255, 206],
      enemyRgb: [72, 228, 134],
      coreRgb: [198, 255, 218],
      anomalyRgb: [62, 255, 154],
      uiAccent: '#6ef5a4',
      swatch: '#2ad678',
      secondarySwatch: '#083a22',
    },
  },
};

const PROC_PREFIXES = [
  'ABYSSAL',
  'COBALT',
  'CRIMSON',
  'SPECTRAL',
  'ASTRAL',
  'HOLLOW',
  'OXIDE',
  'PRISM',
  'ECLIPSE',
  'PHANTOM',
  'SAPPHIRE',
  'EMBER',
  'SUBZERO',
  'OBSIDIAN',
  'GHOST',
  'FRACTAL',
  'INDIGO',
  'VELVET',
];

const PROC_SUFFIXES = [
  'ECHO',
  'DRIFT',
  'BAND',
  'STATIC',
  'HORIZON',
  'PULSE',
  'VOID',
  'CHANNEL',
  'RELIC',
  'SIGNAL',
  'FIELD',
  'SPECTRUM',
  'SHARD',
  'MATRIX',
];

const PROC_QUOTES = [
  'A frequency no receiver was ever built to decode.',
  'Old static never vanishes—it only changes color.',
  'Something out here broadcasts our footsteps back to us.',
  'Tune carefully; even silence has layers on this band.',
  'Every new spectrum hides another fragment of the source.',
];

const PROC_EVENTS = [
  'Harmonic Surge',
  'Spectrum Tear',
  'Phase Collapse',
  'Echo Cascade',
  'Carrier Wave Rift',
  'Phantom Interference',
];

const BEHAVIORS: RegionBehavior[] = [
  'fast_investigate',
  'decoy_maker',
  'resource_guard',
  'erratic_patrol',
];

const BASE_TYPES: RegionType[] = [
  RegionType.SIGNAL_RUINS,
  RegionType.CORRUPTED_STATIC,
  RegionType.HUNTING_GROUNDS,
  RegionType.DEAD_FREQUENCY,
];

const worldCache = new Map<string, FrequencyWorldSpec>();
const MAX_WORLD_CACHE = 96;

function generateProceduralWorld(worldSeed: number, rx: number, ry: number): FrequencyWorldSpec {
  const seed = hashCoords(worldSeed, rx, ry, 709);
  const rand = mulberry32(seed);
  const distRing = Math.hypot(rx, ry);

  const prefix = PROC_PREFIXES[Math.floor(rand() * PROC_PREFIXES.length)];
  const suffix = PROC_SUFFIXES[Math.floor(rand() * PROC_SUFFIXES.length)];
  const name = `${prefix} ${suffix}`;
  const id = `proc_${rx}_${ry}_${seed % 997}`;

  // Controlled color harmony: distinct vivid hue, dark static base, bright high-contrast player
  const hue = Math.floor(rand() * 360);
  const compHue = (hue + 28 + Math.floor(rand() * 28)) % 360;
  const enemyHue = (hue + 340) % 360;

  const bgDark = hslToRgb(hue, 0.45, 0.045);
  const bgMid = hslToRgb(hue, 0.52, 0.22);
  const bgBright = hslToRgb(compHue, 0.72, 0.68);
  const playerRgb = hslToRgb(compHue, 0.85, 0.88);
  const enemyRgb = hslToRgb(enemyHue, 0.72, 0.62);
  const coreRgb = hslToRgb((hue + 40) % 360, 0.9, 0.84);
  const anomalyRgb = hslToRgb((hue + 140) % 360, 0.9, 0.66);

  const behavior = BEHAVIORS[Math.floor(rand() * BEHAVIORS.length)];
  const baseType = BASE_TYPES[Math.floor(rand() * BASE_TYPES.length)];
  const eventLabel = PROC_EVENTS[Math.floor(rand() * PROC_EVENTS.length)];
  const diffMult = Number((1.2 + Math.min(1.6, distRing * 0.16) + rand() * 0.25).toFixed(2));
  const minEnemies = Math.min(18, 9 + Math.floor(distRing * 1.1));
  const maxEnemies = Math.min(26, minEnemies + 5 + Math.floor(rand() * 3));

  const behaviorDesc: Record<RegionBehavior, string> = {
    baseline: 'Steady patrols drifting through the frequency.',
    fast_investigate: 'Hunters investigate disturbances aggressively.',
    decoy_maker: 'Signal echoes generate misleading radar blips.',
    resource_guard: 'Dense enemy groups guard rare caches.',
    erratic_patrol: 'Unpredictable weaving patrols roam this band.',
  };

  // Controlled balanced gameplay profile combination (never absurd difficulty spikes)
  const roles: UniqueEnemyRole[] = ['frost_seeker', 'mimic', 'solar_watcher', 'phantom_echo'];
  const hazards: RegionHazardType[] = [
    'freezing_zone',
    'illusion_nodes',
    'solar_interference',
    'shifting_paths',
  ];
  const uniqueEnemyRole = roles[Math.floor(rand() * roles.length)];
  const hazardType = hazards[Math.floor(rand() * hazards.length)];

  // Inverse balance pairs: longer sight -> calmer patrol; faster speed -> narrower cone
  const longSightArchetype = rand() < 0.5;
  const visionRangeMult = Number((longSightArchetype ? 1.12 + rand() * 0.14 : 0.94 + rand() * 0.1).toFixed(2));
  const speedMult = Number((longSightArchetype ? 0.92 + rand() * 0.08 : 1.02 + rand() * 0.1).toFixed(2));
  const fovMult = Number((longSightArchetype ? 0.9 + rand() * 0.08 : 1.0 + rand() * 0.12).toFixed(2));
  const radarReliability =
    hazardType === 'illusion_nodes'
      ? Number((0.64 + rand() * 0.14).toFixed(2))
      : hazardType === 'solar_interference'
        ? Number((0.72 + rand() * 0.14).toFixed(2))
        : Number((0.84 + rand() * 0.14).toFixed(2));

  return {
    id,
    baseType,
    isProcedural: true,
    name,
    description: `${behaviorDesc[behavior]} Active anomaly: ${eventLabel}.`,
    quote: PROC_QUOTES[Math.floor(rand() * PROC_QUOTES.length)],
    difficultyLabel: diffMult > 1.9 ? 'ABYSSAL' : diffMult > 1.55 ? 'EXTREME' : 'UNKNOWN',
    difficultyMult: diffMult,
    behavior,
    specialEventLabel: eventLabel,
    minEnemies,
    maxEnemies,
    eliteChance: Math.min(0.32, 0.14 + distRing * 0.025),
    noiseBias: (rand() - 0.5) * 0.16,
    missionPrefix: prefix.charAt(0) + prefix.slice(1).toLowerCase(),
    gameplay: {
      visionRangeMult,
      fovMult,
      speedMult,
      patrolIntervalMult: longSightArchetype ? 1.24 : 0.86,
      investigationDurationMult: Number((0.95 + rand() * 0.35).toFixed(2)),
      awarenessDelayMult: Number((0.84 + rand() * 0.28).toFixed(2)),
      specialCooldownMult: Number((0.88 + rand() * 0.32).toFixed(2)),
      hazardFrequency: Number((0.55 + rand() * 0.35).toFixed(2)),
      radarReliability,
      resourceSpawnMult: Number((1.0 + rand() * 0.4).toFixed(2)),
      uniqueEnemyRole,
      hazardType,
    },
    palette: {
      bgDark,
      bgMid,
      bgBright,
      playerRgb,
      enemyRgb,
      coreRgb,
      anomalyRgb,
      uiAccent: rgbToHex(playerRgb),
      swatch: rgbToHex(bgBright),
      secondarySwatch: rgbToHex(bgMid),
    },
  };
}

/**
 * Resolves the exact Frequency World for a chunk coordinate.
 * Inner ring features all 5 iconic handcrafted worlds; beyond that,
 * generates unlimited unique procedural Frequency Worlds indefinitely!
 */
export function getFrequencyWorldForChunk(
  worldSeed: number,
  cx: number,
  cy: number
): FrequencyWorldSpec {
  const rx = Math.floor(cx / 3);
  const ry = Math.floor(cy / 3);
  const cacheKey = `${worldSeed}:${rx},${ry}`;
  const cached = worldCache.get(cacheKey);
  if (cached) return cached;

  let spec: FrequencyWorldSpec;
  if (rx === 0 && ry === 0) {
    spec = CORE_WORLDS[RegionType.QUIET_STATIC];
  } else if (Math.abs(rx) <= 1 && Math.abs(ry) <= 1) {
    // Inner 8 sectors guarantee all 4 remaining handcrafted Frequency Worlds appear nearby
    const idx = Math.abs(rx * 3 + ry + worldSeed) % 4;
    const coreOrder: RegionType[] = [
      RegionType.SIGNAL_RUINS,
      RegionType.CORRUPTED_STATIC,
      RegionType.HUNTING_GROUNDS,
      RegionType.DEAD_FREQUENCY,
    ];
    spec = CORE_WORLDS[coreOrder[idx]];
  } else {
    // Beyond ring 1: procedural infinite Frequency Worlds (occasionally weaving a core world)
    const h = Math.abs(hashCoords(worldSeed, rx, ry, 313)) % 10;
    if (h < 2) {
      const order: RegionType[] = [
        RegionType.SIGNAL_RUINS,
        RegionType.CORRUPTED_STATIC,
        RegionType.HUNTING_GROUNDS,
        RegionType.DEAD_FREQUENCY,
      ];
      spec = CORE_WORLDS[order[Math.abs(rx + ry + worldSeed) % order.length]];
    } else {
      spec = generateProceduralWorld(worldSeed, rx, ry);
    }
  }

  if (worldCache.size >= MAX_WORLD_CACHE) {
    const oldest = worldCache.keys().next().value;
    if (oldest) worldCache.delete(oldest);
  }
  worldCache.set(cacheKey, spec);
  return spec;
}

export function createInitialRegionRecord(spec: FrequencyWorldSpec): FrequencyRegionRecord {
  return {
    id: spec.id,
    name: spec.name,
    description: spec.description,
    swatch: spec.palette.swatch,
    secondarySwatch: spec.palette.secondarySwatch,
    difficultyLabel: spec.difficultyLabel,
    specialEventLabel: spec.specialEventLabel,
    isProcedural: spec.isProcedural,
    discoveredAt: new Date().toLocaleDateString(),
    distance: 0,
    cores: 0,
    missions: 0,
    events: 0,
    elites: 0,
    uniqueEnemyRole: spec.gameplay.uniqueEnemyRole,
    hazardType: spec.gameplay.hazardType,
    visionMult: spec.gameplay.visionRangeMult,
    speedMult: spec.gameplay.speedMult,
    radarReliability: spec.gameplay.radarReliability,
  };
}
