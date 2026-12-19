import {
  ActiveEvent,
  ActiveMission,
  ChunkData,
  DifficultyParams,
  DiscoveryBanner,
  Enemy,
  EnemyState,
  EnemyType,
  EventType,
  FalseSignal,
  GameMode,
  GameSettings,
  HudSnapshot,
  HudToast,
  InteractPrompt,
  MissionType,
  NoisePulseRing,
  ObjectiveKind,
  Obstacle,
  Particle,
  Player,
  RadarBlip,
  RegionTransitionBanner,
  RegionType,
  ResourceType,
  SaveData,
  SavedSession,
  SessionSummary,
  SignalTrailPoint,
  TutorialSnapshot,
  UnknownSignal,
  UnknownSignalKind,
  UpgradeLevels,
  WorldObjective,
} from './types';
import { clamp, dist, lerp, mulberry32 } from './rng';
import {
  DEFAULT_UPGRADES,
  loadSaveData,
  loadTutorialStep,
  resetHighScores,
  saveSaveData,
  saveTutorialStep,
} from './storage';
import { evaluateDifficulty, pickWeightedEnemyType } from './difficulty';
import {
  ACTIVE_CHUNK_RADIUS,
  CHUNK_SIZE,
  UNLOAD_CHUNK_RADIUS,
  chunkKey,
  generateChunk,
  pointInAnyObstacle,
  resolveCircleObstacles,
  updateMovingObstacles,
  worldToChunk,
} from './world';
import {
  activateEnemy,
  createEnemyPool,
  createParticlePool,
  createPulsePool,
  spawnBurst,
  spawnDisintegrationBurst,
  spawnParticle,
  spawnPulseRing,
} from './entities';
import {
  alertEnemiesToDisturbance,
  isEnemyEligibleForPulseKill,
  isPlayerHidden,
  isStealthExecutionValid,
  updateEnemyAI,
} from './enemyAI';
import { EventManager } from './events';
import { AudioManager } from './audio';
import { StaticRenderer } from './renderer';
import {
  REGION_META,
  UPGRADE_DEFS,
  getRankTitle,
  getUpgradeCost,
  getXpForNextRank,
} from './progression';
import { createProceduralMission } from './missions';
import { TUTORIAL_STEPS } from './tutorial';
import {
  CORE_WORLDS,
  FrequencyWorldSpec,
  WorldPalette,
  createInitialRegionRecord,
  getFrequencyWorldForChunk,
  lerpPalette,
} from './regions';
import {
  LORE_FRAGMENTS,
  getDiscoveryMeta,
  spawnUnknownSignal,
} from './unknownSignal';
import { Language, TranslationKey, loadLanguage, t } from './i18n';

export interface EngineCallbacks {
  onHudUpdate: (hud: HudSnapshot) => void;
  onGameOver: (summary: SessionSummary) => void;
  onModeChange: (mode: GameMode) => void;
  onSaveChange: (save: SaveData) => void;
}

function createInitialPlayer(upgrades: UpgradeLevels): Player {
  return {
    x: 0,
    y: 0,
    vx: 0,
    vy: 0,
    radius: 15,
    speed: 150 * (1 + upgrades.movementControl * 0.04),
    visibility: 0.25,
    targetVisibility: 0.25,
    facingAngle: 0,
    moving: false,
    pulseCooldown: 0,
    pulseMaxCooldown: Math.max(8, 15 - upgrades.signalControl * 1.1),
    pulseRadius: 250,
    stabilityTimer: 0,
    shieldTimer: 0,
    shieldCharges: 0,
    campTimer: 0,
    campAnchorX: 0,
    campAnchorY: 0,
    campStage: 0,
    inDistortion: false,
    glitchDisrupted: 0,
    stepPhase: 0,
    squashX: 1,
    squashY: 1,
    invulnTimer: 0,
    recentDisturbanceX: 0,
    recentDisturbanceY: 0,
    recentDisturbanceLevel: 0,
    caughtBy: null,
    executeTargetId: null,
    executeProgress: 0,
    slowTimer: 0,
    slowFactor: 1,
  };
}

export class StaticGameEngine {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private renderer: StaticRenderer;
  private audio: AudioManager;
  private eventManager: EventManager;
  private callbacks: EngineCallbacks;

  private rafId: number | null = null;
  private lastTimestamp = 0;
  private hudEmitTimer = 0;
  private simTime = 0;
  private hitstopTimer = 0;

  private width = 1280;
  private height = 720;
  private dpr = 1;

  private mode: GameMode = GameMode.TITLE;
  private save: SaveData;
  private worldSeed = 1337;
  private diff: DifficultyParams = evaluateDifficulty(0);
  private diffEvalTimer = 0;

  private chunks = new Map<string, ChunkData>();
  private cachedObstacles: Obstacle[] = [];
  private enemies: Enemy[] = createEnemyPool();
  private particles: Particle[] = createParticlePool();
  private pulses: NoisePulseRing[] = createPulsePool();
  private trail: SignalTrailPoint[] = [];
  private trailTimer = 0;

  // v2.0 World objectives & missions
  private objectives: WorldObjective[] = [];
  private activeMission: ActiveMission | null = null;
  private missionNumber = 0;
  private currentRegion: RegionType = RegionType.QUIET_STATIC;
  private currentWorld: FrequencyWorldSpec = CORE_WORLDS[RegionType.QUIET_STATIC];
  private fromPalette: WorldPalette = CORE_WORLDS[RegionType.QUIET_STATIC].palette;
  private targetPalette: WorldPalette = CORE_WORLDS[RegionType.QUIET_STATIC].palette;
  private paletteLerp = 1;
  private transitionWave = 0;
  private regionBanner: RegionTransitionBanner | null = null;
  private regionBannerSeq = 0;
  private discoveryBanner: DiscoveryBanner | null = null;
  private discoveryBannerSeq = 0;
  private unknownSignals: UnknownSignal[] = [];
  private unknownSignalTimer = 18;
  private lastUnknownSignalKind: UnknownSignalKind | null = null;
  private overdriveTimer = 0;
  private regionDistanceBuffer = 0;
  private coresCarried = 0;
  private sessionCoresCollected = 0;
  private sessionTransmittersActivated = 0;
  private sessionMissionsCompleted = 0;
  private sessionSignalDataEarned = 0;
  private stealthKills = 0;
  private nearestObjectiveId: string | null = null;
  private hoveredEnemyId: number | null = null;

  private player: Player;
  private falseSignal: FalseSignal = {
    active: false,
    x: 0,
    y: 0,
    life: 0,
    maxLife: 10,
    pulseTimer: 0,
  };

  private camX = 0;
  private camY = 0;
  private shakeMag = 0;
  private shakeX = 0;
  private shakeY = 0;
  private glitchBurst = 0;
  private pulseFlash = 0;
  private spawnTimer = 2.0;
  private survivalTime = 0;
  private maxDifficulty = 1;
  private score = 0;
  private multiplier = 1;
  private multiplierDecayTimer = 0;
  private distancePx = 0;
  private chunksDiscovered = 0;
  private enemiesEncountered = 0;
  private enemiesDestroyed = 0;
  private seenEnemyIds = new Set<number>();
  private dangerLevel = 0;
  private isNewRecord = false;
  private toast: HudToast | null = null;
  private toastSeq = 0;
  private language: Language = loadLanguage();

  // Input state
  private keysHeld = new Set<string>();
  private virtualMoveX = 0;
  private virtualMoveY = 0;
  private pulseQueued = false;
  private interactQueued = false;
  private overlayOpen = false;
  private lastDt = 1 / 60;
  private autoSaveTimer = 0;

  // Interactive 10-step Tutorial state (kept completely separate from main game savedSession)
  private tutorialStep = 0;
  private tutorialSubStage = 0;
  private tutorialActionDone = false;
  private tutorialActionProgress = 0;
  private tutorialActionLabel = '';
  private tutorialMovedPx = 0;
  private tutorialHiddenTimer = 0;
  private tutorialEnemySawPlayer = false;
  private tutorialDemoPhase = 0;
  private tutorialPaletteRegion: RegionType = RegionType.QUIET_STATIC;
  private tutorialRegionSwitched = false;
  private tutorialReturnMode: GameMode = GameMode.TITLE;
  private tutorialSandboxData = 120;
  private tutorialSandboxUpgrades: UpgradeLevels = { ...DEFAULT_UPGRADES };

  // Title mode cinematic ghost
  private titlePhaseTimer = 0;
  private titleTargetX = 180;
  private titleTargetY = 20;
  private titleShowPlayer = true;

  private boundKeyDown: (e: KeyboardEvent) => void;
  private boundKeyUp: (e: KeyboardEvent) => void;
  private boundPointerMove: (e: PointerEvent) => void;
  private boundPointerDown: (e: PointerEvent) => void;
  private boundContextMenu: (e: MouseEvent) => void;
  private boundBlur: () => void;
  private boundResize: () => void;

  constructor(canvas: HTMLCanvasElement, callbacks: EngineCallbacks) {
    this.canvas = canvas;
    const context = canvas.getContext('2d');
    if (!context) {
      throw new Error('Could not acquire 2D rendering context');
    }
    this.ctx = context;
    this.callbacks = callbacks;
    this.save = loadSaveData();
    this.player = createInitialPlayer(this.save.upgrades);
    this.renderer = new StaticRenderer();
    this.audio = new AudioManager(this.save.settings);
    this.eventManager = new EventManager();

    this.boundKeyDown = this.handleKeyDown.bind(this);
    this.boundKeyUp = this.handleKeyUp.bind(this);
    this.boundPointerMove = this.handlePointerMove.bind(this);
    this.boundPointerDown = this.handlePointerDown.bind(this);
    this.boundContextMenu = this.handleContextMenu.bind(this);
    this.boundBlur = this.handleBlur.bind(this);
    this.boundResize = this.handleResize.bind(this);

    this.handleResize();
    this.setupTitleScene();
    this.callbacks.onSaveChange(this.save);
    this.emitHud();
  }

