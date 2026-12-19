import {
  ChunkData,
  DifficultyParams,
  DistortionZone,
  Obstacle,
  Rect,
  ResourceItem,
  ResourceType,
  Vec2,
} from './types';
import { clamp, hashCoords, mulberry32 } from './rng';
import { REGION_META, getRegionForChunk } from './progression';
import { getFrequencyWorldForChunk } from './regions';

export const CHUNK_SIZE = 720;
export const ACTIVE_CHUNK_RADIUS = 2; // 5x5 grid around player
export const UNLOAD_CHUNK_RADIUS = 3;

export function chunkKey(cx: number, cy: number): string {
  return `${cx},${cy}`;
}

export function worldToChunk(x: number, y: number): { cx: number; cy: number } {
  return {
    cx: Math.floor(x / CHUNK_SIZE),
    cy: Math.floor(y / CHUNK_SIZE),
  };
}

function rectsOverlap(a: Rect, b: Rect, padding = 0): boolean {
  return (
    a.x - padding < b.x + b.w &&
    a.x + a.w + padding > b.x &&
    a.y - padding < b.y + b.h &&
    a.y + a.h + padding > b.y
  );
}

export function pointInAnyObstacle(x: number, y: number, obstacles: Obstacle[], pad = 16): boolean {
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.solid === false) continue;
    if (x >= o.x - pad && x <= o.x + o.w + pad && y >= o.y - pad && y <= o.y + o.h + pad) {
      return true;
    }
  }
  return false;
}

/**
 * Generates a single procedural chunk with guaranteed navigable border passages
 * and central clearance so no player can ever become trapped.
 */
