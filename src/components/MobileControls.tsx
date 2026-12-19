import { useRef, useState } from 'react';
import { Radio } from 'lucide-react';
import { InteractPrompt } from '../game/types';
import { Language, formatNum, t } from '../game/i18n';

interface MobileControlsProps {
  language: Language;
  pulseReady: boolean;
  pulseCooldown: number;
  interactPrompt: InteractPrompt | null;
  onMove: (x: number, y: number) => void;
  onPulse: () => void;
  onInteract: () => void;
}

const MAX_RADIUS = 42;

export function MobileControls({
  language,
  pulseReady,
  pulseCooldown,
  interactPrompt,
  onMove,
  onPulse,
  onInteract,
}: MobileControlsProps) {
  const baseRef = useRef<HTMLDivElement | null>(null);
  const pointerIdRef = useRef<number | null>(null);
  const [knob, setKnob] = useState({ x: 0, y: 0, active: false });

  const updateStick = (clientX: number, clientY: number) => {
    const el = baseRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const cx = rect.left + rect.width * 0.5;
    const cy = rect.top + rect.height * 0.5;
    let dx = clientX - cx;
    let dy = clientY - cy;
    const dist = Math.hypot(dx, dy);
    if (dist > MAX_RADIUS) {
      dx = (dx / dist) * MAX_RADIUS;
      dy = (dy / dist) * MAX_RADIUS;
    }
    setKnob({ x: dx, y: dy, active: true });
    onMove(dx / MAX_RADIUS, dy / MAX_RADIUS);
  };

  const resetStick = () => {
    pointerIdRef.current = null;
    setKnob({ x: 0, y: 0, active: false });
    onMove(0, 0);
  };

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-16 flex items-end justify-between px-4 sm:hidden">
      {/* Virtual Joystick */}
      <div
        ref={baseRef}
        onPointerDown={(e) => {
          e.stopPropagation();
          pointerIdRef.current = e.pointerId;
          e.currentTarget.setPointerCapture(e.pointerId);
          updateStick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => {
          if (pointerIdRef.current !== e.pointerId) return;
          updateStick(e.clientX, e.clientY);
        }}
        onPointerUp={resetStick}
        onPointerCancel={resetStick}
        className="pointer-events-auto relative flex h-28 w-28 items-center justify-center rounded-full border border-white/25 bg-[#050505]/45 touch-none"
      >
        <div
          className={`h-11 w-11 rounded-full border transition-colors ${
            knob.active ? 'border-white bg-white/35' : 'border-white/50 bg-white/15'
          }`}
          style={{
            transform: `translate3d(${knob.x}px, ${knob.y}px, 0)`,
          }}
        />
      </div>

      {/* Right-side touch buttons: optional Interact + Noise Pulse */}
      <div className="flex items-end gap-2.5">
        {interactPrompt && (
          <button
            type="button"
            onPointerDown={(e) => {
              e.stopPropagation();
              onInteract();
            }}
            aria-label={t(language, 'use_btn')}
            className="pointer-events-auto flex h-16 w-16 flex-col items-center justify-center rounded-full border border-white/80 bg-[#050505]/70 text-white active:bg-white/30 touch-none"
          >
            <span className="font-mono-tech text-xs font-semibold">E</span>
            <span className="font-mono-tech text-[9px] tracking-wider">{t(language, 'use_btn')}</span>
          </button>
        )}

        <button
          type="button"
          onPointerDown={(e) => {
            e.stopPropagation();
            if (pulseReady) onPulse();
          }}
          aria-label={t(language, 'aria_pulse')}
          className={`pointer-events-auto flex h-20 w-20 flex-col items-center justify-center gap-1 rounded-full border touch-none ${
            pulseReady
              ? 'border-white/75 bg-white/15 text-white active:bg-white/35'
              : 'border-white/20 bg-[#050505]/50 text-neutral-400'
          }`}
        >
          <Radio className="h-5 w-5" />
          <span className="font-mono-tech text-[10px] tracking-wider">
            {pulseReady
              ? t(language, 'pulse')
              : `${formatNum(Math.ceil(pulseCooldown), language)}s`}
          </span>
        </button>
      </div>
    </div>
  );
}
