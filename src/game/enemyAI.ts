import {
  DifficultyParams,
  Enemy,
  EnemyState,
  EnemyType,
  FalseSignal,
  Obstacle,
  Player,
  RegionGameplayConfig,
  Vec2,
} from './types';
import { angleDiff, clamp, dist } from './rng';
import { hasLineOfSight, resolveCircleObstacles } from './world';

/**
 * Mandatory gameplay-level hidden-state check.
 * When true, the player is strictly immune to enemy detection, targeting,
 * pursuit updates, attacks, and contact damage/death.
 */
export const HIDDEN_VISIBILITY_THRESHOLD = 0.08;

export function isPlayerHidden(player: Player): boolean {
  return player.visibility <= HIDDEN_VISIBILITY_THRESHOLD;
}

/**
 * Smooth capped angular rotation so enemies never snap unnaturally toward a target.
 */
function turnToward(current: number, target: number, maxRateRadPerSec: number, dt: number): number {
  const diff = angleDiff(current, target);
  const maxStep = maxRateRadPerSec * dt;
  if (Math.abs(diff) <= maxStep) return target;
  return current + Math.sign(diff) * maxStep;
}

/**
 * True world-space directional field-of-view + line-of-sight check.
 * No 360-degree proximity shortcuts: the rear outside `fov * 0.5` is a genuine blind spot.
 */
export function isTargetInVisionCone(
  enemy: Enemy,
  tx: number,
  ty: number,
  maxRange: number,
  obstacles: Obstacle[]
): boolean {
  const dx = tx - enemy.x;
  const dy = ty - enemy.y;
  const d = Math.hypot(dx, dy);
  if (d > maxRange) return false;

  const angleToTarget = Math.atan2(dy, dx);
  const angularDelta = Math.abs(angleDiff(enemy.angle, angleToTarget));
  if (angularDelta > enemy.fov * 0.5) return false;

  return hasLineOfSight(enemy.x, enemy.y, tx, ty, obstacles);
}

/**
 * Validates all mandatory Stealth Execution rules at the game-logic level:
 * - Enemy active & fully assembled
 * - Enemy NOT detecting or chasing the player
 * - Player within interaction distance (scaled by Stealth Mastery upgrade)
 * - Player positioned inside enemy's rear blind spot (outside forward vision cone)
 * - Clear line of sight (no executing through walls)
 */
export function isStealthExecutionValid(
  player: Player,
  enemy: Enemy,
  obstacles: Obstacle[],
  stealthLevel: number,
  maxRange?: number
): boolean {
  if (!enemy.active || enemy.spawnProgress < 1) return false;
  if (enemy.state === EnemyState.CHASE || enemy.state === EnemyState.DETECT) return false;
  if (enemy.glitchCharging) return false;

  const allowedDist = maxRange ?? 195 + stealthLevel * 22;
  const d = dist(player.x, player.y, enemy.x, enemy.y);
  if (d > allowedDist) return false;

  // Player must be behind the enemy (outside forward FOV + safety margin)
  const angleFromEnemyToPlayer = Math.atan2(player.y - enemy.y, player.x - enemy.x);
  const diff = Math.abs(angleDiff(enemy.angle, angleFromEnemyToPlayer));
  const minRearAngle = Math.max(
    enemy.fov * 0.5 + 0.18,
    Math.PI * 0.56 - stealthLevel * 0.05
  );
  if (diff < minRearAngle) return false;

  // Clear line of sight required
  if (!hasLineOfSight(player.x, player.y, enemy.x, enemy.y, obstacles)) return false;

  return true;
}

export interface EnemyUpdateContext {
  dt: number;
  time: number;
  player: Player;
  obstacles: Obstacle[];
  diff: DifficultyParams;
  falseSignal: FalseSignal | null;
  silenceWindowActive: boolean;
  stormActive: boolean;
  blackoutActive: boolean;
  onAlert: (enemy: Enemy, reason: 'sight' | 'sound' | 'glitch') => void;
  onEscape: (enemy: Enemy) => void;
  onPulseAlert: (
    x: number,
    y: number,
    radius: number,
    color: 'white' | 'red' | 'cyan' | 'amber' | 'violet' | 'emerald'
  ) => void;
  onDisrupt: (amount: number) => void;
  onFreezePlayer?: (duration: number, factor: number) => void;
  regionConfig?: RegionGameplayConfig;
}