export function generateChunk(
  worldSeed: number,
  cx: number,
  cy: number,
  diff: DifficultyParams
): ChunkData {
  const seed = hashCoords(worldSeed, cx, cy, 101);
  const rand = mulberry32(seed);
  const key = chunkKey(cx, cy);
  const ox = cx * CHUNK_SIZE;
  const oy = cy * CHUNK_SIZE;
  const region = getRegionForChunk(worldSeed, cx, cy);
  const worldSpec = getFrequencyWorldForChunk(worldSeed, cx, cy);
  const hazardType = worldSpec.gameplay.hazardType;
  const hazardFreq = worldSpec.gameplay.hazardFrequency;

  const isSpawnChunk = cx === 0 && cy === 0;
  const obstacles: Obstacle[] = [];
  const distortionZones: DistortionZone[] = [];
  const resources: ResourceItem[] = [];
  const safeSpots: Vec2[] = [];

  // Always reserve outer border corridor (margin 70px) so adjacent chunks connect smoothly
  const margin = 76;
  const innerMin = margin;
  const innerMax = CHUNK_SIZE - margin;

  // Choose archetype
  let archetype: ChunkData['archetype'] = 'open';
  if (isSpawnChunk) {
    archetype = 'open';
  } else {
    const r = rand();
    const complexity = diff.obstacleComplexity;
    if (r < 0.22 - complexity * 0.08) archetype = 'open';
    else if (r < 0.42) archetype = 'corridor';
    else if (r < 0.58) archetype = 'hiding_alcoves';
    else if (r < 0.74) archetype = 'static_zone';
    else if (r < 0.89) archetype = 'signal_field';
    else archetype = 'moving_blocks';
  }

  const addObstacle = (
    lx: number,
    ly: number,
    w: number,
    h: number,
    kind: Obstacle['kind'],
    extra: Partial<Obstacle> = {}
  ): boolean => {
    const x = Math.round(ox + clamp(lx, innerMin, innerMax - w));
    const y = Math.round(oy + clamp(ly, innerMin, innerMax - h));
    const rect: Rect = { x, y, w, h };

    // Keep spawn center open
    if (isSpawnChunk) {
      const centerClear: Rect = { x: -160, y: -160, w: 320, h: 320 };
      if (rectsOverlap(rect, centerClear, 24)) return false;
    }

    // Ensure minimum gap between solid obstacles so player (r=14) & enemies (r<=20) always pass
    const minGap = 76;
    for (let i = 0; i < obstacles.length; i++) {
      if (rectsOverlap(rect, obstacles[i], minGap)) return false;
    }

    obstacles.push({
      id: `${key}-o-${obstacles.length}`,
      x,
      y,
      w,
      h,
      kind,
      seed: Math.floor(rand() * 1_000_000),
      ...extra,
    });
    return true;
  };

  if (isSpawnChunk) {
    // Frame the opening clearing with 4 distant corner pillars for immediate spatial landmarking
    const pSize = 44;
    addObstacle(120, 120, pSize, pSize, 'pillar');
    addObstacle(CHUNK_SIZE - 164, 120, pSize, pSize, 'pillar');
    addObstacle(120, CHUNK_SIZE - 164, pSize, pSize, 'pillar');
    addObstacle(CHUNK_SIZE - 164, CHUNK_SIZE - 164, pSize, pSize, 'pillar');

    // One welcoming Signal Fragment visibly placed nearby so players discover pickups naturally
    resources.push({
      id: `${key}-r-0`,
      x: ox + CHUNK_SIZE * 0.5 + 150,
      y: oy + CHUNK_SIZE * 0.5 - 35,
      type: ResourceType.SIGNAL_FRAGMENT,
      collected: false,
      pulsePhase: 0,
      chunkKey: key,
      riskTier: 0,
    });
  } else {
    switch (archetype) {
      case 'open': {
        const count = 2 + Math.floor(rand() * (2 + diff.obstacleComplexity * 2));
        for (let i = 0; i < count; i++) {
          const w = 38 + rand() * 54;
          const h = 38 + rand() * 54;
          addObstacle(
            innerMin + rand() * (innerMax - innerMin - w),
            innerMin + rand() * (innerMax - innerMin - h),
            w,
            h,
            'pillar'
          );
        }
        break;
      }

      case 'corridor': {
        // Two staggered parallel walls creating a tense lane with side escape gaps
        const horizontal = rand() < 0.5;
        const wallLen = 190 + rand() * 110;
        const wallThick = 28;
        if (horizontal) {
          addObstacle(130, 195, wallLen, wallThick, 'block');
          addObstacle(CHUNK_SIZE - 130 - wallLen, 495, wallLen, wallThick, 'block');
          addObstacle(275, 345, 160, wallThick, 'block');
        } else {
          addObstacle(195, 130, wallThick, wallLen, 'block');
          addObstacle(495, CHUNK_SIZE - 130 - wallLen, wallThick, wallLen, 'block');
          addObstacle(345, 275, wallThick, 160, 'block');
        }
        // Scatter 1-2 extra small blocks at higher complexity
        if (diff.obstacleComplexity > 0.45) {
          addObstacle(
            innerMin + rand() * (innerMax - innerMin - 48),
            innerMin + rand() * (innerMax - innerMin - 48),
            44,
            44,
            'pillar'
          );
        }
        break;
      }

      case 'hiding_alcoves': {
        // L-shaped broken signal walls offering line-of-sight breaks
        const slots = [
          { x: 140, y: 150 },
          { x: 430, y: 150 },
          { x: 140, y: 420 },
          { x: 430, y: 420 },
        ];
        for (const s of slots) {
          if (rand() < 0.85) {
            const w = 120;
            const h = 26;
            const added = addObstacle(s.x, s.y, w, h, 'alcove');
            if (added) {
              safeSpots.push({ x: ox + s.x + w * 0.5, y: oy + s.y + 52 });
            }
          }
        }
        break;
      }

      case 'static_zone': {
        // Fewer walls, 1-2 persistent static distortion zones that scramble visibility transitions
        const zoneCount = 1 + (rand() < 0.35 + diff.obstacleComplexity * 0.3 ? 1 : 0);
        for (let i = 0; i < zoneCount; i++) {
          distortionZones.push({
            id: `${key}-dz-${i}`,
            x: ox + 170 + rand() * (CHUNK_SIZE - 340),
            y: oy + 170 + rand() * (CHUNK_SIZE - 340),
            radius: 95 + rand() * 55,
            strength: 0.55 + diff.obstacleComplexity * 0.35,
            phase: rand() * Math.PI * 2,
            temporary: false,
            life: 0,
            maxLife: 0,
          });
        }
        for (let i = 0; i < 3; i++) {
          const w = 48 + rand() * 64;
          const h = 32 + rand() * 44;
          addObstacle(
            innerMin + rand() * (innerMax - innerMin - w),
            innerMin + rand() * (innerMax - innerMin - h),
            w,
            h,
            'pillar'
          );
        }
        break;
      }

      case 'signal_field': {
        // Grid of spaced pillars with clear diagonal sightlines
        const count = 4 + (diff.obstacleComplexity > 0.55 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const col = i % 2;
          const row = Math.floor(i / 2);
          const lx = 155 + col * 270 + (rand() - 0.5) * 60;
          const ly = 150 + row * 200 + (rand() - 0.5) * 50;
          addObstacle(lx, ly, 58, 58, 'pillar');
        }
        if (rand() < 0.55) {
          distortionZones.push({
            id: `${key}-dz-0`,
            x: ox + CHUNK_SIZE * 0.5,
            y: oy + CHUNK_SIZE * 0.5,
            radius: 110,
            strength: 0.5,
            phase: rand() * Math.PI * 2,
            temporary: false,
            life: 0,
            maxLife: 0,
          });
        }
        break;
      }

      case 'moving_blocks': {
        // Slow analog sliding signal barriers with generous bypass lanes
        const count = 1 + (diff.obstacleComplexity > 0.5 && rand() < 0.7 ? 1 : 0);
        for (let i = 0; i < count; i++) {
          const axis: 'x' | 'y' = i % 2 === 0 ? 'x' : 'y';
          const w = axis === 'x' ? 92 : 28;
          const h = axis === 'x' ? 28 : 92;
          const lx = axis === 'x' ? CHUNK_SIZE * 0.5 - w * 0.5 : 220 + i * 220;
          const ly = axis === 'x' ? 230 + i * 220 : CHUNK_SIZE * 0.5 - h * 0.5;
          const baseX = ox + lx;
          const baseY = oy + ly;
          obstacles.push({
            id: `${key}-mv-${i}`,
            x: baseX,
            y: baseY,
            w,
            h,
            kind: 'moving',
            seed: Math.floor(rand() * 1_000_000),
            baseX,
            baseY,
            axis,
            amplitude: 95 + rand() * 55,
            speed: 0.45 + rand() * 0.35 + diff.obstacleComplexity * 0.25,
            phase: rand() * Math.PI * 2,
          });
        }
        // Static anchor pillars near corners
        addObstacle(125, 125, 44, 44, 'pillar');
        addObstacle(CHUNK_SIZE - 169, CHUNK_SIZE - 169, 44, 44, 'pillar');
        break;
      }
    }

    // Procedural resources with region-driven spawn rates & rare frequency weighting
    const spawnChance = 0.62 * diff.resourceChanceScale * worldSpec.gameplay.resourceSpawnMult;
    const maxItems = rand() < 0.3 * diff.resourceChanceScale * worldSpec.gameplay.resourceSpawnMult ? 2 : 1;
    if (rand() < Math.min(0.95, spawnChance)) {
      for (let i = 0; i < maxItems; i++) {
        let placed = false;
        for (let attempt = 0; attempt < 12 && !placed; attempt++) {
          const rx = ox + 110 + rand() * (CHUNK_SIZE - 220);
          const ry = oy + 110 + rand() * (CHUNK_SIZE - 220);
          if (!pointInAnyObstacle(rx, ry, obstacles, 34)) {
            const tr = rand();
            const isSolar = hazardType === 'solar_interference';
            const type =
              tr < (isSolar ? 0.36 : 0.5)
                ? ResourceType.SIGNAL_FRAGMENT
                : tr < (isSolar ? 0.68 : 0.8)
                  ? ResourceType.STABILITY_SHARD
                  : ResourceType.STATIC_CELL;
            resources.push({
              id: `${key}-r-${i}`,
              x: rx,
              y: ry,
              type,
              collected: false,
              pulsePhase: rand() * Math.PI * 2,
              chunkKey: key,
              riskTier: archetype === 'static_zone' || archetype === 'moving_blocks' ? 2 : 1,
            });
            placed = true;
          }
        }
      }
    }

    // Region-specific environmental hazards driven by FrequencyWorldSpec.gameplay
    if (hazardType === 'freezing_zone' && rand() < hazardFreq) {
      const fCount = rand() < 0.45 ? 2 : 1;
      for (let i = 0; i < fCount; i++) {
        distortionZones.push({
          id: `${key}-frz-${i}`,
          x: ox + 150 + rand() * (CHUNK_SIZE - 300),
          y: oy + 150 + rand() * (CHUNK_SIZE - 300),
          radius: 95 + rand() * 55,
          strength: 0.72,
          phase: rand() * Math.PI * 2,
          temporary: false,
          life: 0,
          maxLife: 0,
          zoneKind: 'frost',
        });
      }
    } else if (hazardType === 'solar_interference' && rand() < hazardFreq) {
      distortionZones.push({
        id: `${key}-sol-0`,
        x: ox + 160 + rand() * (CHUNK_SIZE - 320),
        y: oy + 160 + rand() * (CHUNK_SIZE - 320),
        radius: 105 + rand() * 55,
        strength: 0.78,
        phase: rand() * Math.PI * 2,
        temporary: false,
        life: 0,
        maxLife: 0,
        zoneKind: 'solar',
      });
    } else if (hazardType === 'illusion_nodes' && rand() < hazardFreq) {
      const rx = ox + 130 + rand() * (CHUNK_SIZE - 260);
      const ry = oy + 130 + rand() * (CHUNK_SIZE - 260);
      if (!pointInAnyObstacle(rx, ry, obstacles, 30)) {
        resources.push({
          id: `${key}-ill-0`,
          x: rx,
          y: ry,
          type: ResourceType.STATIC_CELL,
          collected: false,
          pulsePhase: rand() * Math.PI * 2,
          chunkKey: key,
          riskTier: 0,
          isIllusion: true,
        });
      }
    } else if (hazardType === 'shifting_paths' && rand() < hazardFreq) {
      // Convert one obstacle or add a predictable phasing barrier
      if (obstacles.length > 0 && rand() < 0.7) {
        const target = obstacles[Math.floor(rand() * obstacles.length)];
        target.kind = 'shifting';
        target.shiftPeriod = 6.5 + rand() * 3.0;
        target.shiftPhase = rand() * Math.PI * 2;
        target.solid = true;
      } else {
        addObstacle(
          160 + rand() * 300,
          160 + rand() * 300,
          110,
          28,
          'shifting',
          {
            shiftPeriod: 7.0,
            shiftPhase: rand() * Math.PI * 2,
            solid: true,
          }
        );
      }
      distortionZones.push({
        id: `${key}-echo-0`,
        x: ox + 180 + rand() * (CHUNK_SIZE - 360),
        y: oy + 180 + rand() * (CHUNK_SIZE - 360),
        radius: 82 + rand() * 36,
        strength: 0.55,
        phase: rand() * Math.PI * 2,
        temporary: false,
        life: 0,
        maxLife: 0,
        zoneKind: 'echo',
      });
    }
  }

  return {
    key,
    cx,
    cy,
    region,
    archetype,
    obstacles,
    distortionZones,
    resources,
    safeSpots,
    discovered: isSpawnChunk,
    difficultyAtGen: diff.score,
    seed,
    genAlpha: isSpawnChunk ? 1 : 0,
    noiseBias: REGION_META[region].noiseBias + (rand() - 0.5) * 0.14,
  };
}

