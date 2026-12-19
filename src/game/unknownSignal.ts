import { Obstacle, UnknownSignal, UnknownSignalKind } from './types';
import { pointInAnyObstacle } from './world';

let signalSeq = 1;

export const LORE_FRAGMENTS: string[] = [
  'LOG 01 — The signal was never lost. It simply shifted out of human hearing.',
  'LOG 02 — Every moving silhouette leaves a warm wake across the dead channel.',
  'LOG 03 — Early listeners swore the snow moved before the cameras were turned on.',
  'LOG 04 — When we tuned past channel zero, the colors started whispering back.',
  'LOG 05 — The Seekers are not hunting us. They are erasing interference.',
  'LOG 06 — A beacon built at the edge of two frequencies can fold time into echo.',
  'LOG 07 — If your radar detects a pulse with no tower attached, hold your breath.',
  'LOG 08 — One listener vanished into the emerald band and still sends coordinates.',
  'LOG 09 — Stillness does not hide you. It reminds the world you were never there.',
  'LOG 10 — The broadcast keeps climbing higher frequencies because something answers it.',
];

export interface SignalDiscoveryMeta {
  kicker: string;
  title: string;
  subtitle: string;
  accent: string;
}

export const SIGNAL_EVENT_WEIGHTS: Array<{ kind: UnknownSignalKind; weight: number }> = [
  { kind: UnknownSignalKind.RARE_ENERGY_CORE, weight: 18 },
  { kind: UnknownSignalKind.SECRET_CACHE, weight: 18 },
  { kind: UnknownSignalKind.LOST_TRANSMISSION, weight: 15 },
  { kind: UnknownSignalKind.STATIC_ANOMALY, weight: 14 },
  { kind: UnknownSignalKind.NEW_ABILITY, weight: 11 },
  { kind: UnknownSignalKind.ABANDONED_TRANSMITTER, weight: 10 },
  { kind: UnknownSignalKind.ELITE_ENEMY, weight: 9 },
  { kind: UnknownSignalKind.HIDDEN_REGION, weight: 5 },
];

export function pickUnknownSignalKind(lastKind: UnknownSignalKind | null): UnknownSignalKind {
  const pool = SIGNAL_EVENT_WEIGHTS.filter((entry) => entry.kind !== lastKind);
  const total = pool.reduce((sum, e) => sum + e.weight, 0);
  let roll = Math.random() * total;
  for (let i = 0; i < pool.length; i++) {
    roll -= pool[i].weight;
    if (roll <= 0) return pool[i].kind;
  }
  return UnknownSignalKind.RARE_ENERGY_CORE;
}

/**
 * Generates a reachable Unknown Signal outside the active camera viewport,
 * guaranteed not to spawn inside solid walls/obstacles.
 */
export function spawnUnknownSignal(
  playerX: number,
  playerY: number,
  obstacles: Obstacle[],
  existing: UnknownSignal[],
  lastKind: UnknownSignalKind | null,
  time: number
): UnknownSignal | null {
  const minDist = 760;
  const maxDist = 1480;

  for (let attempt = 0; attempt < 24; attempt++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = minDist + Math.random() * (maxDist - minDist);
    const x = playerX + Math.cos(angle) * dist;
    const y = playerY + Math.sin(angle) * dist;

    // Keep clear of obstacles
    if (pointInAnyObstacle(x, y, obstacles, 42)) continue;

    // Keep well separated from other active unknown signals
    let tooClose = false;
    for (let i = 0; i < existing.length; i++) {
      if (Math.hypot(existing[i].x - x, existing[i].y - y) < 520) {
        tooClose = true;
        break;
      }
    }
    if (tooClose) continue;

    return {
      id: `usig-${signalSeq++}`,
      x,
      y,
      kind: pickUnknownSignalKind(lastKind),
      phase: Math.random() * Math.PI * 2,
      intensity: 0.15,
      discovered: false,
      spawnTime: time,
    };
  }
  return null;
}

export function getDiscoveryMeta(
  kind: UnknownSignalKind,
  extra?: { loreText?: string; regionName?: string }
): SignalDiscoveryMeta {
  switch (kind) {
    case UnknownSignalKind.RARE_ENERGY_CORE:
      return {
        kicker: 'UNKNOWN SIGNAL DISCOVERED',
        title: 'RARE ENERGY CORE',
        subtitle: '+65 Signal Data · Energy surge stabilized',
        accent: '#ffe38a',
      };
    case UnknownSignalKind.HIDDEN_REGION:
      return {
        kicker: 'HIDDEN FREQUENCY DETECTED',
        title: extra?.regionName ?? 'HIDDEN REGION UNLOCKED',
        subtitle: 'Secret static spectrum added to Region Archive',
        accent: '#7ce8ff',
      };
    case UnknownSignalKind.ELITE_ENEMY:
      return {
        kicker: 'SIGNAL WARNING',
        title: 'ELITE SIGNAL DETECTED',
        subtitle: 'High-value hunter materialized nearby',
        accent: '#ff5d6c',
      };
    case UnknownSignalKind.LOST_TRANSMISSION:
      return {
        kicker: 'LOST TRANSMISSION DECODED',
        title: 'ARCHIVE FRAGMENT SAVED',
        subtitle: extra?.loreText ?? 'Broadcast fragment archived',
        accent: '#d8b4ff',
      };
    case UnknownSignalKind.NEW_ABILITY:
      return {
        kicker: 'EXPERIMENTAL FREQUENCY',
        title: 'SIGNAL OVERDRIVE',
        subtitle: '14s: +Speed · 2x Pulse Recharge · Shield Charge',
        accent: '#6ef5a4',
      };
    case UnknownSignalKind.ABANDONED_TRANSMITTER:
      return {
        kicker: 'SIGNAL DISCOVERED',
        title: 'ABANDONED TRANSMITTER',
        subtitle: 'Dormant tower linked · +50 Signal Data',
        accent: '#9ee6ff',
      };
    case UnknownSignalKind.STATIC_ANOMALY:
      return {
        kicker: 'DISTORTION RIFT',
        title: 'STATIC ANOMALY',
        subtitle: 'Local field unstable · +40 Signal Data bonus',
        accent: '#f08ce8',
      };
    case UnknownSignalKind.SECRET_CACHE:
      return {
        kicker: 'HIDDEN CACHE FOUND',
        title: 'SECRET SUPPLY CACHE',
        subtitle: 'Stability restored · Shield charge · +45 Data',
        accent: '#ffffff',
      };
  }
}