  start(): void {
    window.addEventListener('keydown', this.boundKeyDown);
    window.addEventListener('keyup', this.boundKeyUp);
    window.addEventListener('blur', this.boundBlur);
    window.addEventListener('resize', this.boundResize);
    this.canvas.addEventListener('pointermove', this.boundPointerMove);
    this.canvas.addEventListener('pointerdown', this.boundPointerDown);
    this.canvas.addEventListener('contextmenu', this.boundContextMenu);

    this.lastTimestamp = performance.now();
    const tick = (now: number) => {
      const rawDt = (now - this.lastTimestamp) / 1000;
      this.lastTimestamp = now;
      const dt = Math.min(Math.max(rawDt, 0), 0.05);
      this.step(dt);
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  destroy(): void {
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    window.removeEventListener('keydown', this.boundKeyDown);
    window.removeEventListener('keyup', this.boundKeyUp);
    window.removeEventListener('blur', this.boundBlur);
    window.removeEventListener('resize', this.boundResize);
    this.canvas.removeEventListener('pointermove', this.boundPointerMove);
    this.canvas.removeEventListener('pointerdown', this.boundPointerDown);
    this.canvas.removeEventListener('contextmenu', this.boundContextMenu);
  }

  getSaveData(): SaveData {
    return this.save;
  }

  setLanguage(lang: Language): void {
    this.language = lang;
    this.emitHud();
  }

  getEnergyCapacity(): number {
    return 3 + this.save.upgrades.energyCapacity;
  }

  getRadarRange(): number {
    return 780 + this.save.upgrades.signalRadar * 210;
  }

  updateSettings(partial: Partial<GameSettings>): void {
    this.save = {
      ...this.save,
      settings: {
        ...this.save.settings,
        ...partial,
      },
    };
    this.audio.updateSettings(this.save.settings);
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    this.emitHud();
  }

  purchaseUpgrade(key: keyof UpgradeLevels): boolean {
    const def = UPGRADE_DEFS.find((d) => d.key === key);
    if (!def) return false;
    const lvl = this.save.upgrades[key];
    if (lvl >= def.maxLevel) return false;
    const cost = getUpgradeCost(def, lvl);
    if (this.save.signalData < cost) return false;

    const nextUpgrades: UpgradeLevels = {
      ...this.save.upgrades,
      [key]: lvl + 1,
    };
    this.save = {
      ...this.save,
      signalData: this.save.signalData - cost,
      upgrades: nextUpgrades,
    };
    saveSaveData(this.save);

    // Apply upgraded stats live right away
    this.player.speed = 150 * (1 + nextUpgrades.movementControl * 0.04);
    this.player.pulseMaxCooldown = Math.max(8, 15 - nextUpgrades.signalControl * 1.1);
    this.player.pulseCooldown = Math.min(this.player.pulseCooldown, this.player.pulseMaxCooldown);

    this.audio.playPickup();
    this.callbacks.onSaveChange(this.save);
    this.emitHud();
    return true;
  }

  toggleMute(): void {
    this.audio.unlock();
    this.updateSettings({ muted: !this.save.settings.muted });
  }

  clearRecords(): void {
    this.save = resetHighScores(this.save);
    this.isNewRecord = false;
    this.callbacks.onSaveChange(this.save);
    this.emitHud();
  }

  setVirtualMove(x: number, y: number): void {
    this.virtualMoveX = clamp(x, -1, 1);
    this.virtualMoveY = clamp(y, -1, 1);
    if (Math.hypot(x, y) > 0.25 && this.player.executeTargetId !== null) {
      this.player.executeTargetId = null;
    }
  }

  setOverlayOpen(open: boolean): void {
    this.overlayOpen = open;
    if (open) {
      this.keysHeld.clear();
      this.virtualMoveX = 0;
      this.virtualMoveY = 0;
    }
  }

  triggerNoisePulse(): void {
    this.audio.unlock();
    if (this.mode === GameMode.PLAYING || this.mode === GameMode.TUTORIAL) {
      this.pulseQueued = true;
    }
  }

  triggerInteract(): void {
    this.audio.unlock();
    if (this.mode === GameMode.PLAYING || this.mode === GameMode.TUTORIAL) {
      this.interactQueued = true;
    }
  }

  markTutorialPromptSeen(): void {
    if (this.save.tutorialPromptSeen) return;
    this.save = { ...this.save, tutorialPromptSeen: true };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
  }

  hasSavedSession(): boolean {
    return this.save.savedSession !== null;
  }

  continueSavedGame(): void {
    const s = this.save.savedSession;
    if (!s) {
      this.startNewGame();
      return;
    }
    this.audio.unlock();
    this.worldSeed = s.worldSeed;
    this.survivalTime = s.survivalTime;
    this.diff = evaluateDifficulty(this.survivalTime);
    this.maxDifficulty = Math.max(s.maxDifficulty, this.diff.score);
    this.diffEvalTimer = 30;
    this.score = s.score;
    this.multiplier = s.multiplier;
    this.multiplierDecayTimer = 4.0;
    this.distancePx = s.distancePx;
    this.chunksDiscovered = s.chunksDiscovered;
    this.enemiesEncountered = s.enemiesEncountered;
    this.enemiesDestroyed = s.enemiesDestroyed;
    this.stealthKills = s.stealthKills;
    this.coresCarried = s.coresCarried;
    this.sessionCoresCollected = s.sessionCoresCollected;
    this.sessionTransmittersActivated = s.sessionTransmittersActivated;
    this.sessionMissionsCompleted = s.sessionMissionsCompleted;
    this.sessionSignalDataEarned = s.sessionSignalDataEarned;
    this.missionNumber = Math.max(0, s.missionNumber - 1);
    this.currentRegion = s.region;
    this.seenEnemyIds.clear();
    this.dangerLevel = 0;
    this.isNewRecord = this.score > this.save.bestScore && this.save.bestScore > 0;
    this.toast = null;
    this.glitchBurst = 0.2;
    this.pulseFlash = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.spawnTimer = 2.0;
    this.hoveredEnemyId = null;
    this.nearestObjectiveId = null;

    this.chunks.clear();
    this.cachedObstacles = [];
    this.objectives = [];
    this.unknownSignals = [];
    this.unknownSignalTimer = 16;
    this.overdriveTimer = 0;
    this.regionBanner = null;
    this.discoveryBanner = null;
    this.transitionWave = 0;
    this.regionDistanceBuffer = 0;
    this.trail = [];
    this.falseSignal.active = false;
    this.eventManager.reset();
    for (const e of this.enemies) e.active = false;
    for (const p of this.particles) p.active = false;
    for (const r of this.pulses) r.active = false;

    this.player = createInitialPlayer(this.save.upgrades);
    this.player.x = s.playerX;
    this.player.y = s.playerY;
    this.player.campAnchorX = s.playerX;
    this.player.campAnchorY = s.playerY;
    this.player.shieldCharges = s.playerShieldCharges;
    this.camX = s.playerX;
    this.camY = s.playerY;
    this.keysHeld.clear();
    this.pulseQueued = false;
    this.interactQueued = false;

    const curCoord = worldToChunk(s.playerX, s.playerY);
    this.currentWorld = getFrequencyWorldForChunk(this.worldSeed, curCoord.cx, curCoord.cy);
    this.currentRegion = this.currentWorld.baseType;
    this.fromPalette = this.currentWorld.palette;
    this.targetPalette = this.currentWorld.palette;
    this.paletteLerp = 1;

    this.ensureChunksAroundPlayer();
    this.spawnOpeningEnemies();
    this.generateNextMission();

    this.mode = GameMode.PLAYING;
    this.callbacks.onModeChange(this.mode);
    this.pushLocalizedToast('toast_signal_restored', undefined, 'neutral', 2.6);
    this.emitHud();
  }

  private persistActiveSession(): void {
    if (this.mode !== GameMode.PLAYING && this.mode !== GameMode.PAUSED) return;
    const session: SavedSession = {
      worldSeed: this.worldSeed,
      survivalTime: this.survivalTime,
      maxDifficulty: this.maxDifficulty,
      score: this.score,
      multiplier: this.multiplier,
      distancePx: this.distancePx,
      chunksDiscovered: this.chunksDiscovered,
      enemiesEncountered: this.enemiesEncountered,
      enemiesDestroyed: this.enemiesDestroyed,
      stealthKills: this.stealthKills,
      coresCarried: this.coresCarried,
      sessionCoresCollected: this.sessionCoresCollected,
      sessionTransmittersActivated: this.sessionTransmittersActivated,
      sessionMissionsCompleted: this.sessionMissionsCompleted,
      sessionSignalDataEarned: this.sessionSignalDataEarned,
      missionNumber: this.missionNumber,
      playerX: this.player.x,
      playerY: this.player.y,
      playerShieldCharges: this.player.shieldCharges,
      region: this.currentRegion,
    };
    this.save = { ...this.save, savedSession: session };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
  }

  // ---- Interactive Tutorial API (completely isolated from main-game save!) ----

  startTutorial(stepIndex = 0, returnToPause = false): void {
    this.audio.unlock();
    if (returnToPause && this.mode === GameMode.PAUSED) {
      this.tutorialReturnMode = GameMode.PAUSED;
    } else if (this.mode === GameMode.PLAYING) {
      this.persistActiveSession();
      this.tutorialReturnMode = GameMode.PAUSED;
    } else {
      this.tutorialReturnMode = GameMode.TITLE;
    }

    this.save = { ...this.save, tutorialPromptSeen: true };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);

    this.mode = GameMode.TUTORIAL;
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.pulseQueued = false;
    this.interactQueued = false;
    this.hoveredEnemyId = null;
    this.nearestObjectiveId = null;
    this.toast = null;
    this.dangerLevel = 0;
    this.glitchBurst = 0;
    this.pulseFlash = 0;

    this.tutorialSandboxData = 120;
    this.tutorialSandboxUpgrades = { ...DEFAULT_UPGRADES };
    this.setupTutorialStep(clamp(stepIndex, 0, TUTORIAL_STEPS.length - 1));
    this.callbacks.onModeChange(this.mode);
    this.emitHud();
  }

  resumeTutorial(returnToPause = false): void {
    const savedStep = loadTutorialStep();
    this.startTutorial(savedStep, returnToPause);
  }

  getSavedTutorialStep(): number {
    return loadTutorialStep();
  }

  purchaseTutorialSandboxUpgrade(key: keyof UpgradeLevels): boolean {
    if (this.mode !== GameMode.TUTORIAL) return false;
    const cur = this.tutorialSandboxUpgrades[key];
    const def = UPGRADE_DEFS.find((d) => d.key === key);
    if (!def || cur >= def.maxLevel) return false;
    const cost = Math.min(40, getUpgradeCost(def, cur));
    if (this.tutorialSandboxData < cost) return false;
    this.tutorialSandboxData -= cost;
    this.tutorialSandboxUpgrades = {
      ...this.tutorialSandboxUpgrades,
      [key]: cur + 1,
    };
    this.audio.playPickup();
    if (this.tutorialStep === 8) {
      this.tutorialActionDone = true;
      this.tutorialActionProgress = 1;
      this.tutorialActionLabel = 'Sandbox upgrade tested';
    }
    this.emitHud();
    return true;
  }

  setTutorialStep(stepIndex: number): void {
    if (this.mode !== GameMode.TUTORIAL) return;
    const clamped = clamp(stepIndex, 0, TUTORIAL_STEPS.length - 1);
    saveTutorialStep(clamped);
    this.setupTutorialStep(clamped);
    this.emitHud();
  }

  retryTutorialStep(): void {
    if (this.mode !== GameMode.TUTORIAL) return;
    this.setupTutorialStep(this.tutorialStep);
    this.emitHud();
  }

  toggleTutorialFrequencyPalette(): void {
    if (this.mode !== GameMode.TUTORIAL) return;
    const order: RegionType[] = [
      RegionType.QUIET_STATIC,
      RegionType.SIGNAL_RUINS,
      RegionType.CORRUPTED_STATIC,
      RegionType.HUNTING_GROUNDS,
      RegionType.DEAD_FREQUENCY,
    ];
    const nextIdx = (order.indexOf(this.tutorialPaletteRegion) + 1) % order.length;
    this.tutorialPaletteRegion = order[nextIdx];
    const nextWorld = CORE_WORLDS[this.tutorialPaletteRegion];
    this.fromPalette = this.getActivePalette();
    this.targetPalette = nextWorld.palette;
    this.paletteLerp = 0;
    this.transitionWave = 0.008;
    this.tutorialRegionSwitched = true;
    this.glitchBurst = 0.25;

    // Live-swap tutorial enemy role & preview environmental hazard so Lesson 8 truly demonstrates each world
    const chunk = this.chunks.get('0,0');
    if (chunk) {
      chunk.region = this.tutorialPaletteRegion;
      chunk.distortionZones = [];
      chunk.obstacles = [];
      const h = nextWorld.gameplay.hazardType;
      if (h === 'freezing_zone') {
        chunk.distortionZones.push({
          id: 'tut-frost-1',
          x: -140,
          y: 120,
          radius: 95,
          strength: 0.78,
          phase: 0,
          temporary: false,
          life: 1,
          maxLife: 1,
          zoneKind: 'frost',
        });
      } else if (h === 'solar_interference') {
        chunk.distortionZones.push({
          id: 'tut-solar-1',
          x: -140,
          y: 120,
          radius: 95,
          strength: 0.78,
          phase: 0.4,
          temporary: false,
          life: 1,
          maxLife: 1,
          zoneKind: 'solar',
        });
      } else if (h === 'shifting_paths') {
        chunk.obstacles.push({
          id: 'tut-shift-1',
          kind: 'shifting',
          x: -170,
          y: 55,
          w: 64,
          h: 64,
          seed: 7,
          shiftPeriod: 4.2,
          shiftPhase: 0,
          solid: true,
        });
        chunk.distortionZones.push({
          id: 'tut-echo-1',
          x: 130,
          y: 130,
          radius: 82,
          strength: 0.55,
          phase: 0.2,
          temporary: false,
          life: 1,
          maxLife: 1,
          zoneKind: 'echo',
        });
      }
      if (chunk.resources[0]) {
        chunk.resources[0].isIllusion = h === 'illusion_nodes';
      }
      this.rebuildObstacleCache();
    }
    for (const e of this.enemies) {
      if (e.active && e.isTutorialDummy) {
        e.specialRole = nextWorld.gameplay.uniqueEnemyRole;
        e.abilityCharge = 0;
        e.abilityCooldown = 1.6;
        e.decoyAlpha = 0;
        e.echoAlpha = 0;
      }
    }

    if (this.tutorialStep === 7) {
      this.tutorialActionDone = true;
      this.tutorialActionProgress = 1;
      this.tutorialActionLabel = `Tuned to ${nextWorld.name}`;
    }
    this.emitHud();
  }

  exitTutorial(startMainGame = false): void {
    if (this.tutorialStep >= TUTORIAL_STEPS.length - 1 || startMainGame) {
      this.save = {
        ...this.save,
        tutorialCompleted: true,
        tutorialPromptSeen: true,
      };
      saveTutorialStep(0);
      saveSaveData(this.save);
      this.callbacks.onSaveChange(this.save);
    }

    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.pulseQueued = false;
    this.interactQueued = false;

    if (startMainGame) {
      this.startNewGame();
      return;
    }

    if (this.tutorialReturnMode === GameMode.PAUSED && this.save.savedSession) {
      this.continueSavedGame();
      this.pauseGame();
      return;
    }

    this.returnToMenu();
  }

  private setupTutorialStep(stepIndex: number): void {
    this.tutorialStep = stepIndex;
    this.tutorialSubStage = 0;
    const def = TUTORIAL_STEPS[stepIndex];
    this.tutorialActionDone = !def.requiresAction;
    this.tutorialActionProgress = def.requiresAction ? 0 : 1;
    this.tutorialActionLabel = def.actionGoal;
    this.tutorialMovedPx = 0;
    this.tutorialHiddenTimer = 0;
    this.tutorialEnemySawPlayer = false;
    this.tutorialDemoPhase = 0;
    if (stepIndex !== 7) {
      this.tutorialPaletteRegion = RegionType.QUIET_STATIC;
    }
    const tutWorld = CORE_WORLDS[this.tutorialPaletteRegion];
    this.fromPalette = tutWorld.palette;
    this.targetPalette = tutWorld.palette;
    this.paletteLerp = 1;
    this.transitionWave = 0;
    this.regionBanner = null;
    this.discoveryBanner = null;
    this.tutorialRegionSwitched = false;

    this.chunks.clear();
    this.cachedObstacles = [];
    this.objectives = [];
    this.unknownSignals = [];
    this.trail = [];
    this.falseSignal.active = false;
    this.nearestObjectiveId = null;
    this.hoveredEnemyId = null;
    for (const e of this.enemies) e.active = false;
    for (const p of this.particles) p.active = false;
    for (const r of this.pulses) r.active = false;

    // Build safe empty tutorial arena chunk with a clean cover wall on step 3
    const chunk: ChunkData = {
      key: '0,0',
      cx: 0,
      cy: 0,
      region: this.tutorialPaletteRegion,
      archetype: 'open',
      obstacles: [],
      distortionZones: [],
      resources: [],
      safeSpots: [{ x: 0, y: 0 }],
      discovered: true,
      difficultyAtGen: 1,
      seed: 9001,
      genAlpha: 1,
      noiseBias: 0,
    };

    if (stepIndex === 2) {
      // Single sight-blocking monolith so player can see obstacles block vision cones too
      chunk.obstacles.push({
        id: 'tut-wall-1',
        kind: 'block',
        x: -175,
        y: -40,
        w: 42,
        h: 110,
        seed: 1,
      });
    }

    this.chunks.set('0,0', chunk);
    this.rebuildObstacleCache();

    this.player = createInitialPlayer(this.save.upgrades);
    this.player.x = 0;
    this.player.y = 40;
    this.player.visibility = stepIndex === 1 ? 0.92 : 0.72;
    this.player.pulseCooldown = 0;
    this.camX = 0;
    this.camY = 0;

    if (stepIndex === 2) {
      // Harmless tutorial enemy facing RIGHT (+X) so player spawns behind or left of cone
      this.player.x = -105;
      this.player.y = 120;
      const e = activateEnemy(this.enemies, EnemyType.SEEKER, 95, 25, 111, true);
      if (e) {
        e.angle = 0; // facing right away from player
        e.targetAngle = 0;
        e.isTutorialDummy = true;
        e.detectionRange = 240;
        e.fov = Math.PI * 0.56;
      }
    } else if (stepIndex === 3) {
      // Harmless stealth execution practice target facing RIGHT
      this.player.x = -95;
      this.player.y = 20;
      const e = activateEnemy(this.enemies, EnemyType.SEEKER, 65, 20, 222, true);
      if (e) {
        e.angle = 0;
        e.targetAngle = 0;
        e.isTutorialDummy = true;
        e.detectionRange = 210;
        e.fov = Math.PI * 0.54;
      }
    } else if (stepIndex === 4) {
      // Harmless Pulse demonstration targets inside 250u radius (SUSPICIOUS so eligible for destruction!)
      const e1 = activateEnemy(this.enemies, EnemyType.SEEKER, 125, -45, 333, true);
      if (e1) {
        e1.state = EnemyState.SUSPICIOUS;
        e1.alertLevel = 0.5;
        e1.angle = Math.PI;
        e1.isTutorialDummy = true;
      }
      const e2 = activateEnemy(this.enemies, EnemyType.LISTENER, -135, -35, 334, true);
      if (e2) {
        e2.state = EnemyState.INVESTIGATE;
        e2.alertLevel = 0.55;
        e2.angle = 0;
        e2.isTutorialDummy = true;
      }
      // Bonus resource revealed by Pulse
      chunk.resources.push({
        id: 'tut-res-1',
        x: 210,
        y: 80,
        type: ResourceType.SIGNAL_FRAGMENT,
        collected: false,
        pulsePhase: 0.4,
        chunkKey: '0,0',
        riskTier: 0,
      });
    } else if (stepIndex === 5) {
      this.objectives = [
        {
          id: 'tut-core-1',
          kind: ObjectiveKind.SIGNAL_CORE,
          x: 130,
          y: -25,
          label: 'TUTORIAL CORE',
          completed: false,
          active: true,
          requiresCores: 0,
          pulsePhase: 0,
          rewardData: 0,
        },
        {
          id: 'tut-tx-1',
          kind: ObjectiveKind.TRANSMITTER,
          x: -170,
          y: -40,
          label: 'TRANSMITTER',
          completed: false,
          active: false,
          requiresCores: 1,
          pulsePhase: 1.2,
          rewardData: 0,
        },
      ];
    } else if (stepIndex === 6) {
      this.objectives = [
        {
          id: 'tut-beacon-1',
          kind: ObjectiveKind.LOST_BEACON,
          x: 290,
          y: -140,
          label: 'UNKNOWN SIGNAL',
          completed: false,
          active: true,
          requiresCores: 0,
          pulsePhase: 0.7,
          rewardData: 0,
        },
      ];
    } else if (stepIndex === 7) {
      // Showcase a friendly enemy + resource so palette & behavior changes visibly transform everything
      const e = activateEnemy(this.enemies, EnemyType.SEEKER, 140, -35, 777, true);
      if (e) {
        e.angle = Math.PI * 0.15;
        e.isTutorialDummy = true;
        e.specialRole = CORE_WORLDS[this.tutorialPaletteRegion].gameplay.uniqueEnemyRole;
      }
      chunk.resources.push({
        id: 'tut-res-pal',
        x: -120,
        y: -25,
        type: ResourceType.STABILITY_SHARD,
        collected: false,
        pulsePhase: 0,
        chunkKey: '0,0',
        riskTier: 0,
      });
    } else if (stepIndex === 9) {
      // Mark tutorial complete when reaching final summary step
      this.save = { ...this.save, tutorialCompleted: true };
      saveTutorialStep(0);
      saveSaveData(this.save);
      this.callbacks.onSaveChange(this.save);
    }
  }

  startNewGame(): void {
    this.audio.unlock();
    this.worldSeed = Math.floor(Math.random() * 999_999) + 1;
    this.survivalTime = 0;
    this.diff = evaluateDifficulty(0);
    this.maxDifficulty = 1;
    this.diffEvalTimer = 30;
    this.score = 0;
    this.multiplier = 1;
    this.multiplierDecayTimer = 0;
    this.distancePx = 0;
    this.chunksDiscovered = 0;
    this.enemiesEncountered = 0;
    this.enemiesDestroyed = 0;
    this.stealthKills = 0;
    this.coresCarried = 0;
    this.sessionCoresCollected = 0;
    this.sessionTransmittersActivated = 0;
    this.sessionMissionsCompleted = 0;
    this.sessionSignalDataEarned = 0;
    this.missionNumber = 0;
    this.seenEnemyIds.clear();
    this.dangerLevel = 0;
    this.isNewRecord = false;
    this.toast = null;
    this.glitchBurst = 0.25;
    this.pulseFlash = 0;
    this.shakeMag = 0;
    this.hitstopTimer = 0;
    this.spawnTimer = 1.6;
    this.hoveredEnemyId = null;
    this.nearestObjectiveId = null;

    this.chunks.clear();
    this.cachedObstacles = [];
    this.objectives = [];
    this.unknownSignals = [];
    this.unknownSignalTimer = 16;
    this.lastUnknownSignalKind = null;
    this.overdriveTimer = 0;
    this.regionBanner = null;
    this.discoveryBanner = null;
    this.regionDistanceBuffer = 0;
    this.trail = [];
    this.falseSignal.active = false;
    this.eventManager.reset();
    for (const e of this.enemies) e.active = false;
    for (const p of this.particles) p.active = false;
    for (const r of this.pulses) r.active = false;

    this.player = createInitialPlayer(this.save.upgrades);
    this.camX = 0;
    this.camY = 0;
    this.keysHeld.clear();
    this.pulseQueued = false;
    this.interactQueued = false;

    this.currentWorld = CORE_WORLDS[RegionType.QUIET_STATIC];
    this.currentRegion = this.currentWorld.baseType;
    this.fromPalette = this.currentWorld.palette;
    this.targetPalette = this.currentWorld.palette;
    this.paletteLerp = 1;
    this.transitionWave = 0;

    this.ensureChunksAroundPlayer();
    this.spawnOpeningEnemies();
    this.generateNextMission();

    this.mode = GameMode.PLAYING;
    this.callbacks.onModeChange(this.mode);
    this.pushLocalizedToast('toast_follow_radar', undefined, 'neutral', 3.4);
    this.emitHud();
  }

  private spawnOpeningEnemies(): void {
    // Richer lively opening population spread safely around the clearing
    const placements = [
      { x: 295, y: -195, type: EnemyType.SEEKER },
      { x: -340, y: -160, type: EnemyType.SEEKER },
      { x: 180, y: 310, type: EnemyType.LISTENER },
      { x: -290, y: 270, type: EnemyType.SEEKER },
      { x: 460, y: 60, type: EnemyType.SEEKER },
    ];
    for (let i = 0; i < placements.length; i++) {
      const p = placements[i];
      if (!pointInAnyObstacle(p.x, p.y, this.cachedObstacles, 28)) {
        const spawned = activateEnemy(this.enemies, p.type, p.x, p.y, this.worldSeed + i * 31 + 17, false);
        if (spawned) spawned.regionBehavior = this.currentWorld.behavior;
      }
    }
  }

  private generateNextMission(): void {
    this.missionNumber += 1;
    this.objectives = [];
    const res = createProceduralMission(
      this.missionNumber,
      this.player.x,
      this.player.y,
      this.currentRegion,
      this.save.rankIndex,
      this.getEnergyCapacity(),
      this.currentWorld
    );
    this.activeMission = res.mission;
    this.objectives = res.objectives;

    // Ensure objective coordinates aren't buried inside solid obstacles
    for (const obj of this.objectives) {
      for (let attempt = 0; attempt < 10; attempt++) {
        if (!pointInAnyObstacle(obj.x, obj.y, this.cachedObstacles, 38)) break;
        const a = Math.random() * Math.PI * 2;
        obj.x += Math.cos(a) * 65;
        obj.y += Math.sin(a) * 65;
      }
    }

    if (res.spawnElite) {
      let sx = res.spawnElite.x;
      let sy = res.spawnElite.y;
      for (let attempt = 0; attempt < 10; attempt++) {
        if (!pointInAnyObstacle(sx, sy, this.cachedObstacles, 34)) break;
        const a = Math.random() * Math.PI * 2;
        sx += Math.cos(a) * 65;
        sy += Math.sin(a) * 65;
      }
      activateEnemy(this.enemies, EnemyType.SEEKER, sx, sy, this.worldSeed + this.missionNumber * 97, false, true);
    }
  }

  pauseGame(): void {
    if (this.mode !== GameMode.PLAYING) return;
    this.persistActiveSession();
    this.mode = GameMode.PAUSED;
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.callbacks.onModeChange(this.mode);
    this.emitHud();
  }

  resumeGame(): void {
    if (this.mode !== GameMode.PAUSED) return;
    this.audio.unlock();
    this.mode = GameMode.PLAYING;
    this.lastTimestamp = performance.now();
    this.callbacks.onModeChange(this.mode);
    this.emitHud();
  }

  returnToMenu(): void {
    if (this.mode === GameMode.PLAYING || this.mode === GameMode.PAUSED) {
      this.persistActiveSession();
    }
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.mode = GameMode.TITLE;
    this.setupTitleScene();
    this.callbacks.onModeChange(this.mode);
    this.emitHud();
  }

  private setupTitleScene(): void {
    this.chunks.clear();
    this.cachedObstacles = [];
    this.objectives = [];
    this.unknownSignals = [];
    this.regionBanner = null;
    this.discoveryBanner = null;
    this.trail = [];
    this.falseSignal.active = false;
    this.currentWorld = CORE_WORLDS[RegionType.QUIET_STATIC];
    this.fromPalette = this.currentWorld.palette;
    this.targetPalette = this.currentWorld.palette;
    this.paletteLerp = 1;
    this.transitionWave = 0;
    for (const e of this.enemies) e.active = false;
    for (const p of this.particles) p.active = false;
    for (const r of this.pulses) r.active = false;

    this.player = createInitialPlayer(this.save.upgrades);
    this.player.x = 180;
    this.player.y = 40;
    this.player.visibility = 0.72;
    this.camX = 0;
    this.camY = 0;
    this.dangerLevel = 0;
    this.glitchBurst = 0;
    this.pulseFlash = 0;

    for (let cx = -1; cx <= 1; cx++) {
      for (let cy = -1; cy <= 1; cy++) {
        this.chunks.set(
          chunkKey(cx, cy),
          generateChunk(4049, cx, cy, evaluateDifficulty(90))
        );
      }
    }
    this.rebuildObstacleCache();

    activateEnemy(this.enemies, EnemyType.WATCHER, 320, -140, 77, true);
    activateEnemy(this.enemies, EnemyType.SEEKER, -290, 190, 91, true);
  }

  private screenToWorld(clientX: number, clientY: number): { x: number; y: number } {
    const rect = this.canvas.getBoundingClientRect();
    const sx = clientX - rect.left;
    const sy = clientY - rect.top;
    return {
      x: this.camX - this.width * 0.5 + this.shakeX + sx,
      y: this.camY - this.height * 0.5 + this.shakeY + sy,
    };
  }

  private findEnemyAtWorld(wx: number, wy: number, hitRadius = 38): Enemy | null {
    let best: Enemy | null = null;
    let bestD = hitRadius;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const d = dist(wx, wy, e.x, e.y);
      if (d < bestD) {
        bestD = d;
        best = e;
      }
    }
    return best;
  }

