export enum GameMode {
  TITLE = 'TITLE',
  PLAYING = 'PLAYING',
  PAUSED = 'PAUSED',
  GAME_OVER = 'GAME_OVER',
  TUTORIAL = 'TUTORIAL',
}

export enum EnemyType {
  SEEKER = 'seeker',
  LISTENER = 'listener',
  WATCHER = 'watcher',
  PHANTOM = 'phantom',
  GLITCH = 'glitch',
}

export enum EnemyState {
  IDLE = 'idle',
  PATROL = 'patrol',
  SUSPICIOUS = 'suspicious',
  INVESTIGATE = 'investigate',
  DETECT = 'detect',
  CHASE = 'chase',
  SEARCH = 'search',
  RETURN = 'return',
  COOLDOWN = 'cooldown',
}

export enum EventType {
  SIGNAL_BLACKOUT = 'SIGNAL_BLACKOUT',
  STATIC_STORM = 'STATIC_STORM',
  FALSE_SIGNAL = 'FALSE_SIGNAL',
  PHANTOM_WAVE = 'PHANTOM_WAVE',
  DISTORTION_ZONE = 'DISTORTION_ZONE',
  SILENCE_WINDOW = 'SILENCE_WINDOW',
}

export enum ResourceType {
  SIGNAL_FRAGMENT = 'signal_fragment',
  STABILITY_SHARD = 'stability_shard',
  STATIC_CELL = 'static_cell',
}

export enum RegionType {
  QUIET_STATIC = 'QUIET_STATIC',
  CORRUPTED_STATIC = 'CORRUPTED_STATIC',
  HUNTING_GROUNDS = 'HUNTING_GROUNDS',
  SIGNAL_RUINS = 'SIGNAL_RUINS',
  DEAD_FREQUENCY = 'DEAD_FREQUENCY',
}

export enum MissionType {
  SIGNAL_RECOVERY = 'SIGNAL_RECOVERY',
  TRANSMITTER_ACTIVATION = 'TRANSMITTER_ACTIVATION',
  LOST_SIGNAL = 'LOST_SIGNAL',
  DANGEROUS_TERRITORY = 'DANGEROUS_TERRITORY',
  SIGNAL_STABILIZATION = 'SIGNAL_STABILIZATION',
  ANOMALY_INVESTIGATION = 'ANOMALY_INVESTIGATION',
  ELITE_HUNT = 'ELITE_HUNT',
}

export enum ObjectiveKind {
  SIGNAL_CORE = 'signal_core',
  TRANSMITTER = 'transmitter',
  LOST_BEACON = 'lost_beacon',
  ANOMALY = 'anomaly',
  MISSION_FRAGMENT = 'mission_fragment',
}

export interface UpgradeLevels {
  movementControl: number;
  signalControl: number;
  staticCamouflage: number;
  signalRadar: number;
  stealthMastery: number;
  energyCapacity: number;
  particleStability: number;
}

export interface Vec2 {
  x: number;
  y: number;
}

export interface Rect {
  x: number;
  y: number;
  w: number;
  h: number;
}

export interface Obstacle extends Rect {
  id: string;
  kind: 'block' | 'pillar' | 'moving' | 'alcove' | 'shifting';
  seed: number;
  baseX?: number;
  baseY?: number;
  axis?: 'x' | 'y';
  amplitude?: number;
  speed?: number;
  phase?: number;
  shiftPeriod?: number;
  shiftPhase?: number;
  solid?: boolean;
}

export interface DistortionZone {
  id: string;
  x: number;
  y: number;
  radius: number;
  strength: number;
  phase: number;
  temporary: boolean;
  life: number;
  maxLife: number;
  zoneKind?: 'distortion' | 'frost' | 'solar' | 'echo';
}

export interface ResourceItem {
  id: string;
  x: number;
  y: number;
  type: ResourceType;
  collected: boolean;
  pulsePhase: number;
  chunkKey: string;
  riskTier: number;
  isIllusion?: boolean;
}

export interface WorldObjective {
  id: string;
  kind: ObjectiveKind;
  x: number;
  y: number;
  label: string;
  completed: boolean;
  active: boolean;
  requiresCores: number;
  pulsePhase: number;
  rewardData: number;
}

