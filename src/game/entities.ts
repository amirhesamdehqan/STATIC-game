import { Enemy, EnemyState, EnemyType, NoisePulseRing, Particle } from './types';

export const MAX_PARTICLES = 2600;
export const MAX_ENEMIES = 48;
export const MAX_PULSE_RINGS = 18;

export function createParticlePool(): Particle[] {
  const pool: Particle[] = [];
  for (let i = 0; i < MAX_PARTICLES; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 2,
      life: 0,
      maxLife: 1,
      alpha: 1,
      shade: 255,
      red: false,
    });
  }
  return pool;
}

export function spawnParticle(
  pool: Particle[],
  x: number,
  y: number,
  vx: number,
  vy: number,
  size: number,
  maxLife: number,
  shade = 235,
  alpha = 0.85,
  red = false
): void {
  for (let i = 0; i < pool.length; i++) {
    const p = pool[i];
    if (!p.active) {
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = vx;
      p.vy = vy;
      p.size = size;
      p.life = 0;
      p.maxLife = maxLife;
      p.shade = shade;
      p.alpha = alpha;
      p.red = red;
      return;
    }
  }
}

export function spawnBurst(
  pool: Particle[],
  x: number,
  y: number,
  count: number,
  speedMin: number,
  speedMax: number,
  sizeMin: number,
  sizeMax: number,
  lifeMin: number,
  lifeMax: number,
  red = false
): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = speedMin + Math.random() * (speedMax - speedMin);
    const size = sizeMin + Math.random() * (sizeMax - sizeMin);
    const life = lifeMin + Math.random() * (lifeMax - lifeMin);
    const shade = 165 + Math.floor(Math.random() * 90);
    spawnParticle(
      pool,
      x,
      y,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      size,
      life,
      shade,
      0.9,
      red
    );
  }
}

/**
 * Large monochrome static explosion when an enemy is destroyed by Noise Pulse.
 */
export function spawnDisintegrationBurst(
  pool: Particle[],
  x: number,
  y: number,
  count = 260
): void {
  for (let i = 0; i < count; i++) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 25 + Math.pow(Math.random(), 0.7) * 320;
    const size = Math.random() < 0.65 ? 2 : Math.random() < 0.85 ? 3 : 4;
    const life = 0.45 + Math.random() * 0.95;
    const shade =
      Math.random() < 0.18
        ? 18 + Math.floor(Math.random() * 35) // dark snow flecks
        : 145 + Math.floor(Math.random() * 110); // crisp gray/white snow
    spawnParticle(
      pool,
      x + (Math.random() - 0.5) * 18,
      y + (Math.random() - 0.5) * 18,
      Math.cos(angle) * speed,
      Math.sin(angle) * speed,
      size,
      life,
      shade,
      0.95,
      false
    );
  }
}

export function createPulsePool(): NoisePulseRing[] {
  const pool: NoisePulseRing[] = [];
  for (let i = 0; i < MAX_PULSE_RINGS; i++) {
    pool.push({
      active: false,
      x: 0,
      y: 0,
      radius: 0,
      maxRadius: 420,
      alpha: 0,
      speed: 360,
      fromPlayer: true,
      color: 'white',
    });
  }
  return pool;
}

export function spawnPulseRing(
  pool: NoisePulseRing[],
  x: number,
  y: number,
  maxRadius: number,
  speed: number,
  fromPlayer: boolean,
  color: NoisePulseRing['color'] = 'white'
): void {
  for (let i = 0; i < pool.length; i++) {
    const r = pool[i];
    if (!r.active) {
      r.active = true;
      r.x = x;
      r.y = y;
      r.radius = 12;
      r.maxRadius = maxRadius;
      r.alpha = 1;
      r.speed = speed;
      r.fromPlayer = fromPlayer;
      r.color = color;
      return;
    }
  }
}

