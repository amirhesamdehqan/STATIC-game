import {
  FrequencyRegionRecord,
  GameSettings,
  RegionType,
  SaveData,
  SavedSession,
  UpgradeLevels,
} from './types';
import { clamp } from './rng';
import { CORE_WORLDS, createInitialRegionRecord } from './regions';

const STORAGE_KEY = 'static_the_invisible_save_v1';

export const DEFAULT_SETTINGS: GameSettings = {
  masterVolume: 0.72,
  sfxVolume: 0.85,
  musicVolume: 0.55,
  screenEffects: 0.8,
  noiseIntensity: 0.75,
  controlSensitivity: 1.0,
  reducedFlashing: false,
  muted: false,
};

export const DEFAULT_UPGRADES: UpgradeLevels = {
  movementControl: 0,
  signalControl: 0,
  staticCamouflage: 0,
  signalRadar: 0,
  stealthMastery: 0,
  energyCapacity: 0,
  particleStability: 0,
};

export const DEFAULT_SAVE: SaveData = {
  bestScore: 0,
  longestSurvival: 0,
  highestDifficulty: 1,
  totalGames: 0,
  totalDistance: 0,
  totalCoresCollected: 0,
  totalTransmittersActivated: 0,
  totalEnemiesEliminated: 0,
  totalMissionsCompleted: 0,
  signalData: 0,
  rankIndex: 0,
  rankProgress: 0,
  upgrades: { ...DEFAULT_UPGRADES },
  discoveredRegions: [RegionType.QUIET_STATIC],
  regionRecords: {
    dead_frequency: createInitialRegionRecord(CORE_WORLDS[RegionType.QUIET_STATIC]),
  },
  totalUnknownSignals: 0,
  loreFragments: [],
  tutorialCompleted: false,
  tutorialPromptSeen: false,
  savedSession: null,
  settings: { ...DEFAULT_SETTINGS },
};

function safeNumber(v: unknown, fallback: number, min = 0, max = Number.MAX_SAFE_INTEGER): number {
  if (typeof v !== 'number' || !Number.isFinite(v)) return fallback;
  return clamp(v, min, max);
}

function safeLevel(v: unknown): number {
  return Math.floor(safeNumber(v, 0, 0, 5));
}

function safeRegions(v: unknown): RegionType[] {
  const allowed = new Set<string>(Object.values(RegionType));
  if (!Array.isArray(v)) return [RegionType.QUIET_STATIC];
  const out: RegionType[] = [];
  for (const item of v) {
    if (typeof item === 'string' && allowed.has(item) && !out.includes(item as RegionType)) {
      out.push(item as RegionType);
    }
  }
  if (!out.includes(RegionType.QUIET_STATIC)) out.unshift(RegionType.QUIET_STATIC);
  return out;
}

function safeSavedSession(v: unknown): SavedSession | null {
  if (!v || typeof v !== 'object') return null;
  const s = v as Partial<SavedSession>;
  const allowed = new Set<string>(Object.values(RegionType));
  if (typeof s.worldSeed !== 'number' || !Number.isFinite(s.worldSeed)) return null;
  return {
    worldSeed: Math.floor(safeNumber(s.worldSeed, 1337, 1, 999_999)),
    survivalTime: safeNumber(s.survivalTime, 0),
    maxDifficulty: safeNumber(s.maxDifficulty, 1, 1, 1_000_000),
    score: safeNumber(s.score, 0),
    multiplier: safeNumber(s.multiplier, 1, 1, 4),
    distancePx: safeNumber(s.distancePx, 0),
    chunksDiscovered: Math.floor(safeNumber(s.chunksDiscovered, 0)),
    enemiesEncountered: Math.floor(safeNumber(s.enemiesEncountered, 0)),
    enemiesDestroyed: Math.floor(safeNumber(s.enemiesDestroyed, 0)),
    stealthKills: Math.floor(safeNumber(s.stealthKills, 0)),
    coresCarried: Math.floor(safeNumber(s.coresCarried, 0, 0, 20)),
    sessionCoresCollected: Math.floor(safeNumber(s.sessionCoresCollected, 0)),
    sessionTransmittersActivated: Math.floor(safeNumber(s.sessionTransmittersActivated, 0)),
    sessionMissionsCompleted: Math.floor(safeNumber(s.sessionMissionsCompleted, 0)),
    sessionSignalDataEarned: Math.floor(safeNumber(s.sessionSignalDataEarned, 0)),
    missionNumber: Math.floor(safeNumber(s.missionNumber, 0)),
    playerX: safeNumber(s.playerX, 0, -1_000_000, 1_000_000),
    playerY: safeNumber(s.playerY, 0, -1_000_000, 1_000_000),
    playerShieldCharges: Math.floor(safeNumber(s.playerShieldCharges, 0, 0, 2)),
    region:
      typeof s.region === 'string' && allowed.has(s.region)
        ? (s.region as RegionType)
        : RegionType.QUIET_STATIC,
  };
}

