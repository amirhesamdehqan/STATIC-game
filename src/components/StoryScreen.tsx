import { useEffect, useRef } from 'react';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { Language, STORY_HOWTO_STEPS, STORY_PARAGRAPHS, formatNum, t } from '../game/i18n';

interface StoryScreenProps {
  language: Language;
  onBack: () => void;
}

export function StoryScreen({ language, onBack }: StoryScreenProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const isRtl = language === 'fa';
  const paragraphs = STORY_PARAGRAPHS[language];
  const steps = STORY_HOWTO_STEPS[language];

  // Subtle animated analog static backdrop matching the game's identity
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let rafId = 0;
    let seed = 0x3b72d109;
    const scale = 3;

    const resize = () => {
      canvas.width = Math.max(80, Math.ceil(window.innerWidth / scale));
      canvas.height = Math.max(80, Math.ceil(window.innerHeight / scale));
    };
    resize();
    window.addEventListener('resize', resize);

    let currentW = canvas.width;
    let currentH = canvas.height;
    let frameImg = ctx.createImageData(currentW, currentH);
    let buf = new Uint32Array(frameImg.data.buffer);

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
        const lum = r > 236 ? 56 : (r * r) >> 11;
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
      {/* Fixed animated TV static backdrop */}
      <canvas
        ref={canvasRef}
        className="pointer-events-none fixed inset-0 h-full w-full opacity-55"
        style={{ imageRendering: 'pixelated' }}
        aria-hidden="true"
      />
      <div
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(circle_at_center,rgba(5,5,5,0.52)_0%,rgba(5,5,5,0.92)_100%)]"
        aria-hidden="true"
      />

      {/* Smooth vertically scrollable content container */}
      <div className="crt-scroll relative z-10 h-full w-full">
        <div className="mx-auto flex min-h-full w-full max-w-3xl flex-col justify-between gap-8 px-5 py-8 sm:px-10 sm:py-12">
          {/* Header */}
          <div className="flex items-center justify-between gap-4 border-b border-white/18 pb-5">
            <div className="space-y-1">
              <div className="font-mono-tech text-[10px] tracking-[0.22em] text-neutral-400">
                {t(language, 'story_kicker')}
              </div>
              <h1 className="font-display text-2xl sm:text-4xl font-bold tracking-[0.1em] text-white">
                {t(language, 'story_title')}
              </h1>
            </div>
            <button
              type="button"
              onClick={onBack}
              className="inline-flex shrink-0 items-center gap-2 border border-white/28 bg-[#050505]/85 px-4 py-2.5 font-mono-tech text-xs text-neutral-100 hover:border-white hover:text-white transition-colors cursor-pointer"
            >
              {isRtl ? <ArrowRight className="h-4 w-4" /> : <ArrowLeft className="h-4 w-4" />}
              <span>{t(language, 'back')}</span>
            </button>
          </div>

          {/* Story body */}
          <div className="space-y-8">
            <section className="border-y border-white/15 bg-[#080808]/78 p-5 sm:p-8 space-y-4">
              {paragraphs.map((p, idx) => (
                <p
                  key={idx}
                  className={`text-sm sm:text-base leading-8 text-neutral-100 ${
                    idx === paragraphs.length - 1 ? 'text-white font-medium' : ''
                  }`}
                >
                  {p}
                </p>
              ))}
            </section>

            {/* What should the player do? */}
            <section className="border border-white/20 bg-[#080808]/82 p-5 sm:p-8 space-y-5">
              <div className="space-y-1.5">
                <div className="h-[2px] w-14 bg-[#e03131]" aria-hidden="true" />
                <h2 className="font-display text-xl sm:text-2xl font-bold tracking-[0.08em] text-white">
                  {t(language, 'story_howto_title')}
                </h2>
              </div>

              <ol className="divide-y divide-white/10">
                {steps.map((line, i) => (
                  <li key={i} className="flex items-start gap-3.5 py-3 text-sm sm:text-base text-neutral-200 leading-relaxed">
                    <span className="font-mono-tech text-xs font-semibold text-white bg-white/10 border border-white/25 min-w-[28px] h-7 flex items-center justify-center shrink-0 mt-0.5">
                      {formatNum(i + 1, language)}
                    </span>
                    <span>{line}</span>
                  </li>
                ))}
              </ol>

              <p className="pt-2 text-xs text-neutral-400 font-mono-tech">
                {t(language, 'story_language_note')}
              </p>
            </section>
          </div>

          {/* Bottom Back to Main Menu button */}
          <div className="flex justify-center pb-4">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-2.5 bg-[#f5f5f5] text-[#050505] px-8 py-3.5 font-mono-tech text-xs font-semibold tracking-[0.16em] hover:bg-white transition-colors cursor-pointer"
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