export function createEnemyPool(): Enemy[] {
  const pool: Enemy[] = [];
  for (let i = 0; i < MAX_ENEMIES; i++) {
    pool.push({
      id: i + 1,
      active: false,
      type: EnemyType.SEEKER,
      state: EnemyState.PATROL,
      isElite: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      radius: 15,
      angle: 0,
      targetAngle: 0,
      speed: 90,
      detectionRange: 230,
      fov: Math.PI * 0.42,
      stateTimer: 0,
      pauseTimer: 0,
      alertLevel: 0,
      detectTimer: 0,
      lastKnownX: 0,
      lastKnownY: 0,
      hasLastKnown: false,
      patrolOriginX: 0,
      patrolOriginY: 0,
      patrolTargetX: 0,
      patrolTargetY: 0,
      searchPoints: [],
      searchIndex: 0,
      phaseAlpha: 1,
      phaseTimer: 0,
      glitchTimer: 0,
      glitchOffsetX: 0,
      glitchOffsetY: 0,
      glitchCharging: false,
      glitchChargeTimer: 0,
      hitFlash: 0,
      disturbanceMemory: 0,
      wasChasingPlayer: false,
      escapeTimer: 0,
      pulseReveal: 0,
      spawnProgress: 1,
      stealthValid: false,
      specialRole: 'standard',
      abilityCooldown: 5,
      abilityCharge: 0,
      decoyX: 0,
      decoyY: 0,
      decoyAlpha: 0,
      echoX: 0,
      echoY: 0,
      echoAlpha: 0,
      seed: i * 97 + 13,
    });
  }
  return pool;
}

export function activateEnemy(
  pool: Enemy[],
  type: EnemyType,
  x: number,
  y: number,
  seed: number,
  instant = false,
  isElite = false
): Enemy | null {
  for (let i = 0; i < pool.length; i++) {
    const e = pool[i];
    if (!e.active) {
      e.active = true;
      e.type = type;
      e.state = type === EnemyType.WATCHER ? EnemyState.IDLE : EnemyState.PATROL;
      e.isElite = isElite;
      e.x = x;
      e.y = y;
      e.vx = 0;
      e.vy = 0;
      e.angle = (seed % 628) / 100;
      e.targetAngle = e.angle;
      e.stateTimer = 2 + (seed % 300) / 100;
      e.pauseTimer = 0;
      e.alertLevel = 0;
      e.detectTimer = 0;
      e.lastKnownX = x;
      e.lastKnownY = y;
      e.hasLastKnown = false;
      e.patrolOriginX = x;
      e.patrolOriginY = y;
      e.patrolTargetX = x + Math.cos(e.angle) * 140;
      e.patrolTargetY = y + Math.sin(e.angle) * 140;
      e.searchPoints = [];
      e.searchIndex = 0;
      e.phaseAlpha = type === EnemyType.PHANTOM ? 0.25 : 1;
      e.phaseTimer = 1.5;
      e.glitchTimer = 1.2 + (seed % 200) / 100;
      e.glitchOffsetX = 0;
      e.glitchOffsetY = 0;
      e.glitchCharging = false;
      e.glitchChargeTimer = 0;
      e.hitFlash = 0;
      e.disturbanceMemory = 0;
      e.wasChasingPlayer = false;
      e.escapeTimer = 0;
      e.pulseReveal = 0;
      e.spawnProgress = instant ? 1 : 0;
      e.stealthValid = false;
      e.isTutorialDummy = false;
      e.regionBehavior = 'baseline';
      e.specialRole = 'standard';
      e.abilityCooldown = 4.2 + (seed % 300) / 100;
      e.abilityCharge = 0;
      e.decoyTimer = 5 + (seed % 400) / 100;
      e.decoyX = x;
      e.decoyY = y;
      e.decoyAlpha = 0;
      e.echoX = x;
      e.echoY = y;
      e.echoAlpha = 0;
      e.seed = seed;

      // Balanced closely to player base speed (150 u/s) so player holds ~7% advantage.
      // Every enemy has a genuine forward directional FOV cone — rear is always a blind spot.
      switch (type) {
        case EnemyType.SEEKER:
          e.radius = 15;
          e.speed = 140;
          e.detectionRange = 250;
          e.fov = Math.PI * 0.56; // ~100° forward cone
          break;
        case EnemyType.LISTENER:
          e.radius = 16;
          e.speed = 136;
          e.detectionRange = 275;
          e.fov = Math.PI * 0.68; // ~122° forward acoustic/visual cone
          break;
        case EnemyType.WATCHER:
          e.radius = 18;
          e.speed = 0;
          e.detectionRange = 270;
          e.fov = Math.PI * 0.44; // ~79° sweeping beam
          break;
        case EnemyType.PHANTOM:
          e.radius = 14;
          e.speed = 138;
          e.detectionRange = 245;
          e.fov = Math.PI * 0.52; // ~94° forward cone
          break;
        case EnemyType.GLITCH:
          e.radius = 15;
          e.speed = 142;
          e.detectionRange = 255;
          e.fov = Math.PI * 0.6; // ~108° forward cone
          break;
      }
      return e;
    }
  }
  return null;
}