export interface ActiveMission {
  id: number;
  type: MissionType;
  title: string;
  subtitle: string;
  phase: 'collect' | 'deliver' | 'investigate' | 'hunt';
  progress: number;
  target: number;
  rewardData: number;
  rewardScore: number;
  regionLabel: string;
  transmitterKnown: boolean;
}

export enum UnknownSignalKind {
  RARE_ENERGY_CORE = 'RARE_ENERGY_CORE',
  HIDDEN_REGION = 'HIDDEN_REGION',
  ELITE_ENEMY = 'ELITE_ENEMY',
  LOST_TRANSMISSION = 'LOST_TRANSMISSION',
  NEW_ABILITY = 'NEW_ABILITY',
  ABANDONED_TRANSMITTER = 'ABANDONED_TRANSMITTER',
  STATIC_ANOMALY = 'STATIC_ANOMALY',
  SECRET_CACHE = 'SECRET_CACHE',
}

export interface UnknownSignal {
  id: string;
  x: number;
  y: number;
  kind: UnknownSignalKind;
  phase: number;
  intensity: number; // increases as player approaches
  discovered: boolean;
  spawnTime: number;
}

export interface DiscoveryBanner {
  id: number;
  kind?: UnknownSignalKind;
  kicker: string;
  title: string;
  subtitle: string;
  loreText?: string;
  regionId?: string;
  regionName?: string;
  accent: string;
  ttl: number;
  maxTtl: number;
}

export interface RegionTransitionBanner {
  id: number;
  worldId: string;
  name: string;
  description: string;
  quote: string;
  accent: string;
  isNew: boolean;
  ttl: number;
  maxTtl: number;
}

export type RegionHazardType =
  | 'none'
  | 'freezing_zone'
  | 'illusion_nodes'
  | 'solar_interference'
  | 'shifting_paths';

export type UniqueEnemyRole =
  | 'standard'
  | 'frost_seeker'
  | 'mimic'
  | 'solar_watcher'
  | 'phantom_echo';

export interface RegionGameplayConfig {
  visionRangeMult: number;
  fovMult: number;
  speedMult: number;
  patrolIntervalMult: number;
  investigationDurationMult: number;
  awarenessDelayMult: number;
  specialCooldownMult: number;
  hazardFrequency: number;
  radarReliability: number; // 0.55..1.0
  resourceSpawnMult: number;
  uniqueEnemyRole: UniqueEnemyRole;
  hazardType: RegionHazardType;
  regionEnemyWeights?: Partial<Record<EnemyType, number>>;
}

export interface FrequencyRegionRecord {
  id: string;
  name: string;
  description: string;
  swatch: string;
  secondarySwatch: string;
  difficultyLabel: string;
  specialEventLabel: string;
  isProcedural: boolean;
  discoveredAt: string;
  distance: number;
  cores: number;
  missions: number;
  events: number;
  elites: number;
  uniqueEnemyRole?: UniqueEnemyRole;
  hazardType?: RegionHazardType;
  visionMult?: number;
  speedMult?: number;
  radarReliability?: number;
}

export interface RadarBlip {
  dx: number; // normalized -1..1 relative to radar range
  dy: number;
  kind: 'core' | 'transmitter' | 'beacon' | 'anomaly' | 'elite' | 'enemy' | 'unknown';
  strength: number; // 0..1 signal strength (higher = closer)
  clamped: boolean; // pinned to edge if outside radar range
  isDecoy?: boolean;
}

export interface ChunkData {
  key: string;
  cx: number;
  cy: number;
  region: RegionType;
  archetype:
    | 'open'
    | 'corridor'
    | 'static_zone'
    | 'hiding_alcoves'
    | 'signal_field'
    | 'moving_blocks';
  obstacles: Obstacle[];
  distortionZones: DistortionZone[];
  resources: ResourceItem[];
  safeSpots: Vec2[];
  discovered: boolean;
  difficultyAtGen: number;
  seed: number;
  genAlpha: number;
  noiseBias: number;
}