function buildSearchPoints(originX: number, originY: number, intelligence: number): Vec2[] {
  const count = 2 + Math.floor(intelligence * 4);
  const pts: Vec2[] = [];
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.9;
    const d = 55 + Math.random() * (65 + intelligence * 65);
    pts.push({ x: originX + Math.cos(a) * d, y: originY + Math.sin(a) * d });
  }
  return pts;
}

function pickPatrolTarget(e: Enemy, radius = 190): void {
  const a = Math.random() * Math.PI * 2;
  const d = 80 + Math.random() * radius;
  e.patrolTargetX = e.patrolOriginX + Math.cos(a) * d;
  e.patrolTargetY = e.patrolOriginY + Math.sin(a) * d;
}

function moveToward(
  e: Enemy,
  tx: number,
  ty: number,
  speed: number,
  dt: number,
  obstacles: Obstacle[],
  turnRate = 3.2
): number {
  const dx = tx - e.x;
  const dy = ty - e.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    const nx = dx / d;
    const ny = dy / d;
    e.vx = nx * speed;
    e.vy = ny * speed;
    e.x += e.vx * dt;
    e.y += e.vy * dt;
    const hit = resolveCircleObstacles(e, obstacles);
    if (hit) {
      const slideSign = e.id % 2 === 0 ? 1 : -1;
      e.x += -ny * slideSign * speed * 0.55 * dt;
      e.y += nx * slideSign * speed * 0.55 * dt;
      resolveCircleObstacles(e, obstacles);
    }
    e.targetAngle = Math.atan2(ny, nx);
    e.angle = turnToward(e.angle, e.targetAngle, turnRate, dt);
  } else {
    e.vx = 0;
    e.vy = 0;
  }
  return d;
}

/**
 * Alerts enemies inside a valid world-space disturbance radius to a fixed
 * coordinate ONLY — never shares live player position or instant detection lock.
 * Unaware enemies transition to SUSPICIOUS first before investigating.
 */
export function alertEnemiesToDisturbance(
  enemies: Enemy[],
  x: number,
  y: number,
  radius: number,
  priority: 'pulse' | 'camp' | 'watcher' | 'false_signal' | 'pickup'
): void {
  for (let i = 0; i < enemies.length; i++) {
    const e = enemies[i];
    if (!e.active || e.spawnProgress < 1 || e.type === EnemyType.WATCHER) continue;
    if (e.isTutorialDummy) continue;
    const d = dist(e.x, e.y, x, y);
    const mult =
      e.type === EnemyType.LISTENER
        ? 1.35
        : e.type === EnemyType.PHANTOM
          ? 1.1
          : priority === 'watcher'
            ? 1.2
            : 1.0;
    if (d <= radius * mult) {
      e.lastKnownX = x;
      e.lastKnownY = y;
      e.hasLastKnown = true;
      e.disturbanceMemory = Math.min(1, e.disturbanceMemory + 0.5);
      if (e.state === EnemyState.IDLE || e.state === EnemyState.PATROL || e.state === EnemyState.RETURN) {
        e.state = EnemyState.SUSPICIOUS;
        e.stateTimer = priority === 'watcher' ? 0.9 : 1.35;
        e.alertLevel = Math.max(e.alertLevel, priority === 'watcher' ? 0.55 : 0.38);
      } else if (e.state === EnemyState.SUSPICIOUS) {
        e.state = EnemyState.INVESTIGATE;
        e.stateTimer = 4.0 + (priority === 'pulse' ? 1.8 : 1.0);
        e.alertLevel = Math.max(e.alertLevel, 0.58);
      }
    }
  }
}

/**
 * Returns true if an enemy is actively suspicious, investigating, searching,
 * detecting, or chasing (eligible for Noise Pulse area destruction).
 */