  private handlePointerMove(e: PointerEvent): void {
    if ((this.mode !== GameMode.PLAYING && this.mode !== GameMode.TUTORIAL) || this.overlayOpen) {
      this.hoveredEnemyId = null;
      return;
    }
    const w = this.screenToWorld(e.clientX, e.clientY);
    const enemy = this.findEnemyAtWorld(w.x, w.y, 40);
    this.hoveredEnemyId = enemy && enemy.stealthValid ? enemy.id : null;
  }

  private handlePointerDown(e: PointerEvent): void {
    this.audio.unlock();
    if ((this.mode !== GameMode.PLAYING && this.mode !== GameMode.TUTORIAL) || this.overlayOpen) {
      return;
    }

    // Right click cancels target selection / automatic approach
    if (e.button === 2) {
      if (this.player.executeTargetId !== null) {
        this.player.executeTargetId = null;
        this.pushLocalizedToast('toast_approach_canceled', undefined, 'neutral', 1.2);
      }
      return;
    }

    if (e.button !== 0) return;

    const w = this.screenToWorld(e.clientX, e.clientY);
    const enemy = this.findEnemyAtWorld(w.x, w.y, 44);
    if (!enemy) return;

    if (
      isStealthExecutionValid(
        this.player,
        enemy,
        this.cachedObstacles,
        this.save.upgrades.stealthMastery
      )
    ) {
      this.player.executeTargetId = enemy.id;
      this.pushLocalizedToast('toast_stealth_locked', undefined, 'neutral', 1.4);
    } else if (enemy.state === EnemyState.CHASE || enemy.state === EnemyState.DETECT) {
      this.pushLocalizedToast('toast_target_alerted', undefined, 'warning', 1.4);
    } else {
      this.pushLocalizedToast('toast_approach_behind', undefined, 'warning', 1.4);
    }
  }

  private handleContextMenu(e: MouseEvent): void {
    e.preventDefault();
  }

  private handleResize(): void {
    const parent = this.canvas.parentElement;
    const rect = parent
      ? parent.getBoundingClientRect()
      : { width: window.innerWidth, height: window.innerHeight };
    this.width = Math.max(320, Math.floor(rect.width));
    this.height = Math.max(320, Math.floor(rect.height));
    this.dpr = Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    const code = e.code;
    if (
      code === 'ArrowUp' ||
      code === 'ArrowDown' ||
      code === 'ArrowLeft' ||
      code === 'ArrowRight' ||
      code === 'Space'
    ) {
      e.preventDefault();
    }

    if (e.repeat) return;
    this.audio.unlock();

    if (code === 'Escape' || code === 'KeyP') {
      if (this.overlayOpen) return;
      if (this.mode === GameMode.PLAYING) this.pauseGame();
      else if (this.mode === GameMode.PAUSED) this.resumeGame();
      return;
    }

    if (this.overlayOpen) return;

    if (code === 'Space' && (this.mode === GameMode.PLAYING || this.mode === GameMode.TUTORIAL)) {
      this.pulseQueued = true;
      return;
    }

    if (code === 'KeyE' && (this.mode === GameMode.PLAYING || this.mode === GameMode.TUTORIAL)) {
      this.interactQueued = true;
      return;
    }

    if (code === 'KeyM') {
      this.toggleMute();
      return;
    }

    this.keysHeld.add(code);
    // Manual movement cancels any automatic stealth approach
    if (
      this.player.executeTargetId !== null &&
      (code === 'KeyW' ||
        code === 'KeyA' ||
        code === 'KeyS' ||
        code === 'KeyD' ||
        code === 'ArrowUp' ||
        code === 'ArrowDown' ||
        code === 'ArrowLeft' ||
        code === 'ArrowRight')
    ) {
      this.player.executeTargetId = null;
    }
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keysHeld.delete(e.code);
  }

  private handleBlur(): void {
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    if (this.mode === GameMode.PLAYING) {
      this.pauseGame();
    }
  }

