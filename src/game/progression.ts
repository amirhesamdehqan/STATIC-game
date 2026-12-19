import { RegionType, UpgradeLevels } from './types';
import { CORE_WORLDS, getFrequencyWorldForChunk, WorldPalette } from './regions';

export interface UpgradeDef {
  key: keyof UpgradeLevels;
  title: string;
  description: string;
  maxLevel: number;
  baseCost: number;
  costStep: number;
  formatEffect: (level: number) => string;
}

export const UPGRADE_DEFS: UpgradeDef[] = [
  {
    key: 'movementControl',
    title: 'MOVEMENT CONTROL',
    description: 'Improves responsiveness and slightly raises base movement speed.',
    maxLevel: 5,
    baseCost: 40,
    costStep: 35,
    formatEffect: (l) => `+${l * 4}% speed`,
  },
  {
    key: 'signalControl',
    title: 'SIGNAL CONTROL',
    description: 'Reduces Noise Pulse cooldown for faster area clears.',
    maxLevel: 5,
    baseCost: 50,
    costStep: 40,
    formatEffect: (l) => `${(15 - l * 1.1).toFixed(1)}s cooldown`,
  },
  {
    key: 'staticCamouflage',
    title: 'STATIC CAMOUFLAGE',
    description: 'Faster fade into the TV snow when you stop moving.',
    maxLevel: 5,
    baseCost: 45,
    costStep: 35,
    formatEffect: (l) => `+${l * 16}% fade speed`,
  },
  {
    key: 'signalRadar',
    title: 'SIGNAL RADAR',
    description: 'Expands analog receiver range for distant objectives.',
    maxLevel: 5,
    baseCost: 35,
    costStep: 30,
    formatEffect: (l) => `${Math.round(780 + l * 210)}u range`,
  },
  {
    key: 'stealthMastery',
    title: 'STEALTH MASTERY',
    description: 'Widens rear execution angle and approach interaction range.',
    maxLevel: 5,
    baseCost: 55,
    costStep: 45,
    formatEffect: (l) => `${195 + l * 22}u lock range`,
  },
  {
    key: 'energyCapacity',
    title: 'ENERGY CAPACITY',
    description: 'Increases the number of Signal Cores you can carry at once.',
    maxLevel: 5,
    baseCost: 50,
    costStep: 45,
    formatEffect: (l) => `${3 + l} max cores`,
  },
  {
    key: 'particleStability',
    title: 'PARTICLE STABILITY',
    description: 'Reduces visibility scrambling inside distortion and glitch fields.',
    maxLevel: 5,
    baseCost: 45,
    costStep: 35,
    formatEffect: (l) => `-${l * 15}% disruption`,
  },
];

export function getUpgradeCost(def: UpgradeDef, currentLevel: number): number {
  return def.baseCost + currentLevel * def.costStep;
}

const RANK_TITLES = [
  'SIGNAL DISCOVERER',
  'STATIC EXPLORER',
  'SIGNAL HUNTER',
  'GHOST WALKER',
  'FREQUENCY MASTER',
  'STATIC SURVIVOR',
];

const EXTRA_RANK_PREFIXES = [
  'NOISE PHANTOM',
  'SIGNAL ARCHITECT',
  'VOID TUNER',
  'BROADCAST SPECTER',
  'STATIC SOVEREIGN',
];

export function getRankTitle(rankIndex: number): string {
  const idx = Math.max(0, Math.floor(rankIndex));
  if (idx < RANK_TITLES.length) {
    return `RANK ${idx + 1} · ${RANK_TITLES[idx]}`;
  }
  const extra = idx - RANK_TITLES.length;
  const label = EXTRA_RANK_PREFIXES[extra % EXTRA_RANK_PREFIXES.length];
  const tier = Math.floor(extra / EXTRA_RANK_PREFIXES.length) + 1;
  return `RANK ${idx + 1} · ${label} ${tier}`;
}

export function getXpForNextRank(rankIndex: number): number {
  return 100 + rankIndex * 65;
}

export type FrequencyPalette = WorldPalette;

function metaFromWorld(type: RegionType) {
  const w = CORE_WORLDS[type];
  return {
    label: w.name,
    description: w.description,
    modifier: `${w.specialEventLabel} · ${w.difficultyLabel}`,
    minEnemies: w.minEnemies,
    maxEnemies: w.maxEnemies,
    noiseBias: w.noiseBias,
    eliteChance: w.eliteChance,
    palette: w.palette,
  };
}

export const REGION_META: Record<
  RegionType,
  {
    label: string;
    description: string;
    modifier: string;
    minEnemies: number;
    maxEnemies: number;
    noiseBias: number;
    eliteChance: number;
    palette: WorldPalette;
  }
> = {
  [RegionType.QUIET_STATIC]: metaFromWorld(RegionType.QUIET_STATIC),
  [RegionType.SIGNAL_RUINS]: metaFromWorld(RegionType.SIGNAL_RUINS),
  [RegionType.CORRUPTED_STATIC]: metaFromWorld(RegionType.CORRUPTED_STATIC),
  [RegionType.HUNTING_GROUNDS]: metaFromWorld(RegionType.HUNTING_GROUNDS),
  [RegionType.DEAD_FREQUENCY]: metaFromWorld(RegionType.DEAD_FREQUENCY),
};

export function getRegionForChunk(worldSeed: number, cx: number, cy: number): RegionType {
  return getFrequencyWorldForChunk(worldSeed, cx, cy).baseType;
}