export function updateMovingObstacles(chunks: Iterable<ChunkData>, time: number): void {
  for (const chunk of chunks) {
    for (let i = 0; i < chunk.obstacles.length; i++) {
      const o = chunk.obstacles[i];
      if (o.kind === 'shifting') {
        const period = o.shiftPeriod ?? 7.0;
        const wave = Math.sin((time / period) * Math.PI * 2 + (o.shiftPhase ?? 0));
        o.solid = wave > -0.25; // open ~38% of each cycle with clear visual warning
        continue;
      }
      if (o.kind !== 'moving' || o.baseX === undefined || o.baseY === undefined) continue;
      const offset = Math.sin(time * (o.speed ?? 0.6) + (o.phase ?? 0)) * (o.amplitude ?? 90);
      if (o.axis === 'x') {
        o.x = o.baseX + offset;
      } else {
        o.y = o.baseY + offset;
      }
    }
  }
}

/**
 * Resolves a circle vs AABB obstacle list smoothly with sliding.
 */
export function resolveCircleObstacles(
  entity: { x: number; y: number; radius: number },
  obstacles: Obstacle[]
): boolean {
  let collided = false;
  const r = entity.radius;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.solid === false) continue;
    const closestX = clamp(entity.x, o.x, o.x + o.w);
    const closestY = clamp(entity.y, o.y, o.y + o.h);
    const dx = entity.x - closestX;
    const dy = entity.y - closestY;
    const dSq = dx * dx + dy * dy;

    if (dSq < r * r) {
      collided = true;
      if (dSq > 0.0001) {
        const d = Math.sqrt(dSq);
        const overlap = r - d;
        entity.x += (dx / d) * overlap;
        entity.y += (dy / d) * overlap;
      } else {
        // Inside rect center fallback: push out along shallowest axis
        const left = entity.x - o.x;
        const right = o.x + o.w - entity.x;
        const top = entity.y - o.y;
        const bottom = o.y + o.h - entity.y;
        const m = Math.min(left, right, top, bottom);
        if (m === left) entity.x = o.x - r;
        else if (m === right) entity.x = o.x + o.w + r;
        else if (m === top) entity.y = o.y - r;
        else entity.y = o.y + o.h + r;
      }
    }
  }
  return collided;
}

/**
 * Simple segment-vs-AABB line-of-sight test so obstacles block visual detection.
 */
export function hasLineOfSight(
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  obstacles: Obstacle[]
): boolean {
  const dx = x2 - x1;
  const dy = y2 - y1;
  for (let i = 0; i < obstacles.length; i++) {
    const o = obstacles[i];
    if (o.solid === false) continue;
    // Slab method
    let tmin = 0;
    let tmax = 1;
    if (Math.abs(dx) < 1e-6) {
      if (x1 < o.x || x1 > o.x + o.w) continue;
    } else {
      const inv = 1 / dx;
      let t1 = (o.x - x1) * inv;
      let t2 = (o.x + o.w - x1) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    if (Math.abs(dy) < 1e-6) {
      if (y1 < o.y || y1 > o.y + o.h) continue;
    } else {
      const inv = 1 / dy;
      let t1 = (o.y - y1) * inv;
      let t2 = (o.y + o.h - y1) * inv;
      if (t1 > t2) {
        const tmp = t1;
        t1 = t2;
        t2 = tmp;
      }
      tmin = Math.max(tmin, t1);
      tmax = Math.min(tmax, t2);
      if (tmin > tmax) continue;
    }
    return false;
  }
  return true;
}