  private pushToast(text: string, tone: HudToast['tone'] = 'neutral', ttl = 2.6): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, text, tone, ttl };
  }

  private pushLocalizedToast(
    key: TranslationKey,
    vars?: Record<string, string | number>,
    tone: HudToast['tone'] = 'neutral',
    ttl = 2.6
  ): void {
    this.toastSeq += 1;
    this.toast = { id: this.toastSeq, text: t(this.language, key, vars), key, vars, tone, ttl };
  }

  private awardSignalData(amount: number, xpAmount = amount): void {
    const gain = Math.max(1, Math.round(amount));
    this.sessionSignalDataEarned += gain;
    let nextXp = this.save.rankProgress + xpAmount;
    let nextRank = this.save.rankIndex;
    while (nextXp >= getXpForNextRank(nextRank)) {
      nextXp -= getXpForNextRank(nextRank);
      nextRank += 1;
      this.pushLocalizedToast(
        'toast_promoted',
        { rank: getRankTitle(nextRank), rankIndex: nextRank },
        'neutral',
        3.0
      );
    }
    this.save = {
      ...this.save,
      signalData: this.save.signalData + gain,
      rankIndex: nextRank,
      rankProgress: nextXp,
    };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
  }

  private getActivePalette(): WorldPalette {
    if (this.paletteLerp >= 1) return this.targetPalette;
    // Smooth cubic ease-in-out for cinematic colorized static transitions
    const t = this.paletteLerp;
    const ease = t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    return lerpPalette(this.fromPalette, this.targetPalette, ease);
  }

  private ensureRegionRecord(world: FrequencyWorldSpec): boolean {
    if (this.save.regionRecords[world.id]) return false;
    const nextRecords = {
      ...this.save.regionRecords,
      [world.id]: createInitialRegionRecord(world),
    };
    const nextDiscovered = this.save.discoveredRegions.includes(world.baseType)
      ? this.save.discoveredRegions
      : [...this.save.discoveredRegions, world.baseType];
    this.save = {
      ...this.save,
      regionRecords: nextRecords,
      discoveredRegions: nextDiscovered,
    };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    return true;
  }

  private addRegionStat(
    worldId: string,
    delta: Partial<{ distance: number; cores: number; missions: number; events: number; elites: number }>
  ): void {
    const rec = this.save.regionRecords[worldId];
    if (!rec) return;
    const nextRec = {
      ...rec,
      distance: rec.distance + (delta.distance ?? 0),
      cores: rec.cores + (delta.cores ?? 0),
      missions: rec.missions + (delta.missions ?? 0),
      events: rec.events + (delta.events ?? 0),
      elites: rec.elites + (delta.elites ?? 0),
    };
    this.save = {
      ...this.save,
      regionRecords: {
        ...this.save.regionRecords,
        [worldId]: nextRec,
      },
    };
  }

  private transitionToWorld(world: FrequencyWorldSpec, showBanner = true): void {
    this.fromPalette = this.getActivePalette();
    this.targetPalette = world.palette;
    this.paletteLerp = 0;
    this.transitionWave = 0.008;
    this.currentWorld = world;
    this.currentRegion = world.baseType;

    const isNew = this.ensureRegionRecord(world);
    if (isNew) {
      const bonus = world.isProcedural ? 40 : 25;
      this.awardSignalData(bonus, bonus);
      this.audio.playDiscovery();
    }

    if (showBanner) {
      this.regionBannerSeq += 1;
      this.regionBanner = {
        id: this.regionBannerSeq,
        worldId: world.id,
        name: world.name,
        description: world.description,
        quote: world.quote,
        accent: world.palette.uiAccent,
        isNew,
        ttl: 4.4,
        maxTtl: 4.4,
      };
    }
  }

  private showDiscoveryBanner(
    kicker: string,
    title: string,
    subtitle: string,
    accent: string,
    extra?: Pick<DiscoveryBanner, 'kind' | 'loreText' | 'regionId' | 'regionName'>
  ): void {
    this.discoveryBannerSeq += 1;
    this.discoveryBanner = {
      id: this.discoveryBannerSeq,
      kicker,
      title,
      subtitle,
      accent,
      ttl: 4.0,
      maxTtl: 4.0,
      ...extra,
    };
  }

  private updateTransitionAndBanners(dt: number): void {
    if (this.paletteLerp < 1) {
      this.paletteLerp = Math.min(1, this.paletteLerp + dt / 2.6);
    }
    if (this.transitionWave > 0) {
      this.transitionWave += dt * 0.85;
      if (this.transitionWave >= 1) this.transitionWave = 0;
    }
    if (this.regionBanner) {
      this.regionBanner.ttl -= dt;
      if (this.regionBanner.ttl <= 0) this.regionBanner = null;
    }
    if (this.discoveryBanner) {
      this.discoveryBanner.ttl -= dt;
      if (this.discoveryBanner.ttl <= 0) this.discoveryBanner = null;
    }
    if (this.overdriveTimer > 0) {
      this.overdriveTimer = Math.max(0, this.overdriveTimer - dt);
    }
  }

  private updateUnknownSignals(dt: number): void {
    const activeCount = this.unknownSignals.filter((u) => !u.discovered).length;
    if (activeCount < 2) {
      this.unknownSignalTimer -= dt;
      if (this.unknownSignalTimer <= 0) {
        this.unknownSignalTimer = 24 + Math.random() * 18;
        const spawned = spawnUnknownSignal(
          this.player.x,
          this.player.y,
          this.cachedObstacles,
          this.unknownSignals,
          this.lastUnknownSignalKind,
          this.simTime
        );
        if (spawned) {
          this.lastUnknownSignalKind = spawned.kind;
          this.unknownSignals.push(spawned);
          this.audio.playUnknownSignal();
          this.pushLocalizedToast('toast_unknown_signal_detected', undefined, 'neutral', 3.4);
          this.glitchBurst = Math.max(this.glitchBurst, 0.2);
        }
      }
    }

    // Update proximity intensity, distortion feedback, and arrival discovery
    for (let i = this.unknownSignals.length - 1; i >= 0; i--) {
      const us = this.unknownSignals[i];
      if (us.discovered) {
        this.unknownSignals.splice(i, 1);
        continue;
      }
      const d = dist(this.player.x, this.player.y, us.x, us.y);
      us.intensity = clamp(1 - d / 920, 0.12, 1);

      if (d > 2400) {
        // Too far behind — retire old signal gracefully
        this.unknownSignals.splice(i, 1);
        continue;
      }
      if (d < 260) {
        this.glitchBurst = Math.max(this.glitchBurst, us.intensity * 0.12);
      }
      if (d <= 62) {
        this.resolveUnknownSignal(us);
      }
    }
  }

  private resolveUnknownSignal(us: UnknownSignal): void {
    us.discovered = true;
    this.audio.playDiscovery();
    this.pulseFlash = Math.max(this.pulseFlash, 0.55);
    this.shakeMag = Math.max(this.shakeMag, 6);
    spawnPulseRing(this.pulses, us.x, us.y, 210, 310, true, 'white');
    spawnBurst(this.particles, us.x, us.y, 44, 60, 240, 2, 4.2, 0.35, 0.85, false);

    this.save = {
      ...this.save,
      totalUnknownSignals: this.save.totalUnknownSignals + 1,
    };
    this.score += 320 * this.multiplier;
    this.bumpMultiplier(0.35);

    switch (us.kind) {
      case UnknownSignalKind.RARE_ENERGY_CORE: {
        this.awardSignalData(65, 60);
        this.player.stabilityTimer = Math.max(this.player.stabilityTimer, 10);
        this.addRegionStat(this.currentWorld.id, { cores: 1 });
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
      case UnknownSignalKind.HIDDEN_REGION: {
        // Jump frequency palette to a procedurally generated secret world
        const rx = 5 + Math.floor(Math.random() * 14);
        const ry = 5 + Math.floor(Math.random() * 14);
        const hiddenWorld = getFrequencyWorldForChunk(this.worldSeed + 419, rx * 3, ry * 3);
        this.transitionToWorld(hiddenWorld, false);
        const meta = getDiscoveryMeta(us.kind, { regionName: hiddenWorld.name });
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, hiddenWorld.palette.uiAccent, {
          kind: us.kind,
          regionId: hiddenWorld.id,
          regionName: hiddenWorld.name,
        });
        break;
      }
      case UnknownSignalKind.ELITE_ENEMY: {
        const ang = Math.random() * Math.PI * 2;
        const ex = us.x + Math.cos(ang) * 140;
        const ey = us.y + Math.sin(ang) * 140;
        const elite = activateEnemy(
          this.enemies,
          EnemyType.SEEKER,
          ex,
          ey,
          this.worldSeed + Math.floor(this.simTime * 100),
          false,
          true
        );
        if (elite) elite.regionBehavior = this.currentWorld.behavior;
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
      case UnknownSignalKind.LOST_TRANSMISSION: {
        const remaining = LORE_FRAGMENTS.filter((f) => !this.save.loreFragments.includes(f));
        const lore =
          remaining.length > 0
            ? remaining[Math.floor(Math.random() * remaining.length)]
            : LORE_FRAGMENTS[Math.floor(Math.random() * LORE_FRAGMENTS.length)];
        if (!this.save.loreFragments.includes(lore)) {
          this.save = {
            ...this.save,
            loreFragments: [...this.save.loreFragments, lore],
          };
        }
        this.awardSignalData(35, 40);
        const meta = getDiscoveryMeta(us.kind, { loreText: lore });
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, {
          kind: us.kind,
          loreText: lore,
        });
        break;
      }
      case UnknownSignalKind.NEW_ABILITY: {
        this.overdriveTimer = 14;
        this.player.pulseCooldown = 0;
        this.player.stabilityTimer = Math.max(this.player.stabilityTimer, 14);
        this.player.shieldCharges = Math.min(2, this.player.shieldCharges + 1);
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
      case UnknownSignalKind.ABANDONED_TRANSMITTER: {
        this.awardSignalData(50, 50);
        this.sessionTransmittersActivated += 1;
        spawnPulseRing(this.pulses, us.x, us.y, 340, 400, true, 'white');
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
      case UnknownSignalKind.STATIC_ANOMALY: {
        this.awardSignalData(40, 35);
        this.glitchBurst = 0.65;
        this.player.pulseCooldown = Math.max(0, this.player.pulseCooldown - 6);
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
      case UnknownSignalKind.SECRET_CACHE: {
        this.awardSignalData(45, 40);
        this.player.shieldCharges = Math.min(2, this.player.shieldCharges + 1);
        this.player.stabilityTimer = Math.max(this.player.stabilityTimer, 12);
        this.player.pulseCooldown = 0;
        const meta = getDiscoveryMeta(us.kind);
        this.showDiscoveryBanner(meta.kicker, meta.title, meta.subtitle, meta.accent, { kind: us.kind });
        break;
      }
    }

    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
  }

  private step(dt: number): void {
    this.lastDt = dt;
    this.simTime += dt;

    if (this.mode === GameMode.TITLE) {
      this.updateTitleScene(dt);
      this.renderFrame();
      this.audio.updateDynamic(0.05, 0, 0, true);
      return;
    }

    if (this.mode === GameMode.PAUSED || this.mode === GameMode.GAME_OVER) {
      this.glitchBurst = Math.max(0, this.glitchBurst - dt * 1.4);
      this.pulseFlash = Math.max(0, this.pulseFlash - dt * 2.0);
      this.updateShake(dt);
      this.renderFrame();
      this.audio.updateDynamic(0, 0, 0, true);
      return;
    }

    if (this.hitstopTimer > 0) {
      this.hitstopTimer -= dt;
      this.updateShake(dt);
      this.renderFrame();
      return;
    }

    if (this.mode === GameMode.TUTORIAL) {
      this.updateTutorial(dt);
      this.renderFrame();
      this.audio.updateDynamic(this.dangerLevel * 0.4, this.player.moving ? this.player.visibility : 0, 0, false);
      this.hudEmitTimer += dt;
      if (this.hudEmitTimer >= 0.08) {
        this.hudEmitTimer = 0;
        this.emitHud();
      }
      return;
    }

    this.updateGameplay(dt);
    this.renderFrame();

    this.hudEmitTimer += dt;
    if (this.hudEmitTimer >= 0.08) {
      this.hudEmitTimer = 0;
      this.emitHud();
    }
  }

  private updateTitleScene(dt: number): void {
    this.camX = Math.sin(this.simTime * 0.14) * 65;
    this.camY = Math.cos(this.simTime * 0.11) * 40;

    this.titlePhaseTimer -= dt;
    if (this.titlePhaseTimer <= 0) {
      this.titleShowPlayer = !this.titleShowPlayer;
      this.titlePhaseTimer = this.titleShowPlayer ? 4.4 : 2.8;
      if (this.titleShowPlayer) {
        this.titleTargetX = 140 + Math.random() * 190;
        this.titleTargetY = -80 + Math.random() * 180;
      }
    }

    if (this.titleShowPlayer) {
      const dx = this.titleTargetX - this.player.x;
      const dy = this.titleTargetY - this.player.y;
      const d = Math.hypot(dx, dy);
      if (d > 8) {
        this.player.x += (dx / d) * 48 * dt;
        this.player.y += (dy / d) * 48 * dt;
        this.player.facingAngle = Math.atan2(dy, dx);
        this.player.moving = true;
        this.player.stepPhase += dt * 6.5;
        this.player.visibility = lerp(this.player.visibility, 0.92, dt * 1.6);
      } else {
        this.player.moving = false;
        this.player.visibility = lerp(this.player.visibility, 0.22, dt * 1.2);
      }
    } else {
      this.player.moving = false;
      this.player.visibility = lerp(this.player.visibility, 0.04, dt * 1.8);
    }

    for (const e of this.enemies) {
      if (!e.active) continue;
      if (e.type === EnemyType.WATCHER) {
        e.angle += dt * 0.36;
      } else {
        e.angle += dt * 0.25;
        e.x = -260 + Math.cos(this.simTime * 0.25) * 90;
        e.y = 140 + Math.sin(this.simTime * 0.2) * 80;
      }
    }

    this.updateParticles(dt);
    this.updatePulses(dt);
  }

  private updateTutorial(dt: number): void {
    this.glitchBurst = Math.max(0, this.glitchBurst - dt * 1.8);
    this.pulseFlash = Math.max(0, this.pulseFlash - dt * 2.1);
    this.updateTransitionAndBanners(dt);
    this.tutorialDemoPhase += dt;

    if (this.toast) {
      this.toast.ttl -= dt;
      if (this.toast.ttl <= 0) this.toast = null;
    }

    const prevX = this.player.x;
    const prevY = this.player.y;
    this.updatePlayer(dt);
    const stepMoved = Math.hypot(this.player.x - prevX, this.player.y - prevY);
    this.tutorialMovedPx += stepMoved;

    // Gentle camera dead-zone follow inside the safe tutorial arena
    const deadX = Math.min(115, this.width * 0.14);
    const deadY = Math.min(72, this.height * 0.13);
    const ox = this.player.x - this.camX;
    const oy = this.player.y - this.camY;
    let tx = this.camX;
    let ty = this.camY;
    if (ox > deadX) tx = this.player.x - deadX;
    else if (ox < -deadX) tx = this.player.x + deadX;
    if (oy > deadY) ty = this.player.y - deadY;
    else if (oy < -deadY) ty = this.player.y + deadY;
    this.camX = lerp(this.camX, tx, Math.min(1, dt * 5));
    this.camY = lerp(this.camY, ty, Math.min(1, dt * 5));

    // Step 1: Move around safe clearing
    if (this.tutorialStep === 0 && !this.tutorialActionDone) {
      this.tutorialActionProgress = clamp(this.tutorialMovedPx / 120, 0, 1);
      if (this.tutorialMovedPx >= 120) {
        this.tutorialActionDone = true;
        this.tutorialActionLabel = 'Movement verified';
        this.audio.playPickup();
      }
    }

    // Step 2: Real two-stage Static Camouflage — hide fully, then move again to emerge
    if (this.tutorialStep === 1 && !this.tutorialActionDone) {
      if (this.tutorialSubStage === 0) {
        if (isPlayerHidden(this.player)) {
          this.tutorialHiddenTimer += dt;
          this.tutorialActionProgress = clamp(this.tutorialHiddenTimer / 0.55, 0, 0.55);
          if (this.tutorialHiddenTimer >= 0.55) {
            this.tutorialSubStage = 1;
            this.tutorialMovedPx = 0;
            this.tutorialActionLabel = 'Hidden! Now move to reappear';
            this.audio.playPickup();
          }
        } else {
          this.tutorialHiddenTimer = Math.max(0, this.tutorialHiddenTimer - dt * 0.5);
          this.tutorialActionProgress = clamp((1 - this.player.visibility) * 0.45, 0, 0.45);
        }
      } else {
        // Stage 2: player must move again and become visible
        this.tutorialActionProgress = clamp(0.55 + (this.tutorialMovedPx / 75) * 0.45, 0.55, 1);
        if (this.tutorialMovedPx >= 75 && !isPlayerHidden(this.player)) {
          this.tutorialActionDone = true;
          this.tutorialActionProgress = 1;
          this.tutorialActionLabel = 'Static camouflage active';
          this.audio.playPickup();
        }
      }
    }

    // Update harmless tutorial enemies with REAL directional vision AI
    let tutorialAlert = false;
    const tutWorldCfg = CORE_WORLDS[this.tutorialPaletteRegion].gameplay;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;

      if (this.tutorialStep === 2) {
        if (this.tutorialSubStage === 0) {
          // Gentle slow sweep so player can observe safe rear passage vs forward cone
          e.angle += Math.sin(this.tutorialDemoPhase * 0.65) * 0.22 * dt;
        } else if (!this.tutorialActionDone) {
          // Stage 2: enemy slowly turns toward player to demonstrate real directional detection!
          const toPlayer = Math.atan2(this.player.y - e.y, this.player.x - e.x);
          const diffAng = Math.atan2(Math.sin(toPlayer - e.angle), Math.cos(toPlayer - e.angle));
          e.angle += Math.sign(diffAng) * Math.min(Math.abs(diffAng), 1.35 * dt);
          if (Math.abs(diffAng) < 0.35 || e.alertLevel > 0.25) {
            this.tutorialActionDone = true;
            this.tutorialActionProgress = 1;
            this.tutorialActionLabel = 'Safely inside rear blind spot';
            this.audio.playPickup();
          }
        }
      }

      updateEnemyAI(e, {
        dt,
        time: this.simTime,
        player: this.player,
        obstacles: this.cachedObstacles,
        diff: evaluateDifficulty(0),
        falseSignal: null,
        silenceWindowActive: false,
        stormActive: false,
        blackoutActive: false,
        onAlert: () => {},
        onEscape: () => {},
        onPulseAlert: (px, py, rad, col) => spawnPulseRing(this.pulses, px, py, rad, 240, false, col),
        onDisrupt: () => {},
        regionConfig: this.tutorialStep === 7 ? tutWorldCfg : undefined,
      });

      e.stealthValid = isStealthExecutionValid(
        this.player,
        e,
        this.cachedObstacles,
        this.save.upgrades.stealthMastery
      );

      if (e.state === EnemyState.DETECT || e.alertLevel > 0.65) {
        tutorialAlert = true;
        this.tutorialEnemySawPlayer = true;
      }

      // Step 3: Stage 1 = move safely behind the enemy's blind spot while actively moving
      if (this.tutorialStep === 2 && !this.tutorialActionDone && this.tutorialSubStage === 0) {
        const d = dist(this.player.x, this.player.y, e.x, e.y);
        if (e.stealthValid && d < 185 && e.alertLevel < 0.2) {
          this.tutorialSubStage = 1;
          this.tutorialActionProgress = 0.6;
          this.tutorialActionLabel = 'Blind spot verified — watching enemy turn';
          this.audio.playPickup();
        }
      }
    }
    this.dangerLevel = lerp(this.dangerLevel, tutorialAlert ? 0.65 : 0, Math.min(1, dt * 5));

    // Step 5: Noise Pulse (requires actually clearing a tutorial target!)
    if (this.pulseQueued) {
      this.pulseQueued = false;
      const beforeActive = this.enemies.filter((e) => e.active).length;
      this.tryActivateNoisePulse(true);
      const afterActive = this.enemies.filter((e) => e.active).length;
      if (this.tutorialStep === 4) {
        if (afterActive < beforeActive || beforeActive === 0) {
          this.tutorialActionDone = true;
          this.tutorialActionProgress = 1;
          this.tutorialActionLabel = 'Noise Pulse activated';
        } else {
          this.tutorialActionProgress = 0.35;
          this.tutorialActionLabel = 'Move closer to the targets & pulse again';
          this.player.pulseCooldown = Math.min(this.player.pulseCooldown, 0.8);
        }
      }
    }

    // Step 6 & 7: Objectives & Radar signal
    this.updateObjectives();
    if (this.interactQueued) {
      this.interactQueued = false;
      if (this.tutorialStep === 5 && this.nearestObjectiveId === 'tut-core-1') {
        const obj = this.objectives.find((o) => o.id === 'tut-core-1');
        if (obj && !obj.completed) {
          obj.completed = true;
          this.tutorialActionDone = true;
          this.tutorialActionProgress = 1;
          this.tutorialActionLabel = 'Tutorial Signal Core collected';
          const tx = this.objectives.find((o) => o.id === 'tut-tx-1');
          if (tx) tx.active = true;
          this.audio.playPickup();
          spawnBurst(this.particles, obj.x, obj.y, 28, 50, 180, 2, 4, 0.3, 0.65, false);
        }
      } else if (this.tutorialStep === 6 && this.nearestObjectiveId === 'tut-beacon-1') {
        const obj = this.objectives.find((o) => o.id === 'tut-beacon-1');
        if (obj) obj.completed = true;
        this.tutorialActionDone = true;
        this.tutorialActionProgress = 1;
        this.tutorialActionLabel = 'Unknown Signal located';
        this.audio.playPickup();
      }
    }

    if (this.tutorialStep === 6 && !this.tutorialActionDone) {
      const beacon = this.objectives.find((o) => o.id === 'tut-beacon-1');
      if (beacon) {
        const d = dist(this.player.x, this.player.y, beacon.x, beacon.y);
        this.tutorialActionProgress = clamp(1 - d / 340, 0, 1);
        if (d < 95) {
          this.tutorialActionDone = true;
          this.tutorialActionProgress = 1;
          this.tutorialActionLabel = 'Unknown Signal located';
          this.audio.playPickup();
        }
      }
    }

    this.checkResources();
    this.updateParticles(dt);
    this.updatePulses(dt);
    this.updateTrail(dt);
    this.updateShake(dt);
  }

  private updateGameplay(dt: number): void {
    this.survivalTime += dt;
    this.autoSaveTimer += dt;
    if (this.autoSaveTimer >= 8) {
      this.autoSaveTimer = 0;
      this.persistActiveSession();
    }
    this.glitchBurst = Math.max(0, this.glitchBurst - dt * 1.8);
    this.pulseFlash = Math.max(0, this.pulseFlash - dt * 2.1);
    this.updateTransitionAndBanners(dt);
    this.updateUnknownSignals(dt);

    if (this.toast) {
      this.toast.ttl -= dt;
      if (this.toast.ttl <= 0) this.toast = null;
    }

    this.diffEvalTimer -= dt;
    if (this.diffEvalTimer <= 0) {
      this.diffEvalTimer = 30;
      this.diff = evaluateDifficulty(this.survivalTime);
      this.maxDifficulty = Math.max(this.maxDifficulty, this.diff.score);
      this.pushLocalizedToast('toast_interference_rising', { d: this.diff.score.toFixed(1) }, 'warning', 2.2);
    } else {
      this.diff.score = 1 + Math.pow(this.survivalTime / 60, 0.85);
      this.maxDifficulty = Math.max(this.maxDifficulty, this.diff.score);
    }

    this.score += (8 + this.diff.score * 3.5) * this.multiplier * dt;
    if (this.score > this.save.bestScore && !this.isNewRecord && this.save.bestScore > 0) {
      this.isNewRecord = true;
      this.pushLocalizedToast('toast_new_record', undefined, 'neutral', 2.6);
    }
    if (this.multiplier > 1) {
      this.multiplierDecayTimer -= dt;
      if (this.multiplierDecayTimer <= 0) {
        this.multiplier = Math.max(1, Number((this.multiplier - 0.25).toFixed(2)));
        this.multiplierDecayTimer = 4.5;
      }
    }

    this.eventManager.update(
      dt,
      this.survivalTime,
      this.diff,
      (evt) => this.handleEventStart(evt),
      (evt) => {
        this.audio.playEventAlert();
        this.pushLocalizedToast(
          'toast_event_incoming',
          { label: evt.label, eventType: evt.type },
          'warning',
          evt.warningDuration
        );
      },
      (evt) => {
        this.score += 120 * this.multiplier;
        this.bumpMultiplier(0.25);
        this.pushLocalizedToast(
          'toast_event_survived',
          { label: evt.label, eventType: evt.type },
          'neutral',
          2.0
        );
      }
    );

    const activeEvt = this.eventManager.activeEvent;
    const stormActive = activeEvt?.type === EventType.STATIC_STORM && activeEvt.phase === 'active';
    const blackoutActive =
      activeEvt?.type === EventType.SIGNAL_BLACKOUT && activeEvt.phase === 'active';
    const silenceWindowActive =
      activeEvt?.type === EventType.SILENCE_WINDOW && activeEvt.phase === 'active';

    updateMovingObstacles(this.chunks.values(), this.simTime);
    this.updatePlayer(dt);
    this.ensureChunksAroundPlayer();

    for (const chunk of this.chunks.values()) {
      if (chunk.genAlpha < 1) {
        chunk.genAlpha = Math.min(1, chunk.genAlpha + dt * 1.15);
      }
      for (let i = chunk.distortionZones.length - 1; i >= 0; i--) {
        const dz = chunk.distortionZones[i];
        if (dz.temporary) {
          dz.life -= dt;
          if (dz.life <= 0) chunk.distortionZones.splice(i, 1);
        }
      }
    }

    if (this.falseSignal.active) {
      this.falseSignal.life -= dt;
      this.falseSignal.pulseTimer -= dt;
      if (this.falseSignal.pulseTimer <= 0) {
        this.falseSignal.pulseTimer = 1.6;
        spawnPulseRing(this.pulses, this.falseSignal.x, this.falseSignal.y, 180, 210, false, 'white');
        alertEnemiesToDisturbance(this.enemies, this.falseSignal.x, this.falseSignal.y, 440, 'false_signal');
      }
      if (this.falseSignal.life <= 0) this.falseSignal.active = false;
    }

    if (this.pulseQueued) {
      this.pulseQueued = false;
      this.tryActivateNoisePulse();
    }

    // Track nearest objective & handle E interact
    this.updateObjectives();
    if (this.interactQueued) {
      this.interactQueued = false;
      this.tryInteractWithObjective();
    }

    this.checkResources();
    this.updateAntiCamping(dt);
    this.updateEnemySpawning(dt);

    let maxDanger = 0;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;

      const d = dist(e.x, e.y, this.player.x, this.player.y);
      if (d < 460 && !this.seenEnemyIds.has(e.id)) {
        this.seenEnemyIds.add(e.id);
        this.enemiesEncountered++;
      }

      const res = updateEnemyAI(e, {
        dt,
        time: this.simTime,
        player: this.player,
        obstacles: this.cachedObstacles,
        diff: this.diff,
        falseSignal: this.falseSignal,
        silenceWindowActive,
        stormActive,
        blackoutActive,
        onAlert: (enemy, reason) => {
          if (d < 540) {
            this.audio.playAlert(reason);
            if (reason === 'glitch') {
              this.glitchBurst = Math.max(this.glitchBurst, 0.35);
            }
          }
          if (enemy.type === EnemyType.WATCHER) {
            alertEnemiesToDisturbance(this.enemies, this.player.x, this.player.y, 500, 'watcher');
            this.pushLocalizedToast('toast_watcher_locked', undefined, 'danger', 1.8);
          }
        },
        onEscape: () => {
          this.score += 180 * this.multiplier;
          this.bumpMultiplier(0.25);
          this.audio.playEscape();
          this.pushLocalizedToast(
            'toast_signal_evaded',
            { pts: Math.round(180 * this.multiplier) },
            'neutral',
            2.0
          );
        },
        onPulseAlert: (px, py, rad, color) => {
          spawnPulseRing(this.pulses, px, py, rad, 340, false, color);
        },
        onFreezePlayer: (dur, factor) => {
          if (this.player.stabilityTimer <= 0) {
            this.player.slowTimer = Math.max(this.player.slowTimer, dur);
            this.player.slowFactor = Math.min(this.player.slowFactor, factor);
            this.pushLocalizedToast('toast_frozen_wave', undefined, 'warning', 1.8);
          }
        },
        regionConfig: this.currentWorld.gameplay,
        onDisrupt: (amt) => {
          const stabilityRes = Math.max(0.25, 1 - this.save.upgrades.particleStability * 0.15);
          if (this.player.stabilityTimer <= 0) {
            this.player.glitchDisrupted = clamp(
              this.player.glitchDisrupted + amt * stabilityRes,
              0,
              1
            );
            this.player.visibility = clamp(
              this.player.visibility + amt * 0.6 * stabilityRes,
              0,
              1
            );
          }
        },
      });

      // Update stealth execution validity flag for crisp visual white highlight
      e.stealthValid = isStealthExecutionValid(
        this.player,
        e,
        this.cachedObstacles,
        this.save.upgrades.stealthMastery
      );

      const localDanger =
        e.state === EnemyState.CHASE
          ? 1
          : e.state === EnemyState.DETECT
            ? 0.85
            : e.alertLevel * clamp(1 - d / 520, 0, 1);
      const proxDanger = clamp((1 - d / 280) * 0.5, 0, 0.5);
      maxDanger = Math.max(maxDanger, localDanger, proxDanger);

      if (res.caughtPlayer && !isPlayerHidden(this.player)) {
        if (this.player.shieldCharges > 0) {
          this.player.shieldCharges -= 1;
          this.player.invulnTimer = 2.0;
          this.hitstopTimer = 0.065;
          this.shakeMag = 14;
          this.glitchBurst = 0.8;
          this.audio.playShieldBreak();
          spawnBurst(this.particles, this.player.x, this.player.y, 26, 80, 240, 2, 4.5, 0.25, 0.55, false);
          spawnPulseRing(this.pulses, this.player.x, this.player.y, 240, 420, true, 'white');
          const ang = Math.atan2(e.y - this.player.y, e.x - this.player.x);
          e.x += Math.cos(ang) * 95;
          e.y += Math.sin(ang) * 95;
          e.state = EnemyState.COOLDOWN;
          e.stateTimer = 2.4;
          this.pushLocalizedToast('toast_shield_discharged', undefined, 'warning', 2.0);
        } else {
          this.triggerGameOver(e.type);
          return;
        }
      }
    }

    this.dangerLevel = lerp(this.dangerLevel, maxDanger, Math.min(1, dt * 5));

    // DEAD-ZONE SMOOTH FOLLOW CAMERA: player visibly moves inside the central viewport box
    const deadX = Math.min(125, this.width * 0.14);
    const deadY = Math.min(82, this.height * 0.13);
    const offsetX = this.player.x - this.camX;
    const offsetY = this.player.y - this.camY;
    let targetCamX = this.camX;
    let targetCamY = this.camY;

    if (offsetX > deadX) targetCamX = this.player.x - deadX + this.player.vx * 0.16;
    else if (offsetX < -deadX) targetCamX = this.player.x + deadX + this.player.vx * 0.16;

    if (offsetY > deadY) targetCamY = this.player.y - deadY + this.player.vy * 0.16;
    else if (offsetY < -deadY) targetCamY = this.player.y + deadY + this.player.vy * 0.16;

    this.camX = lerp(this.camX, targetCamX, Math.min(1, dt * 5.2));
    this.camY = lerp(this.camY, targetCamY, Math.min(1, dt * 5.2));

    this.updateParticles(dt);
    this.updatePulses(dt);
    this.updateTrail(dt);
    this.updateShake(dt);

    const stormIntensity = stormActive && activeEvt ? activeEvt.intensity : 0;
    this.audio.updateDynamic(
      this.dangerLevel,
      this.player.moving ? this.player.visibility : 0,
      stormIntensity,
      false
    );
  }

  private updatePlayer(dt: number): void {
    const p = this.player;
    const pulseRate = this.overdriveTimer > 0 ? 2.0 : 1.0;
    p.pulseCooldown = Math.max(0, p.pulseCooldown - dt * pulseRate);
    p.stabilityTimer = Math.max(0, p.stabilityTimer - dt);
    p.invulnTimer = Math.max(0, p.invulnTimer - dt);
    p.glitchDisrupted = Math.max(0, p.glitchDisrupted - dt * 0.75);
    p.recentDisturbanceLevel = Math.max(0, p.recentDisturbanceLevel - dt * 0.4);
    if (p.slowTimer > 0) {
      p.slowTimer = Math.max(0, p.slowTimer - dt);
      if (p.slowTimer <= 0) p.slowFactor = 1;
    } else {
      p.slowFactor = 1;
    }

    let ix = this.virtualMoveX;
    let iy = this.virtualMoveY;
    if (this.keysHeld.has('KeyA') || this.keysHeld.has('ArrowLeft')) ix -= 1;
    if (this.keysHeld.has('KeyD') || this.keysHeld.has('ArrowRight')) ix += 1;
    if (this.keysHeld.has('KeyW') || this.keysHeld.has('ArrowUp')) iy -= 1;
    if (this.keysHeld.has('KeyS') || this.keysHeld.has('ArrowDown')) iy += 1;

    // Automatic walking stealth approach toward clicked rear enemy (NO teleporting!)
    let autoMoving = false;
    if (p.executeTargetId !== null) {
      const target = this.enemies.find((e) => e.active && e.id === p.executeTargetId);
      if (
        !target ||
        !isStealthExecutionValid(
          p,
          target,
          this.cachedObstacles,
          this.save.upgrades.stealthMastery,
          280 + this.save.upgrades.stealthMastery * 24
        )
      ) {
        p.executeTargetId = null;
        this.pushLocalizedToast('toast_target_turned', undefined, 'warning', 1.6);
      } else {
        // Walk smoothly toward a point just behind the enemy
        const backX = target.x - Math.cos(target.angle) * 20;
        const backY = target.y - Math.sin(target.angle) * 20;
        const dx = backX - p.x;
        const dy = backY - p.y;
        const dToEnemy = dist(p.x, p.y, target.x, target.y);
        if (dToEnemy <= 42) {
          this.performStealthExecution(target);
          p.executeTargetId = null;
        } else {
          const dBack = Math.hypot(dx, dy);
          if (dBack > 1) {
            ix = dx / dBack;
            iy = dy / dBack;
            autoMoving = true;
          }
        }
      }
    }

    const mag = Math.hypot(ix, iy);
    if (mag > 0.08) {
      const clampedMag = Math.min(1, mag);
      const nx = ix / mag;
      const ny = iy / mag;
      const speedScale = clamp(this.save.settings.controlSensitivity, 0.75, 1.25);
      const approachBoost = autoMoving ? 1.1 : 1.0;
      const overdriveBoost = this.overdriveTimer > 0 ? 1.26 : 1.0;
      const slowBoost = p.slowTimer > 0 ? p.slowFactor : 1.0;
      p.vx = nx * p.speed * clampedMag * speedScale * approachBoost * overdriveBoost * slowBoost;
      p.vy = ny * p.speed * clampedMag * speedScale * approachBoost * overdriveBoost * slowBoost;
      p.facingAngle = Math.atan2(ny, nx);
      p.moving = true;
      p.stepPhase += dt * 11 * clampedMag;
      p.squashX = lerp(p.squashX, 1.05, dt * 10);
      p.squashY = lerp(p.squashY, 0.96, dt * 10);
      p.recentDisturbanceX = p.x;
      p.recentDisturbanceY = p.y;
      p.recentDisturbanceLevel = clamp(p.recentDisturbanceLevel + dt * 1.1, 0, 1);
    } else {
      p.vx = lerp(p.vx, 0, Math.min(1, dt * 16));
      p.vy = lerp(p.vy, 0, Math.min(1, dt * 16));
      if (Math.hypot(p.vx, p.vy) < 4) {
        p.vx = 0;
        p.vy = 0;
        p.moving = false;
      }
      p.squashX = lerp(p.squashX, 1, dt * 10);
      p.squashY = lerp(p.squashY, 1, dt * 10);
    }

    const prevX = p.x;
    const prevY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    resolveCircleObstacles(p, this.cachedObstacles);

    const moved = Math.hypot(p.x - prevX, p.y - prevY);
    this.distancePx += moved;
    if (this.mode === GameMode.PLAYING && moved > 0) {
      this.regionDistanceBuffer += moved / 18;
      if (this.regionDistanceBuffer >= 5) {
        const whole = Math.floor(this.regionDistanceBuffer);
        this.regionDistanceBuffer -= whole;
        this.addRegionStat(this.currentWorld.id, { distance: whole });
      }
    }

    let inDz = false;
    let inFrost = false;
    for (const chunk of this.chunks.values()) {
      for (let i = 0; i < chunk.distortionZones.length; i++) {
        const dz = chunk.distortionZones[i];
        if (dist(p.x, p.y, dz.x, dz.y) < dz.radius) {
          if (dz.zoneKind === 'frost') {
            inFrost = true;
          } else {
            inDz = true;
          }
          if (dz.zoneKind === 'solar' && p.stabilityTimer <= 0 && p.moving) {
            p.glitchDisrupted = clamp(p.glitchDisrupted + dt * 0.32, 0, 0.75);
          }
        }
      }
    }
    p.inDistortion = inDz;
    if (inFrost && p.stabilityTimer <= 0) {
      p.slowTimer = Math.max(p.slowTimer, 0.35);
      p.slowFactor = Math.min(p.slowFactor, 0.6);
    }

    const stabilityRes = Math.max(0.25, 1 - this.save.upgrades.particleStability * 0.15);
    // Strict hidden immunity when stationary; stealth approach keeps visibility suppressed slightly
    let targetVis = autoMoving ? 0.12 : p.moving ? 0.98 : 0.0;
    if (p.moving && !autoMoving && p.inDistortion && p.stabilityTimer <= 0) {
      targetVis = clamp(targetVis + Math.sin(this.simTime * 14) * 0.2 * stabilityRes, 0.25, 1);
    }
    if (p.moving && !autoMoving && p.glitchDisrupted > 0.1 && p.stabilityTimer <= 0) {
      targetVis = clamp(targetVis + p.glitchDisrupted * 0.45 * stabilityRes, 0.2, 1);
    }
    p.targetVisibility = targetVis;

    const camoBoost = 1 + this.save.upgrades.staticCamouflage * 0.16;
    const rate = p.targetVisibility > p.visibility ? 2.8 : 1.55 * camoBoost;
    p.visibility = clamp(
      p.visibility +
        Math.sign(p.targetVisibility - p.visibility) *
          Math.min(Math.abs(p.targetVisibility - p.visibility), rate * dt),
      0,
      1
    );

    if (p.moving && Math.random() < 0.55) {
      spawnParticle(
        this.particles,
        p.x + (Math.random() - 0.5) * 20,
        p.y + (Math.random() - 0.5) * 26,
        -p.vx * 0.14 + (Math.random() - 0.5) * 20,
        -p.vy * 0.14 + (Math.random() - 0.5) * 20,
        1.8 + Math.random() * 1.4,
        0.35 + Math.random() * 0.25,
        240,
        p.visibility * 0.55
      );
    }
  }

  private performStealthExecution(target: Enemy): void {
    const isTut = this.mode === GameMode.TUTORIAL;
    const wasElite = target.isElite;
    target.active = false;
    target.wasChasingPlayer = false;
    this.hitstopTimer = 0.055;
    this.shakeMag = Math.max(this.shakeMag, 8);
    this.glitchBurst = Math.max(this.glitchBurst, 0.35);
    this.audio.playPickup();
    spawnDisintegrationBurst(this.particles, target.x, target.y, wasElite ? 340 : 220);
    spawnPulseRing(this.pulses, target.x, target.y, 95, 240, false, 'white');

    if (isTut) {
      if (this.tutorialStep === 3) {
        this.tutorialActionDone = true;
        this.tutorialActionProgress = 1;
        this.tutorialActionLabel = 'Stealth execution complete';
      }
      this.pushLocalizedToast('toast_clean_execution', undefined, 'neutral', 1.8);
      return;
    }

    this.enemiesDestroyed += 1;
    this.stealthKills += 1;
    if (wasElite) this.addRegionStat(this.currentWorld.id, { elites: 1 });
    const bonusScore = Math.round((wasElite ? 650 : 350) * this.multiplier);
    const dataGain = wasElite ? 55 : 22;
    this.score += bonusScore;
    this.bumpMultiplier(wasElite ? 0.5 : 0.25);
    this.awardSignalData(dataGain, wasElite ? 60 : 26);

    if (wasElite) {
      this.pushLocalizedToast('toast_elite_erased', { score: bonusScore }, 'neutral', 2.2);
    } else {
      this.pushLocalizedToast('toast_stealth_execution', { data: dataGain }, 'neutral', 2.2);
    }

    if (wasElite && this.activeMission?.type === MissionType.ELITE_HUNT) {
      this.completeActiveMission();
    }
  }

  private updateObjectives(): void {
    let bestId: string | null = null;
    let bestD = 76;
    for (let i = 0; i < this.objectives.length; i++) {
      const obj = this.objectives[i];
      if (obj.completed || !obj.active) continue;
      const d = dist(this.player.x, this.player.y, obj.x, obj.y);
      if (d < bestD) {
        bestD = d;
        bestId = obj.id;
      }
    }
    this.nearestObjectiveId = bestId;
  }

  private tryInteractWithObjective(): void {
    if (!this.nearestObjectiveId || !this.activeMission) return;
    const obj = this.objectives.find((o) => o.id === this.nearestObjectiveId);
    if (!obj || obj.completed || !obj.active) return;

    if (obj.kind === ObjectiveKind.TRANSMITTER) {
      if (this.coresCarried < obj.requiresCores) {
        this.pushLocalizedToast('toast_need_cores', { n: obj.requiresCores }, 'warning', 1.8);
        return;
      }
      obj.completed = true;
      this.coresCarried = Math.max(0, this.coresCarried - obj.requiresCores);
      this.sessionTransmittersActivated += 1;
      this.shakeMag = Math.max(this.shakeMag, 10);
      this.pulseFlash = 0.8;
      this.audio.playNoisePulse();
      spawnPulseRing(this.pulses, obj.x, obj.y, 340, 400, true, 'white');
      spawnDisintegrationBurst(this.particles, obj.x, obj.y, 180);
      this.completeActiveMission('TRANSMISSION RESTORED');
      return;
    }

    // Collect Signal Core / Fragment / Lost Beacon / Anomaly
    if (obj.kind === ObjectiveKind.SIGNAL_CORE) {
      if (this.coresCarried >= this.getEnergyCapacity()) {
        this.pushLocalizedToast('toast_capacity_full', undefined, 'warning', 2.0);
        return;
      }
      this.coresCarried += 1;
      this.sessionCoresCollected += 1;
      this.addRegionStat(this.currentWorld.id, { cores: 1 });
    }

    obj.completed = true;
    this.audio.playPickup();
    spawnBurst(this.particles, obj.x, obj.y, 32, 60, 200, 2, 4, 0.3, 0.7, false);
    this.awardSignalData(obj.rewardData, 24);
    this.score += 260 * this.multiplier;
    this.bumpMultiplier(0.25);

    this.activeMission.progress += 1;

    if (
      (this.activeMission.type === MissionType.SIGNAL_RECOVERY ||
        this.activeMission.type === MissionType.TRANSMITTER_ACTIVATION) &&
      this.activeMission.progress >= this.activeMission.target
    ) {
      // Unlock Signal Transmitter phase
      const tx = this.objectives.find((o) => o.kind === ObjectiveKind.TRANSMITTER);
      if (tx && !tx.completed) {
        tx.active = true;
        this.activeMission.phase = 'deliver';
        this.activeMission.title = 'Locate Transmitter';
        this.activeMission.subtitle = 'Deliver collected cores to restore broadcast';
        this.activeMission.transmitterKnown = true;
        this.pushLocalizedToast('toast_cores_ready', undefined, 'neutral', 2.8);
        return;
      }
    }

    if (this.activeMission.progress >= this.activeMission.target) {
      this.completeActiveMission();
    } else {
      this.pushToast(
        `${obj.label} · ${this.activeMission.progress} / ${this.activeMission.target}`,
        'neutral',
        2.2
      );
    }
  }

  private completeActiveMission(headline?: string): void {
    if (!this.activeMission) return;
    const m = this.activeMission;
    this.sessionMissionsCompleted += 1;
    this.addRegionStat(this.currentWorld.id, { missions: 1 });
    this.score += m.rewardScore * this.multiplier;
    this.bumpMultiplier(0.4);
    this.awardSignalData(m.rewardData, 65);
    const key: TranslationKey =
      headline === 'TRANSMISSION RESTORED'
        ? 'toast_transmission_restored'
        : headline === 'ELITE SIGNAL ELIMINATED'
          ? 'toast_elite_eliminated'
          : 'toast_mission_complete';
    this.pushLocalizedToast(
      'toast_mission_done_data',
      { headline: t(this.language, key), data: m.rewardData },
      'neutral',
      3.0
    );
    this.generateNextMission();
  }

  private tryActivateNoisePulse(isTutorial = false): void {
    const p = this.player;
    if (p.pulseCooldown > 0) return;

    const radius = p.pulseRadius;
    p.pulseCooldown = p.pulseMaxCooldown;
    p.recentDisturbanceLevel = 1;
    this.glitchBurst = Math.max(this.glitchBurst, 0.55);
    this.pulseFlash = 1.0;
    this.shakeMag = Math.max(this.shakeMag, 10);
    this.hitstopTimer = isTutorial ? 0 : 0.045;
    this.audio.playNoisePulse();

    spawnPulseRing(this.pulses, p.x, p.y, radius, 520, true, 'white');
    spawnBurst(this.particles, p.x, p.y, 48, 90, 310, 2, 4, 0.3, 0.65, false);

    let destroyedCount = 0;
    let revealedCount = 0;
    let eliteKilled = false;

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      const d = dist(e.x, e.y, p.x, p.y);
      if (d <= radius) {
        if (isEnemyEligibleForPulseKill(e)) {
          if (e.isElite) eliteKilled = true;
          e.active = false;
          e.wasChasingPlayer = false;
          destroyedCount++;
          if (!isTutorial) this.enemiesDestroyed++;
          spawnDisintegrationBurst(this.particles, e.x, e.y, e.isElite ? 320 : 250);
          spawnPulseRing(this.pulses, e.x, e.y, 78, 220, false, 'white');
        } else {
          e.pulseReveal = 1;
          revealedCount++;
        }
      } else if (d <= radius * 2.0) {
        e.pulseReveal = 0.75;
      }
    }

    if (isTutorial) {
      if (destroyedCount > 0) {
        this.pushLocalizedToast('toast_pulse_cleared_tut', { n: destroyedCount }, 'neutral', 2.0);
      } else {
        this.pushLocalizedToast('toast_pulse_discharged', undefined, 'neutral', 2.0);
      }
      return;
    }

    if (eliteKilled && this.activeMission?.type === MissionType.ELITE_HUNT) {
      this.addRegionStat(this.currentWorld.id, { elites: 1 });
      this.completeActiveMission('ELITE SIGNAL ELIMINATED');
    } else if (eliteKilled) {
      this.addRegionStat(this.currentWorld.id, { elites: 1 });
    }

    if (destroyedCount > 0) {
      this.bumpMultiplier(0.35 * destroyedCount);
      const bonus = Math.round(250 * destroyedCount * this.multiplier);
      this.score += bonus;
      this.awardSignalData(destroyedCount * 10, destroyedCount * 12);
      this.pushLocalizedToast(
        'toast_signals_destroyed',
        { n: destroyedCount, bonus },
        'neutral',
        2.2
      );
    } else if (revealedCount > 0) {
      this.score += 35 * revealedCount * this.multiplier;
      this.pushLocalizedToast('toast_signals_scanned', { n: revealedCount }, 'neutral', 1.8);
    } else {
      this.pushLocalizedToast('toast_pulse_empty', undefined, 'neutral', 1.6);
    }
  }

  private updateAntiCamping(dt: number): void {
    const p = this.player;
    const dAnchor = dist(p.x, p.y, p.campAnchorX, p.campAnchorY);
    if (dAnchor > 74) {
      p.campAnchorX = p.x;
      p.campAnchorY = p.y;
      p.campTimer = 0;
      p.campStage = 0;
      return;
    }

    p.campTimer += dt;
    const step = this.diff.campStageInterval;
    const newStage = Math.min(4, Math.floor(p.campTimer / step)) as 0 | 1 | 2 | 3 | 4;

    if (newStage > p.campStage) {
      p.campStage = newStage;
      if (newStage === 2) {
        this.audio.playCampWarning(2);
        this.pushLocalizedToast('toast_static_destabilizing', undefined, 'warning', 2.0);
      } else if (newStage === 3) {
        this.audio.playCampWarning(3);
        this.glitchBurst = Math.max(this.glitchBurst, 0.25);
        spawnPulseRing(this.pulses, p.x, p.y, 260, 260, false, 'red');
        this.pushLocalizedToast('toast_signal_trace', undefined, 'danger', 2.2);
      } else if (newStage === 4) {
        this.audio.playCampWarning(4);
        this.glitchBurst = Math.max(this.glitchBurst, 0.4);
        spawnPulseRing(this.pulses, p.x, p.y, 440, 320, false, 'red');
        alertEnemiesToDisturbance(this.enemies, p.x, p.y, 680, 'camp');
        this.pushLocalizedToast('toast_hunters_drawn', undefined, 'danger', 2.4);
      }
    }
  }

  private checkResources(): void {
    const p = this.player;
    for (const chunk of this.chunks.values()) {
      for (let i = 0; i < chunk.resources.length; i++) {
        const r = chunk.resources[i];
        if (r.collected) continue;
        if (dist(p.x, p.y, r.x, r.y) < p.radius + 18) {
          r.collected = true;
          if (r.isIllusion) {
            // Corrupted Frequency illusion node dissolves harmlessly into violet sparks
            spawnBurst(this.particles, r.x, r.y, 18, 50, 150, 1.5, 3, 0.25, 0.5, false);
            spawnPulseRing(this.pulses, r.x, r.y, 68, 220, false, 'violet');
            this.pushLocalizedToast('toast_illusion_node', undefined, 'warning', 1.8);
            continue;
          }
          this.audio.playPickup();
          spawnBurst(this.particles, r.x, r.y, 16, 40, 140, 1.5, 3, 0.25, 0.55, false);
          this.bumpMultiplier(0.2);

          const bonus = 100 * (r.riskTier + 1) * this.multiplier;
          this.score += bonus;
          this.awardSignalData(8, 10);

          if (r.type === ResourceType.SIGNAL_FRAGMENT) {
            p.pulseCooldown = Math.max(0, p.pulseCooldown - 6);
            this.pushLocalizedToast('toast_fragment_pickup', undefined, 'neutral', 1.8);
          } else if (r.type === ResourceType.STABILITY_SHARD) {
            p.stabilityTimer = Math.max(p.stabilityTimer, 10);
            p.glitchDisrupted = 0;
            this.pushLocalizedToast('toast_stability_pickup', undefined, 'neutral', 2.0);
          } else {
            p.shieldCharges = Math.min(2, p.shieldCharges + 1);
            this.pushLocalizedToast('toast_cell_pickup', undefined, 'neutral', 2.0);
          }

          alertEnemiesToDisturbance(this.enemies, r.x, r.y, 180, 'pickup');
        }
      }
    }
  }

  private bumpMultiplier(delta: number): void {
    this.multiplier = Math.min(4, Number((this.multiplier + delta).toFixed(2)));
    this.multiplierDecayTimer = 6.0;
  }

  private handleEventStart(evt: ActiveEvent): void {
    this.audio.playEventAlert();
    this.addRegionStat(this.currentWorld.id, { events: 1 });
    if (evt.type === EventType.FALSE_SIGNAL) {
      const ang = Math.random() * Math.PI * 2;
      const d = 260 + Math.random() * 140;
      this.falseSignal = {
        active: true,
        x: this.player.x + Math.cos(ang) * d,
        y: this.player.y + Math.sin(ang) * d,
        life: evt.duration,
        maxLife: evt.duration,
        pulseTimer: 0.2,
      };
    } else if (evt.type === EventType.PHANTOM_WAVE) {
      const count = Math.min(4, 2 + Math.floor(this.diff.score * 0.4));
      for (let i = 0; i < count; i++) {
        this.spawnEnemyNearPlayer(EnemyType.PHANTOM, 440, 620);
      }
    } else if (evt.type === EventType.DISTORTION_ZONE) {
      const cur = worldToChunk(this.player.x, this.player.y);
      const chunk = this.chunks.get(chunkKey(cur.cx, cur.cy));
      if (chunk) {
        const ang = Math.random() * Math.PI * 2;
        chunk.distortionZones.push({
          id: `evt-dz-${this.simTime}`,
          x: this.player.x + Math.cos(ang) * 180,
          y: this.player.y + Math.sin(ang) * 180,
          radius: 135,
          strength: 0.85,
          phase: 0,
          temporary: true,
          life: evt.duration,
          maxLife: evt.duration,
        });
      }
    } else if (evt.type === EventType.STATIC_STORM) {
      this.glitchBurst = 0.45;
    }
  }

  private ensureChunksAroundPlayer(): void {
    const { cx, cy } = worldToChunk(this.player.x, this.player.y);
    let dirty = false;

    for (let dx = -ACTIVE_CHUNK_RADIUS; dx <= ACTIVE_CHUNK_RADIUS; dx++) {
      for (let dy = -ACTIVE_CHUNK_RADIUS; dy <= ACTIVE_CHUNK_RADIUS; dy++) {
        const tx = cx + dx;
        const ty = cy + dy;
        const key = chunkKey(tx, ty);
        if (!this.chunks.has(key)) {
          this.chunks.set(key, generateChunk(this.worldSeed, tx, ty, this.diff));
          dirty = true;
        }
      }
    }

    const curChunk = this.chunks.get(chunkKey(cx, cy));
    if (curChunk) {
      const worldHere = getFrequencyWorldForChunk(this.worldSeed, cx, cy);
      if (worldHere.id !== this.currentWorld.id) {
        this.transitionToWorld(worldHere, true);
      } else if (!this.save.regionRecords[worldHere.id]) {
        this.ensureRegionRecord(worldHere);
      }
      if (!curChunk.discovered) {
        curChunk.discovered = true;
        this.chunksDiscovered += 1;
        this.score += 75 * this.multiplier;
        this.awardSignalData(5, 8);
      }
    }

    for (const [key, ch] of this.chunks.entries()) {
      if (Math.abs(ch.cx - cx) > UNLOAD_CHUNK_RADIUS || Math.abs(ch.cy - cy) > UNLOAD_CHUNK_RADIUS) {
        this.chunks.delete(key);
        dirty = true;
      }
    }

    if (dirty) {
      this.rebuildObstacleCache();
    }
  }

  private rebuildObstacleCache(): void {
    const list: Obstacle[] = [];
    for (const ch of this.chunks.values()) {
      for (let i = 0; i < ch.obstacles.length; i++) {
        list.push(ch.obstacles[i]);
      }
    }
    this.cachedObstacles = list;
  }

  private updateEnemySpawning(dt: number): void {
    let activeCount = 0;
    const maxDist = CHUNK_SIZE * 2.15;
    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      if (!e.isElite && dist(e.x, e.y, this.player.x, this.player.y) > maxDist) {
        e.active = false;
      } else {
        activeCount++;
      }
    }

    const meta = REGION_META[this.currentRegion];
    const targetPop = Math.min(
      34,
      meta.maxEnemies + Math.floor(Math.max(0, this.diff.score - 1) * 1.4)
    );

    this.spawnTimer -= dt;
    if (this.spawnTimer <= 0 && activeCount < targetPop) {
      const rand = mulberry32(Math.floor(this.simTime * 1000) + this.worldSeed);
      let type = pickWeightedEnemyType(this.diff, rand, true);
      const rw = this.currentWorld.gameplay.regionEnemyWeights;
      if (rw) {
        let total = 0;
        for (const v of Object.values(rw)) total += v ?? 0;
        let roll = rand() * total;
        for (const [k, v] of Object.entries(rw)) {
          roll -= v ?? 0;
          if (roll <= 0) {
            type = k as EnemyType;
            break;
          }
        }
      }
      const isPair = activeCount + 1 < targetPop && type !== EnemyType.WATCHER && Math.random() < 0.35;
      this.spawnEnemyNearPlayer(type, 380, 760);
      if (isPair) {
        this.spawnEnemyNearPlayer(EnemyType.SEEKER, 420, 780);
      }
      this.spawnTimer = Math.max(2.2, (meta.minEnemies > activeCount ? 1.8 : 4.8) / Math.max(1, this.diff.score * 0.4));
    }
  }

  private spawnEnemyNearPlayer(type: EnemyType, minDist: number, maxDist: number): void {
    for (let attempt = 0; attempt < 14; attempt++) {
      const ang = Math.random() * Math.PI * 2;
      const d = minDist + Math.random() * (maxDist - minDist);
      const sx = this.player.x + Math.cos(ang) * d;
      const sy = this.player.y + Math.sin(ang) * d;
      if (!pointInAnyObstacle(sx, sy, this.cachedObstacles, 28)) {
        const spawned = activateEnemy(
          this.enemies,
          type,
          sx,
          sy,
          this.worldSeed + Math.floor(this.simTime * 100) + attempt * 19,
          false,
          Math.random() < this.currentWorld.eliteChance
        );
        if (spawned) {
          spawned.regionBehavior = this.currentWorld.behavior;
          spawned.specialRole = this.currentWorld.gameplay.uniqueEnemyRole;
        }
        return;
      }
    }
  }

  private computeRadarBlips(): RadarBlip[] {
    const range = this.getRadarRange();
    const blips: RadarBlip[] = [];

    const pushBlip = (
      x: number,
      y: number,
      kind: RadarBlip['kind'],
      alwaysClamp: boolean
    ) => {
      const rawDx = x - this.player.x;
      const rawDy = y - this.player.y;
      const d = Math.hypot(rawDx, rawDy);
      if (!alwaysClamp && d > range) return;
      const clamped = d > range;
      const scale = clamped ? range / d : 1;
      blips.push({
        dx: (rawDx * scale) / range,
        dy: (rawDy * scale) / range,
        kind,
        strength: clamp(1 - d / (range * 1.4), 0.18, 1),
        clamped,
      });
    };

    for (const obj of this.objectives) {
      if (obj.completed || !obj.active) continue;
      const k: RadarBlip['kind'] =
        obj.kind === ObjectiveKind.TRANSMITTER
          ? 'transmitter'
          : obj.kind === ObjectiveKind.ANOMALY
            ? 'anomaly'
            : obj.kind === ObjectiveKind.LOST_BEACON
              ? 'beacon'
              : 'core';
      pushBlip(obj.x, obj.y, k, true);
    }

    for (let i = 0; i < this.unknownSignals.length; i++) {
      const us = this.unknownSignals[i];
      if (!us.discovered) {
        pushBlip(us.x, us.y, 'unknown', true);
      }
    }

    for (let i = 0; i < this.enemies.length; i++) {
      const e = this.enemies[i];
      if (!e.active) continue;
      if (e.isElite) {
        pushBlip(e.x, e.y, 'elite', true);
      } else {
        pushBlip(e.x, e.y, 'enemy', false);
      }
      // Mimic decoy blips appear faintly inside unreliable regions
      if (e.decoyAlpha && e.decoyAlpha > 0.2 && e.decoyX !== undefined && e.decoyY !== undefined) {
        const rawDx = e.decoyX - this.player.x;
        const rawDy = e.decoyY - this.player.y;
        const d = Math.hypot(rawDx, rawDy);
        if (d <= range) {
          blips.push({
            dx: rawDx / range,
            dy: rawDy / range,
            kind: 'unknown',
            strength: clamp(e.decoyAlpha * 0.55, 0.15, 0.55),
            clamped: false,
            isDecoy: true,
          });
        }
      }
    }

    // Region radar unreliability (Corrupted Frequency / Solar Interference ghost echoes)
    const reliability =
      this.mode === GameMode.PLAYING ? this.currentWorld.gameplay.radarReliability : 1.0;
    if (reliability < 0.85) {
      const ghostCount = reliability < 0.7 ? 2 : 1;
      for (let g = 0; g < ghostCount; g++) {
        const ph = this.simTime * (0.28 + g * 0.11) + g * 2.4;
        const gx = Math.cos(ph) * (0.45 + 0.35 * Math.sin(ph * 1.7));
        const gy = Math.sin(ph * 0.9) * (0.45 + 0.32 * Math.cos(ph * 1.3));
        blips.push({
          dx: gx,
          dy: gy,
          kind: 'unknown',
          strength: 0.28 + 0.16 * Math.sin(this.simTime * 5 + g),
          clamped: false,
          isDecoy: true,
        });
      }
    }

    return blips;
  }

  private updateParticles(dt: number): void {
    for (let i = 0; i < this.particles.length; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life += dt;
      if (p.life >= p.maxLife) {
        p.active = false;
        continue;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vx *= 0.94;
      p.vy *= 0.94;
    }
  }

  private updatePulses(dt: number): void {
    for (let i = 0; i < this.pulses.length; i++) {
      const r = this.pulses[i];
      if (!r.active) continue;
      r.radius += r.speed * dt;
      r.alpha = clamp(1 - r.radius / r.maxRadius, 0, 1);
      if (r.radius >= r.maxRadius) r.active = false;
    }
  }

  private updateTrail(dt: number): void {
    this.trailTimer += dt;
    if (this.player.moving && this.player.visibility > 0.25 && this.trailTimer >= 0.085) {
      this.trailTimer = 0;
      this.trail.push({
        x: this.player.x,
        y: this.player.y,
        alpha: this.player.visibility * 0.65,
        radius: 5 + this.player.visibility * 3,
      });
      if (this.trail.length > 26) this.trail.shift();
    }
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].alpha -= dt * 0.55;
      if (this.trail[i].alpha <= 0) this.trail.splice(i, 1);
    }
  }

  private updateShake(dt: number): void {
    if (this.shakeMag > 0.1) {
      this.shakeX = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeY = (Math.random() - 0.5) * 2 * this.shakeMag;
      this.shakeMag = Math.max(0, this.shakeMag - dt * 36);
    } else {
      this.shakeMag = 0;
      this.shakeX = 0;
      this.shakeY = 0;
    }
  }

  private triggerGameOver(killer: EnemyType): void {
    this.mode = GameMode.GAME_OVER;
    this.player.caughtBy = killer;
    this.player.executeTargetId = null;
    this.hitstopTimer = 0;
    this.shakeMag = 18;
    this.glitchBurst = 1;
    this.keysHeld.clear();
    this.virtualMoveX = 0;
    this.virtualMoveY = 0;
    this.audio.playGameOver();
    spawnBurst(this.particles, this.player.x, this.player.y, 44, 60, 260, 2, 5, 0.3, 0.9, true);

    const finalScore = Math.floor(this.score);
    const distanceMeters = Math.floor(this.distancePx / 18);
    const newRecord = finalScore > this.save.bestScore;

    this.save = {
      ...this.save,
      bestScore: Math.max(this.save.bestScore, finalScore),
      longestSurvival: Math.max(this.save.longestSurvival, this.survivalTime),
      highestDifficulty: Math.max(this.save.highestDifficulty, this.maxDifficulty),
      totalGames: this.save.totalGames + 1,
      totalDistance: this.save.totalDistance + distanceMeters,
      totalCoresCollected: this.save.totalCoresCollected + this.sessionCoresCollected,
      totalTransmittersActivated:
        this.save.totalTransmittersActivated + this.sessionTransmittersActivated,
      totalEnemiesEliminated: this.save.totalEnemiesEliminated + this.enemiesDestroyed,
      totalMissionsCompleted: this.save.totalMissionsCompleted + this.sessionMissionsCompleted,
      savedSession: null,
    };
    saveSaveData(this.save);
    this.callbacks.onSaveChange(this.save);
    this.callbacks.onModeChange(this.mode);
    this.callbacks.onGameOver({
      score: finalScore,
      survivalTime: this.survivalTime,
      maxDifficulty: this.maxDifficulty,
      distance: distanceMeters,
      enemiesEncountered: this.enemiesEncountered,
      enemiesDestroyed: this.enemiesDestroyed,
      stealthKills: this.stealthKills,
      coresCollected: this.sessionCoresCollected,
      transmittersActivated: this.sessionTransmittersActivated,
      missionsCompleted: this.sessionMissionsCompleted,
      signalDataEarned: this.sessionSignalDataEarned,
      chunksDiscovered: this.chunksDiscovered,
      caughtBy: killer,
      isNewRecord: newRecord,
      bestScore: this.save.bestScore,
      longestSurvival: this.save.longestSurvival,
      rankTitle: getRankTitle(this.save.rankIndex),
    });
    this.emitHud();
  }

  private renderFrame(): void {
    this.renderer.render(this.ctx, {
      dt: this.lastDt,
      time: this.simTime,
      width: this.width,
      height: this.height,
      camX: this.camX,
      camY: this.camY,
      shakeX: this.shakeX,
      shakeY: this.shakeY,
      chunks: this.chunks.values(),
      objectives: this.objectives,
      nearestObjectiveId: this.nearestObjectiveId,
      hoveredEnemyId: this.hoveredEnemyId,
      player: this.player,
      enemies: this.enemies,
      particles: this.particles,
      pulses: this.pulses,
      trail: this.trail,
      falseSignal: this.falseSignal,
      activeEvent: this.mode === GameMode.TUTORIAL ? null : this.eventManager.activeEvent,
      dangerLevel: this.dangerLevel,
      glitchBurst: this.glitchBurst,
      pulseFlash: this.pulseFlash,
      settings: this.save.settings,
      isTitleMode: this.mode === GameMode.TITLE,
      isTutorialMode: this.mode === GameMode.TUTORIAL,
      palette: this.getActivePalette(),
      unknownSignals: this.mode === GameMode.PLAYING ? this.unknownSignals : [],
      transitionWave: this.transitionWave,
      language: this.language,
    });
  }

  private emitHud(): void {
    const step = this.diff.campStageInterval;
    const campProgress =
      this.player.campStage >= 4 ? 1 : clamp((this.player.campTimer % step) / step, 0, 1);

    let interactPrompt: InteractPrompt | null = null;
    if (this.nearestObjectiveId) {
      const obj = this.objectives.find((o) => o.id === this.nearestObjectiveId);
      if (obj) {
        const canInteract =
          obj.kind !== ObjectiveKind.TRANSMITTER || this.coresCarried >= obj.requiresCores;
        interactPrompt = {
          label:
            obj.kind === ObjectiveKind.TRANSMITTER
              ? canInteract
                ? 'ACTIVATE'
                : `NEED ${obj.requiresCores} CORE`
              : obj.kind === ObjectiveKind.SIGNAL_CORE
                ? 'COLLECT'
                : 'INSPECT',
          kind: obj.kind,
          canInteract,
          requiresCores: obj.requiresCores,
        };
      }
    }

    const hasExecuteTarget = this.enemies.some((e) => e.active && e.stealthValid);

    const tutorialSnap: TutorialSnapshot | null =
      this.mode === GameMode.TUTORIAL
        ? {
            active: true,
            stepIndex: this.tutorialStep,
            totalSteps: TUTORIAL_STEPS.length,
            actionCompleted: this.tutorialActionDone,
            actionProgress: this.tutorialActionProgress,
            actionLabel: this.tutorialActionLabel,
            subStage: this.tutorialSubStage,
            demoPhase: this.tutorialDemoPhase,
            enemySawPlayer: this.tutorialEnemySawPlayer,
            paletteRegion: this.tutorialPaletteRegion,
            regionSwitched: this.tutorialRegionSwitched,
            sandboxData: this.tutorialSandboxData,
            sandboxUpgrades: { ...this.tutorialSandboxUpgrades },
          }
        : null;

    const activeRegion =
      this.mode === GameMode.TUTORIAL ? this.tutorialPaletteRegion : this.currentRegion;
    const activeWorldName =
      this.mode === GameMode.TUTORIAL
        ? REGION_META[this.tutorialPaletteRegion].label
        : this.currentWorld.name;
    const activePalette = this.getActivePalette();

    // Closest active Unknown Signal direction indicator
    let unknownSignalDir: HudSnapshot['unknownSignalDir'] = null;
    const activeSignals = this.mode === GameMode.PLAYING ? this.unknownSignals.filter((u) => !u.discovered) : [];
    if (activeSignals.length > 0) {
      let closest = activeSignals[0];
      let bestD = dist(this.player.x, this.player.y, closest.x, closest.y);
      for (let i = 1; i < activeSignals.length; i++) {
        const d = dist(this.player.x, this.player.y, activeSignals[i].x, activeSignals[i].y);
        if (d < bestD) {
          bestD = d;
          closest = activeSignals[i];
        }
      }
      const onScreen =
        Math.abs(closest.x - this.camX) < this.width * 0.45 &&
        Math.abs(closest.y - this.camY) < this.height * 0.45;
      unknownSignalDir = {
        angle: Math.atan2(closest.y - this.camY, closest.x - this.camX),
        dist: Math.round(bestD / 18),
        intensity: closest.intensity,
        onScreen,
      };
    }

    this.callbacks.onHudUpdate({
      mode: this.mode,
      score: Math.floor(this.score),
      multiplier: this.multiplier,
      survivalTime: this.survivalTime,
      difficulty: this.diff.score,
      distance: Math.floor(this.distancePx / 18),
      enemiesEncountered: this.enemiesEncountered,
      enemiesDestroyed: this.enemiesDestroyed,
      stealthKills: this.stealthKills,
      chunksDiscovered: this.chunksDiscovered,
      visibility: this.player.visibility,
      isHidden: isPlayerHidden(this.player),
      pulseCooldown: this.player.pulseCooldown,
      pulseMaxCooldown: this.player.pulseMaxCooldown,
      pulseRadius: this.player.pulseRadius,
      stabilityTimer: this.player.stabilityTimer,
      shieldCharges: this.player.shieldCharges,
      campStage: this.player.campStage,
      campProgress,
      dangerLevel: this.dangerLevel,
      activeEvent: this.eventManager.activeEvent ? { ...this.eventManager.activeEvent } : null,
      bestScore: this.save.bestScore,
      isNewRecord: this.isNewRecord,
      caughtBy: this.player.caughtBy,
      toast: this.toast ? { ...this.toast } : null,
      muted: this.save.settings.muted,
      seed: this.worldSeed,
      inDistortion: this.player.inDistortion,
      region: activeRegion,
      regionId:
        this.mode === GameMode.TUTORIAL
          ? CORE_WORLDS[this.tutorialPaletteRegion].id
          : this.currentWorld.id,
      regionLabel: activeWorldName,
      mission: this.activeMission ? { ...this.activeMission } : null,
      coresCarried: this.coresCarried,
      energyCapacity: this.getEnergyCapacity(),
      signalData: this.save.signalData,
      rankIndex: this.save.rankIndex,
      rankTitle: getRankTitle(this.save.rankIndex),
      rankProgress: clamp(this.save.rankProgress / getXpForNextRank(this.save.rankIndex), 0, 1),
      radarRange: this.getRadarRange(),
      radarBlips:
        this.mode === GameMode.PLAYING || this.mode === GameMode.TUTORIAL
          ? this.computeRadarBlips()
          : [],
      interactPrompt,
      hasExecuteTarget,
      executeApproaching: this.player.executeTargetId !== null,
      tutorial: tutorialSnap,
      regionAccent: activePalette.uiAccent,
      regionDescription:
        this.mode === GameMode.TUTORIAL
          ? CORE_WORLDS[this.tutorialPaletteRegion].description
          : this.currentWorld.description,
      uniqueEnemyRole:
        this.mode === GameMode.TUTORIAL
          ? CORE_WORLDS[this.tutorialPaletteRegion].gameplay.uniqueEnemyRole
          : this.currentWorld.gameplay.uniqueEnemyRole,
      hazardType:
        this.mode === GameMode.TUTORIAL
          ? CORE_WORLDS[this.tutorialPaletteRegion].gameplay.hazardType
          : this.currentWorld.gameplay.hazardType,
      radarReliability:
        this.mode === GameMode.TUTORIAL
          ? CORE_WORLDS[this.tutorialPaletteRegion].gameplay.radarReliability
          : this.currentWorld.gameplay.radarReliability,
      isFrozen: this.player.slowTimer > 0,
      regionBanner: this.regionBanner ? { ...this.regionBanner } : null,
      discoveryBanner: this.discoveryBanner ? { ...this.discoveryBanner } : null,
      unknownSignalCount: activeSignals.length,
      unknownSignalDir,
      overdriveTimer: this.overdriveTimer,
    });
  }
}
