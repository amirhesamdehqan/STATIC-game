import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Language, t } from '../game/i18n';

interface CreditsScreenProps {
  language: Language;
  onBack: () => void;
}

export function CreditsScreen({ language, onBack }: CreditsScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isRtl = language === 'fa';

  // Subtle animated analog static/noise overlay matching STATIC: THE INVISIBLE
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let seed = 0x4f91a2c3;
    const scale = 3;

    const resize = () => {
      const sw = Math.max(80, Math.ceil(window.innerWidth / scale));
      const sh = Math.max(80, Math.ceil(window.innerHeight / scale));
      canvas.width = sw;
      canvas.height = sh;
    };
    resize();
    window.addEventListener('resize', resize);

    const img = ctx.createImageData(canvas.width, canvas.height);
    let currentW = canvas.width;
    let currentH = canvas.height;
    let buf = new Uint32Array(img.data.buffer);
    let frameImg = img;

    const draw = () => {
      if (canvas.width !== currentW || canvas.height !== currentH) {
        currentW = canvas.width;
        currentH = canvas.height;
        frameImg = ctx.createImageData(currentW, currentH);
        buf = new Uint32Array(frameImg.data.buffer);
      }
      seed = (seed + 0x6d2b79f5) | 0;
      let s = seed;
      for (let i = 0; i < buf.length; i++) {
        s ^= s << 13;
        s ^= s >>> 17;
        s ^= s << 5;
        const r = (s >>> 0) & 255;
        const lum = r > 235 ? 62 : (r * r) >> 11;
        buf[i] = (255 << 24) | (lum << 16) | (lum << 8) | lum;
      }
      ctx.putImageData(frameImg, 0, 0);
      rafId = window.requestAnimationFrame(draw);
    };
    rafId = window.requestAnimationFrame(draw);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
    };
  }, []);

  return (
    <div
      className="pointer-events-auto fixed inset-0 z-40 bg-[#050505]"
      dir={isRtl ? 'rtl' : 'ltr'}
    >
      {/* Subtle live TV static backdrop */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full opacity-70"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(5,5,5,0.45)_0%,rgba(5,5,5,0.88)_100%)]"
        aria-hidden="true"
      />

      <div className="crt-scroll relative z-10 h-full w-full">
        <div className="flex min-h-full flex-col justify-between gap-8 p-6 sm:p-10">
          {/* Top header */}
          <div className="flex items-center justify-between gap-3">
            <div className="font-mono-tech text-[11px] tracking-[0.2em] text-neutral-400">
              {t(language, 'game_title')} · {t(language, 'game_subtitle')}
            </div>
          </div>

          {/* Centered Credits lockup */}
          <div className="flex flex-1 flex-col items-center justify-center text-center px-2">
            <div className="w-full max-w-xl border-y border-white/25 bg-[#050505]/74 py-12 px-6 sm:px-10 space-y-8">
              <div className="space-y-2">
                <div className="h-[2px] w-16 mx-auto bg-[#e03131]" aria-hidden="true" />
                <h2 className="font-display text-3xl sm:text-4xl font-bold tracking-[0.2em] text-white">
                  {t(language, 'credits_title')}
                </h2>
              </div>

              <div className="space-y-5">
                <p className="font-display text-2xl sm:text-3xl font-semibold text-white leading-relaxed">
                  {t(language, 'credits_line_1')}
                </p>
                <p className="font-mono-tech text-sm sm:text-base text-neutral-200 leading-relaxed">
                  {isRtl ? (
                    <>
                      با استفاده از <span className="ltr-keep font-medium text-white">Google AI Studio</span>
                    </>
                  ) : (
                    t(language, 'credits_line_2')
                  )}
                </p>
              </div>

              <p className="font-mono-tech text-xs text-neutral-400 pt-2">
                {t(language, 'credits_tagline')}
              </p>
            </div>
          </div>

          {/* Bottom Back button */}
          <div className="flex justify-center pb-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2.5 px-8 py-3.5 bg-[#f5f5f5] text-[#050505] font-mono-tech text-xs font-semibold tracking-[0.18em] hover:bg-white transition-colors cursor-pointer"
            >
              {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
              <span>{t(language, 'back_to_menu')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