export interface Enemy {
  id: number;
  active: boolean;
  type: EnemyType;
  state: EnemyState;
  isElite: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  angle: number;
  targetAngle: number;
  speed: number;
  detectionRange: number;
  fov: number;
  stateTimer: number;
  pauseTimer: number; // organic patrol stops & look-arounds
  alertLevel: number;
  detectTimer: number;
  lastKnownX: number;
  lastKnownY: number;
  hasLastKnown: boolean;
  patrolOriginX: number;
  patrolOriginY: number;
  patrolTargetX: number;
  patrolTargetY: number;
  searchPoints: Vec2[];
  searchIndex: number;
  phaseAlpha: number;
  phaseTimer: number;
  glitchTimer: number;
  glitchOffsetX: number;
  glitchOffsetY: number;
  glitchCharging: boolean;
  glitchChargeTimer: number;
  hitFlash: number;
  disturbanceMemory: number;
  wasChasingPlayer: boolean;
  escapeTimer: number;
  pulseReveal: number;
  spawnProgress: number;
  stealthValid: boolean; // true when player can currently click to execute from behind
  isTutorialDummy?: boolean;
  regionBehavior?: 'baseline' | 'fast_investigate' | 'decoy_maker' | 'resource_guard' | 'erratic_patrol';
  specialRole?: UniqueEnemyRole;
  abilityCooldown?: number;
  abilityCharge?: number;
  decoyTimer?: number;
  decoyX?: number;
  decoyY?: number;
  decoyAlpha?: number;
  echoX?: number;
  echoY?: number;
  echoAlpha?: number;
  seed: number;
}

export interface NoisePulseRing {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  alpha: number;
  speed: number;
  fromPlayer: boolean;
  color: 'white' | 'red' | 'cyan' | 'amber' | 'violet' | 'emerald';
}

export interface FalseSignal {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
  pulseTimer: number;
}

export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  alpha: number;
  shade: number;
  red: boolean;
}

export interface SignalTrailPoint {
  x: number;
  y: number;
  alpha: number;
  radius: number;
}

export interface Player {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  speed: number;
  visibility: number;
  targetVisibility: number;
  facingAngle: number;
  moving: boolean;
  pulseCooldown: number;
  pulseMaxCooldown: number;
  pulseRadius: number;
  stabilityTimer: number;
  shieldTimer: number;
  shieldCharges: number;
  campTimer: number;
  campAnchorX: number;
  campAnchorY: number;
  campStage: 0 | 1 | 2 | 3 | 4;
  inDistortion: boolean;
  glitchDisrupted: number;
  stepPhase: number;
  squashX: number;
  squashY: number;
  invulnTimer: number;
  recentDisturbanceX: number;
  recentDisturbanceY: number;
  recentDisturbanceLevel: number;
  caughtBy: EnemyType | null;
  // Stealth execution approach state
  executeTargetId: number | null;
  executeProgress: number;
  // Environmental status effects (Frozen Signal / Frost Seeker waves)
  slowTimer: number;
  slowFactor: number;
}

export interface ActiveEvent {
  type: EventType;
  label: string;
  description: string;
  phase: 'warning' | 'active';
  timer: number;
  duration: number;
  warningDuration: number;
  intensity: number;
}

export interface GameSettings {
  masterVolume: number;
  sfxVolume: number;
  musicVolume: number;
  screenEffects: number;
  noiseIntensity: number;
  controlSensitivity: number;
  reducedFlashing: boolean;
  muted: boolean;
}

export interface SavedSession {
  worldSeed: number;
  survivalTime: number;
  maxDifficulty: number;
  score: number;
  multiplier: number;
  distancePx: number;
  chunksDiscovered: number;
  enemiesEncountered: number;
  enemiesDestroyed: number;
  stealthKills: number;
  coresCarried: number;
  sessionCoresCollected: number;
  sessionTransmittersActivated: number;
  sessionMissionsCompleted: number;
  sessionSignalDataEarned: number;
  missionNumber: number;
  playerX: number;
  playerY: number;
  playerShieldCharges: number;
  region: RegionType;
}

export interface TutorialSnapshot {
  active: boolean;
  stepIndex: number; // 0..9
  totalSteps: number;
  actionCompleted: boolean;
  actionProgress: number; // 0..1
  actionLabel: string;
  subStage: number; // supports multi-phase interactive lessons (e.g., hide then move, blindspot then turn)
  demoPhase: number;
  enemySawPlayer: boolean;
  paletteRegion: RegionType;
  regionSwitched: boolean;
  sandboxData: number;
  sandboxUpgrades: UpgradeLevels;
}

