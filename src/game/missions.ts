import {
  ActiveMission,
  MissionType,
  ObjectiveKind,
  RegionType,
  WorldObjective,
} from './types';
import { REGION_META } from './progression';
import { FrequencyWorldSpec } from './regions';

let objSeq = 1;

export function nextObjectiveId(prefix: string): string {
  return `${prefix}-${objSeq++}`;
}

export interface MissionSpawnResult {
  mission: ActiveMission;
  objectives: WorldObjective[];
  spawnElite?: { x: number; y: number };
}

/**
 * Generates endless, varied procedural missions anchored around the player's
 * current world coordinates so every completed objective flows seamlessly into the next.
 */
export function createProceduralMission(
  missionNumber: number,
  originX: number,
  originY: number,
  region: RegionType,
  rankIndex: number,
  maxCapacity: number,
  world?: FrequencyWorldSpec
): MissionSpawnResult {
  const pool: MissionType[] =
    missionNumber === 1
      ? [MissionType.SIGNAL_RECOVERY]
      : [
          MissionType.SIGNAL_RECOVERY,
          MissionType.TRANSMITTER_ACTIVATION,
          MissionType.LOST_SIGNAL,
          MissionType.DANGEROUS_TERRITORY,
          MissionType.SIGNAL_STABILIZATION,
          MissionType.ANOMALY_INVESTIGATION,
          MissionType.ELITE_HUNT,
        ];

  const type = pool[(missionNumber === 1 ? 0 : Math.floor(Math.random() * pool.length))];
  const objectives: WorldObjective[] = [];
  const scale = (1 + rankIndex * 0.2 + (missionNumber - 1) * 0.12) * (world ? world.difficultyMult * 0.92 : 1);
  const rewardData = Math.round(45 * scale);
  const rewardScore = Math.round(600 * scale);
  const regionLabel = world ? world.name : REGION_META[region].label;
  const prefix = world ? world.missionPrefix : 'Signal';

  const placeAt = (minD: number, maxD: number, baseAngle?: number) => {
    const a = baseAngle !== undefined ? baseAngle : Math.random() * Math.PI * 2;
    const d = minD + Math.random() * (maxD - minD);
    return { x: originX + Math.cos(a) * d, y: originY + Math.sin(a) * d };
  };

  switch (type) {
    case MissionType.SIGNAL_RECOVERY: {
      const target = Math.min(maxCapacity, 2 + (missionNumber > 2 ? 1 : 0));
      for (let i = 0; i < target; i++) {
        const ang = (i / target) * Math.PI * 2 + Math.random() * 0.7;
        const p = placeAt(i === 0 && missionNumber === 1 ? 260 : 340, i === 0 && missionNumber === 1 ? 360 : 740, ang);
        objectives.push({
          id: nextObjectiveId('core'),
          kind: ObjectiveKind.SIGNAL_CORE,
          x: p.x,
          y: p.y,
          label: `SIGNAL CORE`,
          completed: false,
          active: true,
          requiresCores: 0,
          pulsePhase: Math.random() * Math.PI * 2,
          rewardData: 18,
        });
      }
      const tp = placeAt(580, 960);
      objectives.push({
        id: nextObjectiveId('tx'),
        kind: ObjectiveKind.TRANSMITTER,
        x: tp.x,
        y: tp.y,
        label: 'SIGNAL TRANSMITTER',
        completed: false,
        active: false, // unlocks once cores collected
        requiresCores: target,
        pulsePhase: 0,
        rewardData: 30,
      });
      return {
        mission: {
          id: missionNumber,
          type,
          title: `Find ${target} ${prefix} Cores`,
          subtitle: 'Collect cores, then activate transmitter',
          phase: 'collect',
          progress: 0,
          target,
          rewardData,
          rewardScore,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
      };
    }

    case MissionType.TRANSMITTER_ACTIVATION: {
      const p = placeAt(360, 680);
      objectives.push({
        id: nextObjectiveId('core'),
        kind: ObjectiveKind.SIGNAL_CORE,
        x: p.x,
        y: p.y,
        label: 'IGNITION CORE',
        completed: false,
        active: true,
        requiresCores: 0,
        pulsePhase: 0.4,
        rewardData: 20,
      });
      const tp = placeAt(560, 920);
      objectives.push({
        id: nextObjectiveId('tx'),
        kind: ObjectiveKind.TRANSMITTER,
        x: tp.x,
        y: tp.y,
        label: 'ABANDONED TRANSMITTER',
        completed: false,
        active: true,
        requiresCores: 1,
        pulsePhase: 1.2,
        rewardData: 38,
      });
      return {
        mission: {
          id: missionNumber,
          type,
          title: 'Restore Transmitter',
          subtitle: 'Bring 1 Ignition Core to the tower',
          phase: 'collect',
          progress: 0,
          target: 1,
          rewardData: rewardData + 10,
          rewardScore: rewardScore + 150,
          regionLabel,
          transmitterKnown: true,
        },
        objectives,
      };
    }

    case MissionType.LOST_SIGNAL: {
      const p = placeAt(540, 980);
      objectives.push({
        id: nextObjectiveId('beacon'),
        kind: ObjectiveKind.LOST_BEACON,
        x: p.x,
        y: p.y,
        label: 'LOST SIGNAL',
        completed: false,
        active: true,
        requiresCores: 0,
        pulsePhase: 0.8,
        rewardData: 32,
      });
      return {
        mission: {
          id: missionNumber,
          type,
          title: `Trace ${prefix} Signal`,
          subtitle: 'Follow the weak radar echo',
          phase: 'investigate',
          progress: 0,
          target: 1,
          rewardData,
          rewardScore,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
      };
    }

    case MissionType.DANGEROUS_TERRITORY: {
      const p = placeAt(480, 860);
      objectives.push({
        id: nextObjectiveId('core'),
        kind: ObjectiveKind.SIGNAL_CORE,
        x: p.x,
        y: p.y,
        label: 'HIGH-RISK CORE',
        completed: false,
        active: true,
        requiresCores: 0,
        pulsePhase: 1.5,
        rewardData: 40,
      });
      return {
        mission: {
          id: missionNumber,
          type,
          title: `Breach ${prefix} Sector`,
          subtitle: 'Retrieve the guarded energy core',
          phase: 'collect',
          progress: 0,
          target: 1,
          rewardData: rewardData + 20,
          rewardScore: rewardScore + 250,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
      };
    }

    case MissionType.SIGNAL_STABILIZATION: {
      const count = 3;
      for (let i = 0; i < count; i++) {
        const ang = (i / count) * Math.PI * 2 + Math.random() * 0.5;
        const p = placeAt(300, 700, ang);
        objectives.push({
          id: nextObjectiveId('frag'),
          kind: ObjectiveKind.MISSION_FRAGMENT,
          x: p.x,
          y: p.y,
          label: 'STABILIZATION NODE',
          completed: false,
          active: true,
          requiresCores: 0,
          pulsePhase: i * 1.1,
          rewardData: 15,
        });
      }
      return {
        mission: {
          id: missionNumber,
          type,
          title: 'Stabilize 3 Nodes',
          subtitle: 'Sync fragmented static broadcasts',
          phase: 'investigate',
          progress: 0,
          target: count,
          rewardData: rewardData + 12,
          rewardScore: rewardScore + 180,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
      };
    }

    case MissionType.ANOMALY_INVESTIGATION: {
      const p = placeAt(420, 820);
      objectives.push({
        id: nextObjectiveId('anom'),
        kind: ObjectiveKind.ANOMALY,
        x: p.x,
        y: p.y,
        label: 'SIGNAL ANOMALY',
        completed: false,
        active: true,
        requiresCores: 0,
        pulsePhase: 2.1,
        rewardData: 36,
      });
      return {
        mission: {
          id: missionNumber,
          type,
          title: `Inspect ${prefix} Anomaly`,
          subtitle: 'Stabilize the unstable broadcast rift',
          phase: 'investigate',
          progress: 0,
          target: 1,
          rewardData: rewardData + 10,
          rewardScore: rewardScore + 160,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
      };
    }

    case MissionType.ELITE_HUNT: {
      const ep = placeAt(460, 760);
      return {
        mission: {
          id: missionNumber,
          type,
          title: 'Eliminate Elite Signal',
          subtitle: 'Stealth-execute or Pulse the marked hunter',
          phase: 'hunt',
          progress: 0,
          target: 1,
          rewardData: rewardData + 28,
          rewardScore: rewardScore + 350,
          regionLabel,
          transmitterKnown: false,
        },
        objectives,
        spawnElite: ep,
      };
    }
  }
}