function safeRegionRecords(v: unknown): Record<string, FrequencyRegionRecord> {
  const out: Record<string, FrequencyRegionRecord> = {
    dead_frequency: createInitialRegionRecord(CORE_WORLDS[RegionType.QUIET_STATIC]),
  };
  if (!v || typeof v !== 'object') return out;
  const entries = Object.entries(v as Record<string, Partial<FrequencyRegionRecord>>);
  for (const [key, rec] of entries.slice(0, 64)) {
    if (!rec || typeof rec !== 'object' || typeof rec.name !== 'string') continue;
    out[key] = {
      id: typeof rec.id === 'string' ? rec.id : key,
      name: rec.name,
      description: typeof rec.description === 'string' ? rec.description : '',
      swatch: typeof rec.swatch === 'string' ? rec.swatch : '#cfcfcf',
      secondarySwatch: typeof rec.secondarySwatch === 'string' ? rec.secondarySwatch : '#333333',
      difficultyLabel: typeof rec.difficultyLabel === 'string' ? rec.difficultyLabel : 'UNKNOWN',
      specialEventLabel: typeof rec.specialEventLabel === 'string' ? rec.specialEventLabel : 'Static Drift',
      isProcedural: Boolean(rec.isProcedural),
      discoveredAt: typeof rec.discoveredAt === 'string' ? rec.discoveredAt : '',
      distance: safeNumber(rec.distance, 0),
      cores: Math.floor(safeNumber(rec.cores, 0)),
      missions: Math.floor(safeNumber(rec.missions, 0)),
      events: Math.floor(safeNumber(rec.events, 0)),
      elites: Math.floor(safeNumber(rec.elites, 0)),
      uniqueEnemyRole: rec.uniqueEnemyRole,
      hazardType: rec.hazardType,
      visionMult: typeof rec.visionMult === 'number' ? safeNumber(rec.visionMult, 1, 0.5, 2) : undefined,
      speedMult: typeof rec.speedMult === 'number' ? safeNumber(rec.speedMult, 1, 0.5, 2) : undefined,
      radarReliability:
        typeof rec.radarReliability === 'number' ? safeNumber(rec.radarReliability, 1, 0.3, 1) : undefined,
    };
  }
  return out;
}

