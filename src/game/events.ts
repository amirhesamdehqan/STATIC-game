import { ActiveEvent, DifficultyParams, EventType } from './types';

interface EventDef {
  type: EventType;
  label: string;
  description: string;
  warningDuration: number;
  baseDuration: number;
  minTime: number;
}

const EVENT_DEFS: EventDef[] = [
  {
    type: EventType.STATIC_STORM,
    label: 'STATIC STORM',
    description: 'Heavy interference limits sightlines',
    warningDuration: 3.0,
    baseDuration: 11,
    minTime: 40,
  },
  {
    type: EventType.SIGNAL_BLACKOUT,
    label: 'SIGNAL BLACKOUT',
    description: 'Field darkening — stay alert',
    warningDuration: 3.0,
    baseDuration: 9,
    minTime: 70,
  },
  {
    type: EventType.FALSE_SIGNAL,
    label: 'FALSE SIGNAL',
    description: 'Phantom decoy draws nearby hunters',
    warningDuration: 2.2,
    baseDuration: 10,
    minTime: 55,
  },
  {
    type: EventType.SILENCE_WINDOW,
    label: 'SILENCE WINDOW',
    description: 'Reduced motion sensitivity',
    warningDuration: 2.0,
    baseDuration: 9,
    minTime: 45,
  },
  {
    type: EventType.DISTORTION_ZONE,
    label: 'DISTORTION SURGE',
    description: 'Unstable static anomalies nearby',
    warningDuration: 2.5,
    baseDuration: 13,
    minTime: 110,
  },
  {
    type: EventType.PHANTOM_WAVE,
    label: 'PHANTOM WAVE',
    description: 'Spectral anomalies approaching',
    warningDuration: 3.2,
    baseDuration: 12,
    minTime: 180,
  },
];

export class EventManager {
  activeEvent: ActiveEvent | null = null;
  cooldownTimer = 28;
  private lastEventType: EventType | null = null;

  reset(): void {
    this.activeEvent = null;
    this.cooldownTimer = 26;
    this.lastEventType = null;
  }

  update(
    dt: number,
    survivalTime: number,
    diff: DifficultyParams,
    onEventStart: (evt: ActiveEvent) => void,
    onEventWarning: (evt: ActiveEvent) => void,
    onEventEnd: (evt: ActiveEvent) => void
  ): void {
    if (this.activeEvent) {
      const evt = this.activeEvent;
      evt.timer -= dt;
      if (evt.phase === 'warning') {
        evt.intensity = Math.max(0, 1 - evt.timer / evt.warningDuration);
        if (evt.timer <= 0) {
          evt.phase = 'active';
          evt.timer = evt.duration;
          evt.intensity = 1;
          onEventStart(evt);
        }
      } else {
        // Ease intensity down in final 1.8s
        evt.intensity = evt.timer < 1.8 ? Math.max(0, evt.timer / 1.8) : 1;
        if (evt.timer <= 0) {
          onEventEnd(evt);
          this.activeEvent = null;
          this.cooldownTimer = diff.eventInterval * (0.85 + Math.random() * 0.35);
        }
      }
      return;
    }

    this.cooldownTimer -= dt;
    if (this.cooldownTimer <= 0 && survivalTime > 38) {
      const eligible = EVENT_DEFS.filter(
        (d) => survivalTime >= d.minTime && d.type !== this.lastEventType
      );
      if (eligible.length === 0) {
        this.cooldownTimer = 10;
        return;
      }
      const chosen = eligible[Math.floor(Math.random() * eligible.length)];
      this.lastEventType = chosen.type;
      const evt: ActiveEvent = {
        type: chosen.type,
        label: chosen.label,
        description: chosen.description,
        phase: 'warning',
        timer: chosen.warningDuration,
        duration: chosen.baseDuration + Math.min(6, diff.score * 0.4),
        warningDuration: chosen.warningDuration,
        intensity: 0,
      };
      this.activeEvent = evt;
      onEventWarning(evt);
    }
  }
}
