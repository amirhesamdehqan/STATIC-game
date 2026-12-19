import { DifficultyParams, EnemyType } from './types';
import { clamp } from './rng';

/**
 * Computes unbounded infinite difficulty score:
 * Difficulty = 1 + (SurvivalTime / 60)^0.85
 * Individual gameplay parameters scale asymptotically while strictly
 * preserving the player's ~7% speed advantage (150 vs 140 base units/s).
 */
export function computeDifficultyScore(survivalTime: number): number {
  return 1 + Math.pow(Math.max(0, survivalTime) / 60, 0.85);
}

export function evaluateDifficulty(survivalTime: number): DifficultyParams {
  const t = Math.max(0, survivalTime);
  const score = computeDifficultyScore(t);
  const tier = Math.floor(t / 30);

  const asymptote = (halfLifeSec: number) => 1 - Math.exp(-t / halfLifeSec);

  // Strictly capped so ordinary enemy speed (140 * scale) NEVER reaches player speed (150)
  // Max scale = 1.045 => 140 * 1.045 = 146.3 units/s (player still retains speed edge forever)
  const enemySpeedScale = 1 + 0.045 * asymptote(720);
  const detectionRangeScale = 1 + 0.48 * asymptote(460);
  const reactionSpeedScale = 1 + 1.05 * asymptote(380);
  const searchIntelligence = 0.3 + 0.7 * asymptote(400);
  const spawnInterval = Math.max(6.0, 20 - 14 * asymptote(360));
  const maxEnemies = Math.min(30, 3 + Math.floor(t / 24) + Math.floor(Math.sqrt(score) * 1.5));
  const eventInterval = Math.max(18, 46 - 28 * asymptote(520));
  const obstacleComplexity = clamp(0.18 + 0.82 * asymptote(450), 0.18, 1);
  const campStageInterval = Math.max(3.5, 5.0 - 1.5 * asymptote(600));
  const resourceChanceScale = Math.max(0.55, 1.0 - 0.45 * asymptote(900));

  // Progressive enemy mix milestones (not fixed level boundaries)
  const seekerW = 1.0;
  const listenerW = t < 60 ? 0 : t < 150 ? 0.35 : 0.72 + 0.35 * asymptote(480);
  const watcherW = t < 160 ? 0 : t < 240 ? 0.25 : 0.48 + 0.35 * asymptote(600);
  const phantomW = t < 320 ? 0 : t < 440 ? 0.25 : 0.5 + 0.45 * asymptote(750);
  const glitchW = t < 480 ? 0 : t < 900 ? 0.15 + 0.2 * asymptote(900) : 0.38 + 0.32 * asymptote(1200);

  return {
    score,
    tier,
    enemySpeedScale,
    detectionRangeScale,
    reactionSpeedScale,
    searchIntelligence,
    spawnInterval,
    maxEnemies,
    eventInterval,
    obstacleComplexity,
    specialEnemyWeights: {
      [EnemyType.SEEKER]: seekerW,
      [EnemyType.LISTENER]: listenerW,
      [EnemyType.WATCHER]: watcherW,
      [EnemyType.PHANTOM]: phantomW,
      [EnemyType.GLITCH]: glitchW,
    },
    campStageInterval,
    resourceChanceScale,
  };
}

export function pickWeightedEnemyType(
  params: DifficultyParams,
  rand: () => number,
  allowWatcher = true
): EnemyType {
  const entries: [EnemyType, number][] = [
    [EnemyType.SEEKER, params.specialEnemyWeights[EnemyType.SEEKER]],
    [EnemyType.LISTENER, params.specialEnemyWeights[EnemyType.LISTENER]],
    [EnemyType.WATCHER, allowWatcher ? params.specialEnemyWeights[EnemyType.WATCHER] : 0],
    [EnemyType.PHANTOM, params.specialEnemyWeights[EnemyType.PHANTOM]],
    [EnemyType.GLITCH, params.specialEnemyWeights[EnemyType.GLITCH]],
  ];
  const total = entries.reduce((sum, [, w]) => sum + w, 0);
  if (total <= 0) return EnemyType.SEEKER;
  let roll = rand() * total;
  for (const [type, weight] of entries) {
    roll -= weight;
    if (roll <= 0) return type;
  }
  return EnemyType.SEEKER;
}