export function loadSaveData(): SaveData {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return {
        ...DEFAULT_SAVE,
        discoveredRegions: [RegionType.QUIET_STATIC],
        regionRecords: {
          dead_frequency: createInitialRegionRecord(CORE_WORLDS[RegionType.QUIET_STATIC]),
        },
        loreFragments: [],
        upgrades: { ...DEFAULT_UPGRADES },
        settings: { ...DEFAULT_SETTINGS },
      };
    }
    const parsed = JSON.parse(raw) as Partial<SaveData>;
    const s = (parsed.settings ?? {}) as Partial<GameSettings>;
    const u = (parsed.upgrades ?? {}) as Partial<UpgradeLevels>;
    return {
      bestScore: safeNumber(parsed.bestScore, 0),
      longestSurvival: safeNumber(parsed.longestSurvival, 0),
      highestDifficulty: safeNumber(parsed.highestDifficulty, 1, 1, 1_000_000),
      totalGames: Math.floor(safeNumber(parsed.totalGames, 0)),
      totalDistance: safeNumber(parsed.totalDistance, 0),
      totalCoresCollected: Math.floor(safeNumber(parsed.totalCoresCollected, 0)),
      totalTransmittersActivated: Math.floor(safeNumber(parsed.totalTransmittersActivated, 0)),
      totalEnemiesEliminated: Math.floor(safeNumber(parsed.totalEnemiesEliminated, 0)),
      totalMissionsCompleted: Math.floor(safeNumber(parsed.totalMissionsCompleted, 0)),
      signalData: Math.floor(safeNumber(parsed.signalData, 0)),
      rankIndex: Math.floor(safeNumber(parsed.rankIndex, 0, 0, 10_000)),
      rankProgress: safeNumber(parsed.rankProgress, 0, 0, 100_000),
      upgrades: {
        movementControl: safeLevel(u.movementControl),
        signalControl: safeLevel(u.signalControl),
        staticCamouflage: safeLevel(u.staticCamouflage),
        signalRadar: safeLevel(u.signalRadar),
        stealthMastery: safeLevel(u.stealthMastery),
        energyCapacity: safeLevel(u.energyCapacity),
        particleStability: safeLevel(u.particleStability),
      },
      discoveredRegions: safeRegions(parsed.discoveredRegions),
      regionRecords: safeRegionRecords(parsed.regionRecords),
      totalUnknownSignals: Math.floor(safeNumber(parsed.totalUnknownSignals, 0)),
      loreFragments: Array.isArray(parsed.loreFragments)
        ? parsed.loreFragments.filter((x): x is string => typeof x === 'string').slice(0, 40)
        : [],
      tutorialCompleted: typeof parsed.tutorialCompleted === 'boolean' ? parsed.tutorialCompleted : false,
      tutorialPromptSeen:
        typeof parsed.tutorialPromptSeen === 'boolean' ? parsed.tutorialPromptSeen : false,
      savedSession: safeSavedSession(parsed.savedSession),
      settings: {
        masterVolume: safeNumber(s.masterVolume, DEFAULT_SETTINGS.masterVolume, 0, 1),
        sfxVolume: safeNumber(s.sfxVolume, DEFAULT_SETTINGS.sfxVolume, 0, 1),
        musicVolume: safeNumber(s.musicVolume, DEFAULT_SETTINGS.musicVolume, 0, 1),
        screenEffects: safeNumber(s.screenEffects, DEFAULT_SETTINGS.screenEffects, 0, 1),
        noiseIntensity: safeNumber(s.noiseIntensity, DEFAULT_SETTINGS.noiseIntensity, 0, 1),
        controlSensitivity: safeNumber(
          s.controlSensitivity,
          DEFAULT_SETTINGS.controlSensitivity,
          0.6,
          1.5
        ),
        reducedFlashing: typeof s.reducedFlashing === 'boolean' ? s.reducedFlashing : false,
        muted: typeof s.muted === 'boolean' ? s.muted : false,
      },
    };
  } catch {
    return {
      ...DEFAULT_SAVE,
      discoveredRegions: [RegionType.QUIET_STATIC],
      regionRecords: {
        dead_frequency: createInitialRegionRecord(CORE_WORLDS[RegionType.QUIET_STATIC]),
      },
      loreFragments: [],
      upgrades: { ...DEFAULT_UPGRADES },
      settings: { ...DEFAULT_SETTINGS },
    };
  }
}

export function saveSaveData(data: SaveData): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch {
    // Ignore storage quota errors gracefully
  }
}

export function resetHighScores(current: SaveData): SaveData {
  const next: SaveData = {
    ...DEFAULT_SAVE,
    upgrades: { ...current.upgrades },
    signalData: current.signalData,
    rankIndex: current.rankIndex,
    rankProgress: current.rankProgress,
    discoveredRegions: [...current.discoveredRegions],
    regionRecords: { ...current.regionRecords },
    totalUnknownSignals: current.totalUnknownSignals,
    loreFragments: [...current.loreFragments],
    tutorialCompleted: current.tutorialCompleted,
    tutorialPromptSeen: current.tutorialPromptSeen,
    savedSession: current.savedSession,
    settings: { ...current.settings },
  };
  saveSaveData(next);
  return next;
}

const TUTORIAL_STEP_KEY = 'static_the_invisible_tut_step_v1';

export function loadTutorialStep(): number {
  try {
    const raw = window.localStorage.getItem(TUTORIAL_STEP_KEY);
    if (raw === null) return 0;
    const n = parseInt(raw, 10);
    if (Number.isFinite(n) && n >= 0 && n <= 9) return n;
  } catch {
    // ignore
  }
  return 0;
}

export function saveTutorialStep(stepIndex: number): void {
  try {
    window.localStorage.setItem(TUTORIAL_STEP_KEY, String(Math.max(0, Math.min(9, Math.floor(stepIndex)))));
  } catch {
    // ignore
  }
}