export function isEnemyEligibleForPulseKill(e: Enemy): boolean {
  if (!e.active || e.spawnProgress < 0.35) return false;
  if (
    e.state === EnemyState.SUSPICIOUS ||
    e.state === EnemyState.SEARCH ||
    e.state === EnemyState.INVESTIGATE ||
    e.state === EnemyState.DETECT ||
    e.state === EnemyState.CHASE
  ) {
    return true;
  }
  if (e.type === EnemyType.WATCHER && (e.alertLevel > 0.08 || e.state === EnemyState.COOLDOWN)) {
    return true;
  }
  return false;
}

export function updateEnemyAI(e: Enemy, ctx: EnemyUpdateContext): { caughtPlayer: boolean } {
  if (!e.active) return { caughtPlayer: false };
  const { dt, time, player, obstacles, diff } = ctx;

  // Static assembly animation when newly spawned
  if (e.spawnProgress < 1) {
    e.spawnProgress = Math.min(1, e.spawnProgress + dt * 0.92);
    return { caughtPlayer: false };
  }

  e.pulseReveal = Math.max(0, e.pulseReveal - dt * 0.25);
  e.hitFlash = Math.max(0, e.hitFlash - dt * 4);
  e.disturbanceMemory = Math.max(0, e.disturbanceMemory - dt * 0.1);

  const rc = ctx.regionConfig;
  const isFastInvestigate = e.regionBehavior === 'fast_investigate';
  const isErraticPatrol = e.regionBehavior === 'erratic_patrol';
  const patrolPauseMult = rc?.patrolIntervalMult ?? 1;
  const investDurMult = rc?.investigationDurationMult ?? 1;
  const awareDelayMult = rc?.awarenessDelayMult ?? 1;
  const cooldownMult = rc?.specialCooldownMult ?? 1;

  // Fade temporary mimic decoy / phantom echo visuals
  if (e.decoyAlpha && e.decoyAlpha > 0) {
    e.decoyAlpha = Math.max(0, e.decoyAlpha - dt * 0.22);
  }
  if (e.echoAlpha && e.echoAlpha > 0) {
    e.echoAlpha = Math.max(0, e.echoAlpha - dt * 0.42);
  }

  // Corrupted Frequency / Mimic generates temporary decoys & misleading echo pulses
  if (
    (e.specialRole === 'mimic' || e.regionBehavior === 'decoy_maker') &&
    !e.isTutorialDummy &&
    e.type !== EnemyType.WATCHER
  ) {
    e.decoyTimer = (e.decoyTimer ?? (4.5 + (e.id % 5) * 1.4)) - dt;
    if (e.decoyTimer <= 0) {
      e.decoyTimer = (7.0 + Math.random() * 5.0) * cooldownMult;
      const a = Math.random() * Math.PI * 2;
      const offset = 85 + Math.random() * 140;
      const dx = e.x + Math.cos(a) * offset;
      const dy = e.y + Math.sin(a) * offset;
      e.decoyX = dx;
      e.decoyY = dy;
      e.decoyAlpha = 0.88;
      ctx.onPulseAlert(dx, dy, 120, 'violet');
    }
  }

  // MANDATORY RULE: Hidden player is strictly immune to visual detection, lock, tracking, and damage
  const playerHidden = isPlayerHidden(player);

  const dToPlayer = dist(e.x, e.y, player.x, player.y);
  const effectiveSpeed = e.speed * diff.enemySpeedScale * (rc?.speedMult ?? 1);
  const silenceMult = ctx.silenceWindowActive && e.type !== EnemyType.WATCHER ? 0.55 : 1.0;
  const stormVisionMult = ctx.stormActive ? 0.85 : 1.0;
  const blackoutMult = ctx.blackoutActive ? 0.82 : 1.0;
  const detectRange =
    e.detectionRange *
    diff.detectionRangeScale *
    (rc?.visionRangeMult ?? 1) *
    stormVisionMult *
    blackoutMult;

  // Apply region FOV modifier safely while keeping rear blind spot intact (max 150°)
  const baseFov = e.fov;
  const effectiveFov = clamp(baseFov * (rc?.fovMult ?? 1), Math.PI * 0.34, Math.PI * 0.83);
  e.fov = effectiveFov;

  // UNIQUE ABILITY: Frost Seeker telegraphed short-range freezing wave
  if (
    e.specialRole === 'frost_seeker' &&
    !e.isTutorialDummy &&
    !playerHidden &&
    e.type !== EnemyType.WATCHER
  ) {
    e.abilityCooldown = (e.abilityCooldown ?? 5.5) - dt;
    if ((e.abilityCharge ?? 0) > 0) {
      e.abilityCharge = (e.abilityCharge ?? 0) - dt;
      if ((e.abilityCharge ?? 0) <= 0) {
        // Emit visible cyan freezing wave ring
        ctx.onPulseAlert(e.x, e.y, 155, 'cyan');
        if (dToPlayer <= 155 && hasLineOfSight(e.x, e.y, player.x, player.y, obstacles)) {
          ctx.onFreezePlayer?.(2.6, 0.56);
        }
        e.abilityCooldown = (6.8 + Math.random() * 2.2) * cooldownMult;
      }
    } else if (
      (e.abilityCooldown ?? 0) <= 0 &&
      dToPlayer < 165 &&
      (e.state === EnemyState.DETECT || e.state === EnemyState.CHASE || e.state === EnemyState.INVESTIGATE)
    ) {
      e.abilityCharge = 0.65; // clear readable telegraph before wave triggers
    }
  } else if (e.abilityCharge && e.abilityCharge > 0 && e.specialRole === 'frost_seeker') {
    e.abilityCharge = Math.max(0, e.abilityCharge - dt * 1.4);
  }

  // UNIQUE ABILITY: Phantom Echo leaves readable spatial echoes & hops along patrol points (never onto player)
  if (e.specialRole === 'phantom_echo' && !e.isTutorialDummy && e.type !== EnemyType.WATCHER) {
    e.abilityCooldown = (e.abilityCooldown ?? 6.0) - dt;
    if ((e.abilityCooldown ?? 0) <= 0 && e.state === EnemyState.PATROL && dToPlayer > 140) {
      e.echoX = e.x;
      e.echoY = e.y;
      e.echoAlpha = 0.85;
      const hopAng = Math.atan2(e.patrolTargetY - e.y, e.patrolTargetX - e.x);
      const hopDist = Math.min(82, Math.max(40, dist(e.x, e.y, e.patrolTargetX, e.patrolTargetY) * 0.45));
      const nx = e.x + Math.cos(hopAng) * hopDist;
      const ny = e.y + Math.sin(hopAng) * hopDist;
      if (dist(nx, ny, player.x, player.y) > 120) {
        e.x = nx;
        e.y = ny;
        resolveCircleObstacles(e, obstacles);
        ctx.onPulseAlert(e.echoX, e.echoY, 72, 'emerald');
      }
      e.abilityCooldown = (5.8 + Math.random() * 2.8) * cooldownMult;
    }
  }

  // STRICT DIRECTIONAL DETECTION:
  // Every enemy uses its forward vision cone + line-of-sight.
  // Moving behind an enemy (outside its cone) NEVER triggers detection.
  let seesPlayer = false;
  let hearsPlayerInCone = false;

  if (!playerHidden) {
    const visFactor = 0.5 + player.visibility * 0.56; // even low-vis movement can be spotted if INSIDE the forward cone
    if (e.type === EnemyType.WATCHER) {
      const scanBoost = e.specialRole === 'solar_watcher' && (e.abilityCharge ?? 0) > 0.25 ? 1.15 : 1.0;
      seesPlayer = isTargetInVisionCone(e, player.x, player.y, detectRange * scanBoost, obstacles);
    } else if (e.type === EnemyType.LISTENER) {
      // Listener has a wider forward acoustic cone — still strictly directional so its back is a blind spot!
      const coneRange = detectRange * (player.moving ? 0.96 : 0.72) * silenceMult;
      const inCone = isTargetInVisionCone(e, player.x, player.y, coneRange, obstacles);
      if (inCone) {
        if (player.moving) hearsPlayerInCone = true;
        seesPlayer = dToPlayer <= coneRange * 0.82;
      }
    } else {
      const coneRange = detectRange * visFactor * silenceMult;
      seesPlayer = isTargetInVisionCone(e, player.x, player.y, coneRange, obstacles);
    }

    // Glitch close-range static disruption only affects non-hidden players inside its forward cone
    if (e.type === EnemyType.GLITCH && seesPlayer && dToPlayer < 160) {
      ctx.onDisrupt(clamp((1 - dToPlayer / 160) * dt * 1.1, 0, 0.2));
    }
  }

  e.fov = baseFov; // restore base FOV so multipliers don't compound frame-over-frame

  // Harmless tutorial dummy: runs real directional vision + awareness states, never kills or hops
  if (e.isTutorialDummy) {
    if (seesPlayer || hearsPlayerInCone) {
      e.lastKnownX = player.x;
      e.lastKnownY = player.y;
      e.hasLastKnown = true;
      e.alertLevel = clamp(e.alertLevel + dt * 1.8, 0, 1);
      e.state = e.alertLevel >= 0.75 ? EnemyState.DETECT : EnemyState.SUSPICIOUS;
      e.angle = turnToward(e.angle, Math.atan2(player.y - e.y, player.x - e.x), 1.6, dt);
    } else {
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.7);
      if (e.alertLevel <= 0.1) e.state = EnemyState.PATROL;
      else if (e.alertLevel < 0.65) e.state = EnemyState.SUSPICIOUS;
    }
    return { caughtPlayer: false };
  }

  // Watcher stationary sweeping cone (Solar Watcher adds visible charging pulse cycle)
  if (e.type === EnemyType.WATCHER) {
    const sweepSpeed = 0.52 + diff.obstacleComplexity * 0.28;
    if (e.specialRole === 'solar_watcher' && !e.isTutorialDummy) {
      e.abilityCooldown = (e.abilityCooldown ?? 4.2) - dt;
      if ((e.abilityCharge ?? 0) > 0) {
        e.abilityCharge = (e.abilityCharge ?? 0) - dt;
        if ((e.abilityCharge ?? 0) <= 0) {
          ctx.onPulseAlert(e.x, e.y, detectRange * 0.92, 'amber');
          e.abilityCooldown = (5.4 + Math.random() * 1.8) * cooldownMult;
        }
      } else if ((e.abilityCooldown ?? 0) <= 0 && !playerHidden) {
        e.abilityCharge = 0.95; // clear charging telegraph before scan pulse
      }
    }
    if (playerHidden || !seesPlayer) {
      e.angle += sweepSpeed * dt * (e.specialRole === 'solar_watcher' && (e.abilityCharge ?? 0) > 0 ? 0.38 : 1);
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.75);
      if (e.state === EnemyState.DETECT || e.state === EnemyState.SUSPICIOUS) {
        e.state = EnemyState.IDLE;
      } else if (e.state === EnemyState.COOLDOWN) {
        e.stateTimer -= dt;
        if (e.stateTimer <= 0) e.state = EnemyState.IDLE;
      }
    } else {
      e.alertLevel = clamp(e.alertLevel + dt * 1.9 * diff.reactionSpeedScale, 0, 1);
      e.angle = turnToward(
        e.angle,
        Math.atan2(player.y - e.y, player.x - e.x),
        2.2,
        dt
      );
      if (e.alertLevel >= 0.3 && e.alertLevel < 0.98 && e.state === EnemyState.IDLE) {
        e.state = EnemyState.SUSPICIOUS;
      }
      if (e.alertLevel >= 0.98 && e.state !== EnemyState.COOLDOWN) {
        e.state = EnemyState.DETECT;
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
        ctx.onAlert(e, 'sight');
        ctx.onPulseAlert(e.x, e.y, 400, 'red');
        e.state = EnemyState.COOLDOWN;
        e.stateTimer = 4.5;
      }
    }
    // Hidden player is strictly immune to Watcher collision damage
    const caught =
      !playerHidden && dToPlayer < e.radius + player.radius - 3 && player.invulnTimer <= 0;
    return { caughtPlayer: caught };
  }

  // Phantom ambient phasing in static
  if (e.type === EnemyType.PHANTOM) {
    e.phaseTimer -= dt;
    if (e.phaseTimer <= 0) {
      const isVisibleNow = e.phaseAlpha > 0.5;
      e.phaseTimer = isVisibleNow ? 1.8 + Math.random() * 2.0 : 2.6 + Math.random() * 2.4;
      e.phaseAlpha = isVisibleNow ? 0.16 : 0.96;
    }
  }

  // Glitch erratic hop with telegraph (only uses lastKnown/patrol, never cheats on hidden/unseen player)
  if (e.type === EnemyType.GLITCH) {
    e.glitchTimer -= dt;
    if (e.glitchCharging) {
      e.glitchChargeTimer -= dt;
      e.glitchOffsetX = (Math.random() - 0.5) * 9;
      e.glitchOffsetY = (Math.random() - 0.5) * 9;
      if (e.glitchChargeTimer <= 0) {
        e.glitchCharging = false;
        e.glitchOffsetX = 0;
        e.glitchOffsetY = 0;
        const tx = e.hasLastKnown ? e.lastKnownX : e.patrolTargetX;
        const ty = e.hasLastKnown ? e.lastKnownY : e.patrolTargetY;
        const a = Math.atan2(ty - e.y, tx - e.x) + (Math.random() - 0.5) * 0.6;
        const hop = 60 + Math.random() * 44;
        e.x += Math.cos(a) * hop;
        e.y += Math.sin(a) * hop;
        resolveCircleObstacles(e, obstacles);
        e.hitFlash = 1;
        e.glitchTimer = Math.max(2.2, 4.2 - diff.obstacleComplexity * 1.1);
      }
    } else if (e.glitchTimer <= 0 && seesPlayer && !playerHidden) {
      e.glitchCharging = true;
      e.glitchChargeTimer = 0.58;
      ctx.onAlert(e, 'glitch');
    }
  }

  // False signal distraction for non-chasers
  if (
    ctx.falseSignal &&
    ctx.falseSignal.active &&
    !seesPlayer &&
    e.state !== EnemyState.CHASE
  ) {
    const dFalse = dist(e.x, e.y, ctx.falseSignal.x, ctx.falseSignal.y);
    if (dFalse < 460) {
      e.lastKnownX = ctx.falseSignal.x;
      e.lastKnownY = ctx.falseSignal.y;
      e.hasLastKnown = true;
      if (e.state === EnemyState.PATROL || e.state === EnemyState.IDLE) {
        e.state = EnemyState.SUSPICIOUS;
        e.stateTimer = 1.0;
      } else {
        e.state = EnemyState.INVESTIGATE;
        e.stateTimer = 4.0;
      }
    }
  }

  // Strict immediate drop of active pursuit lock when player becomes fully hidden
  if (playerHidden && (e.state === EnemyState.CHASE || e.state === EnemyState.DETECT)) {
    if (e.state === EnemyState.DETECT) {
      e.state = e.hasLastKnown ? EnemyState.INVESTIGATE : EnemyState.PATROL;
      e.stateTimer = 3.0;
      e.alertLevel = Math.min(e.alertLevel, 0.5);
    } else if (e.state === EnemyState.CHASE) {
      e.state = EnemyState.SEARCH;
      e.searchPoints = buildSearchPoints(e.lastKnownX, e.lastKnownY, diff.searchIntelligence);
      e.searchIndex = 0;
      e.stateTimer = 2.4;
      e.alertLevel = 0.55;
    }
  }

  const sawOrHeard = seesPlayer || hearsPlayerInCone;

  // 6-state Awareness Machine: Unaware (IDLE/PATROL) → Suspicious → Investigating → Detected (DETECT/CHASE) → Searching → Returning
  switch (e.state) {
    case EnemyState.IDLE: {
      e.stateTimer -= dt;
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.5);
      if (sawOrHeard) {
        e.state = EnemyState.DETECT;
        e.detectTimer = Math.max(0.32, 0.72 / diff.reactionSpeedScale);
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
      } else if (e.stateTimer <= 0) {
        pickPatrolTarget(e);
        e.state = EnemyState.PATROL;
      }
      break;
    }

    case EnemyState.PATROL: {
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.45);
      if (e.pauseTimer > 0) {
        e.pauseTimer -= dt;
        e.vx = 0;
        e.vy = 0;
        e.angle += Math.sin(time * 1.9 + e.id) * dt * 0.75;
      } else {
        const speedMult = e.type === EnemyType.PHANTOM ? 0.72 : 0.62;
        const weaveX = isErraticPatrol ? Math.cos(time * 2.1 + e.id * 1.7) * 58 : 0;
        const weaveY = isErraticPatrol ? Math.sin(time * 1.8 + e.id * 2.3) * 58 : 0;
        const d = moveToward(
          e,
          e.patrolTargetX + weaveX,
          e.patrolTargetY + weaveY,
          effectiveSpeed * speedMult * (isErraticPatrol ? 1.08 : 1),
          dt,
          obstacles,
          isErraticPatrol ? 3.6 : 2.6
        );
        e.stateTimer -= dt;
        if (d < 22 || e.stateTimer <= 0) {
          pickPatrolTarget(e, 220);
          e.stateTimer = (3.8 + Math.random() * 3.8) * patrolPauseMult;
          if (Math.random() < 0.45) {
            e.pauseTimer = (1.2 + Math.random() * 1.4) * patrolPauseMult;
          }
        }
      }
      if (sawOrHeard) {
        e.pauseTimer = 0;
        e.state = EnemyState.DETECT;
        e.detectTimer = Math.max(0.28, (0.68 / diff.reactionSpeedScale) * awareDelayMult);
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
      }
      break;
    }

    case EnemyState.SUSPICIOUS: {
      e.vx = 0;
      e.vy = 0;
      e.stateTimer -= dt * (isFastInvestigate ? 1.45 : 1);
      e.alertLevel = clamp(e.alertLevel, 0.3, 0.65);
      if (e.hasLastKnown) {
        const lookAng = Math.atan2(e.lastKnownY - e.y, e.lastKnownX - e.x);
        e.angle = turnToward(e.angle, lookAng, 2.0, dt);
      }
      if (sawOrHeard) {
        e.state = EnemyState.DETECT;
        e.detectTimer = Math.max(0.24, 0.5 / diff.reactionSpeedScale);
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
      } else if (e.stateTimer <= 0) {
        if (e.hasLastKnown) {
          e.state = EnemyState.INVESTIGATE;
          e.stateTimer = 4.2 * investDurMult;
        } else {
          e.state = EnemyState.RETURN;
          e.stateTimer = 4.0;
        }
      }
      break;
    }

    case EnemyState.DETECT: {
      e.alertLevel = clamp(e.alertLevel + dt * 2.3, 0, 1);
      e.detectTimer -= dt;
      if (e.hasLastKnown) {
        e.angle = turnToward(
          e.angle,
          Math.atan2(e.lastKnownY - e.y, e.lastKnownX - e.x),
          3.4,
          dt
        );
      }
      if (sawOrHeard) {
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
      }
      if (e.detectTimer <= 0) {
        if (sawOrHeard) {
          e.state = EnemyState.CHASE;
          e.wasChasingPlayer = true;
          e.stateTimer = 2.6 + diff.searchIntelligence * 1.4;
        } else {
          e.state = EnemyState.INVESTIGATE;
          e.stateTimer = 3.8;
        }
      }
      break;
    }

    case EnemyState.CHASE: {
      e.alertLevel = 1;
      if (sawOrHeard) {
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.hasLastKnown = true;
        e.stateTimer = 2.2 + diff.searchIntelligence * 1.5;
        if (e.type === EnemyType.PHANTOM) e.phaseAlpha = 1;
      } else {
        e.stateTimer -= dt;
      }

      const dTarget = moveToward(e, e.lastKnownX, e.lastKnownY, effectiveSpeed, dt, obstacles, 4.2);

      if ((!sawOrHeard && dTarget < 24) || e.stateTimer <= 0) {
        e.state = EnemyState.SEARCH;
        e.searchPoints = buildSearchPoints(e.lastKnownX, e.lastKnownY, diff.searchIntelligence);
        e.searchIndex = 0;
        e.stateTimer = 2.4;
      }
      break;
    }

    case EnemyState.INVESTIGATE: {
      e.alertLevel = clamp(e.alertLevel, 0.42, 0.78);
      const dTarget = moveToward(
        e,
        e.lastKnownX,
        e.lastKnownY,
        effectiveSpeed * (isFastInvestigate ? 0.96 : 0.82),
        dt,
        obstacles,
        isFastInvestigate ? 3.8 : 3.0
      );
      e.stateTimer -= dt;
      if (sawOrHeard) {
        e.state = EnemyState.DETECT;
        e.detectTimer = Math.max(0.22, 0.46 / diff.reactionSpeedScale);
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
      } else if (dTarget < 28 || e.stateTimer <= 0) {
        e.state = EnemyState.SEARCH;
        e.searchPoints = buildSearchPoints(e.lastKnownX, e.lastKnownY, diff.searchIntelligence);
        e.searchIndex = 0;
        e.stateTimer = 2.4;
      }
      break;
    }

    case EnemyState.SEARCH: {
      e.alertLevel = Math.max(0.25, e.alertLevel - dt * 0.16);
      if (sawOrHeard) {
        e.state = EnemyState.CHASE;
        e.wasChasingPlayer = true;
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        e.stateTimer = 2.4 + diff.searchIntelligence * 1.4;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
        break;
      }

      const pt = e.searchPoints[e.searchIndex];
      if (!pt) {
        if (e.wasChasingPlayer) {
          e.wasChasingPlayer = false;
          ctx.onEscape(e);
        }
        e.state = EnemyState.RETURN;
        e.stateTimer = 5.0;
        break;
      }
      const d = moveToward(
        e,
        pt.x,
        pt.y,
        effectiveSpeed * (isFastInvestigate ? 0.82 : 0.68),
        dt,
        obstacles,
        isFastInvestigate ? 3.4 : 2.8
      );
      e.stateTimer -= dt;
      if (d < 20 || e.stateTimer <= 0) {
        e.searchIndex++;
        e.stateTimer = 2.0 + Math.sin(time + e.id) * 0.4;
      }
      break;
    }

    case EnemyState.RETURN: {
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.35);
      const d = moveToward(
        e,
        e.patrolOriginX,
        e.patrolOriginY,
        effectiveSpeed * 0.58,
        dt,
        obstacles,
        2.5
      );
      e.stateTimer -= dt;
      if (sawOrHeard) {
        e.state = EnemyState.DETECT;
        e.detectTimer = Math.max(0.26, 0.62 / diff.reactionSpeedScale);
        e.lastKnownX = player.x;
        e.lastKnownY = player.y;
        ctx.onAlert(e, hearsPlayerInCone && !seesPlayer ? 'sound' : 'sight');
      } else if (d < 35 || e.stateTimer <= 0) {
        pickPatrolTarget(e);
        e.state = EnemyState.PATROL;
        e.stateTimer = 3.0;
      }
      break;
    }

    case EnemyState.COOLDOWN: {
      e.alertLevel = Math.max(0, e.alertLevel - dt * 0.5);
      e.stateTimer -= dt;
      if (e.stateTimer <= 0) {
        pickPatrolTarget(e);
        e.state = EnemyState.PATROL;
      }
      break;
    }
  }

  // STRICT HIDDEN-STATE IMMUNITY: enemy contact cannot damage or kill a hidden player.
  // Also, colliding while completely behind an unaware enemy does NOT grant 360-degree vision.
  const caught =
    !playerHidden &&
    player.invulnTimer <= 0 &&
    !e.glitchCharging &&
    (e.state === EnemyState.CHASE || e.state === EnemyState.DETECT || seesPlayer) &&
    dist(e.x, e.y, player.x, player.y) < e.radius + player.radius - 3;

  return { caughtPlayer: caught };
}