export interface SaveData {
  bestScore: number;
  longestSurvival: number;
  highestDifficulty: number;
  totalGames: number;
  totalDistance: number;
  totalCoresCollected: number;
  totalTransmittersActivated: number;
  totalEnemiesEliminated: number;
  totalMissionsCompleted: number;
  signalData: number;
  rankIndex: number;
  rankProgress: number;
  upgrades: UpgradeLevels;
  discoveredRegions: RegionType[];
  regionRecords: Record<string, FrequencyRegionRecord>;
  totalUnknownSignals: number;
  loreFragments: string[];
  tutorialCompleted: boolean;
  tutorialPromptSeen: boolean;
  savedSession: SavedSession | null;
  settings: GameSettings;
}

export interface DifficultyParams {
  score: number;
  tier: number;
  enemySpeedScale: number;
  detectionRangeScale: number;
  reactionSpeedScale: number;
  searchIntelligence: number;
  spawnInterval: number;
  maxEnemies: number;
  eventInterval: number;
  obstacleComplexity: number;
  specialEnemyWeights: Record<EnemyType, number>;
  campStageInterval: number;
  resourceChanceScale: number;
}

export interface HudToast {
  id: number;
  text: string;
  key?: string;
  vars?: Record<string, string | number>;
  tone: 'neutral' | 'warning' | 'danger';
  ttl: number;
}

export interface InteractPrompt {
  label: string;
  kind: ObjectiveKind;
  canInteract: boolean;
  requiresCores?: number;
}

export interface HudSnapshot {
  mode: GameMode;
  score: number;
  multiplier: number;
  survivalTime: number;
  difficulty: number;
  distance: number;
  enemiesEncountered: number;
  enemiesDestroyed: number;
  stealthKills: number;
  chunksDiscovered: number;
  visibility: number;
  isHidden: boolean;
  pulseCooldown: number;
  pulseMaxCooldown: number;
  pulseRadius: number;
  stabilityTimer: number;
  shieldCharges: number;
  campStage: 0 | 1 | 2 | 3 | 4;
  campProgress: number;
  dangerLevel: number;
  activeEvent: ActiveEvent | null;
  bestScore: number;
  isNewRecord: boolean;
  caughtBy: EnemyType | null;
  toast: HudToast | null;
  muted: boolean;
  seed: number;
  inDistortion: boolean;
  // v2.0 Mission / Signal Core / Radar / Progression
  region: RegionType;
  regionId: string;
  regionLabel: string;
  mission: ActiveMission | null;
  coresCarried: number;
  energyCapacity: number;
  signalData: number;
  rankIndex: number;
  rankTitle: string;
  rankProgress: number;
  radarRange: number;
  radarBlips: RadarBlip[];
  interactPrompt: InteractPrompt | null;
  hasExecuteTarget: boolean;
  executeApproaching: boolean;
  tutorial: TutorialSnapshot | null;
  // Dynamic Frequency Worlds & Unknown Signals
  regionAccent: string;
  regionDescription: string;
  uniqueEnemyRole: UniqueEnemyRole;
  hazardType: RegionHazardType;
  radarReliability: number;
  isFrozen: boolean;
  regionBanner: RegionTransitionBanner | null;
  discoveryBanner: DiscoveryBanner | null;
  unknownSignalCount: number;
  unknownSignalDir: { angle: number; dist: number; intensity: number; onScreen: boolean } | null;
  overdriveTimer: number;
}

export interface SessionSummary {
  score: number;
  survivalTime: number;
  maxDifficulty: number;
  distance: number;
  enemiesEncountered: number;
  enemiesDestroyed: number;
  stealthKills: number;
  coresCollected: number;
  transmittersActivated: number;
  missionsCompleted: number;
  signalDataEarned: number;
  chunksDiscovered: number;
  caughtBy: EnemyType | null;
  isNewRecord: boolean;
  bestScore: number;
  longestSurvival: number;
  rankTitle: string;
}
