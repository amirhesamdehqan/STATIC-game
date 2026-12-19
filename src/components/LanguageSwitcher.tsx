import { Language } from '../game/i18n';

interface LanguageSwitcherProps {
  language: Language;
  onChange: (lang: Language) => void;
  compact?: boolean;
}

export function LanguageSwitcher({
  language,
  onChange,
  compact = false,
}: LanguageSwitcherProps) {
  return (
    <div
      role="group"
      aria-label={language === 'fa' ? 'انتخاب زبان' : 'Language selector'}
      className="pointer-events-auto inline-flex items-center border border-white/28 bg-[#050505]/86 shrink-0"
      dir="ltr"
    >
      <button
        type="button"
        onClick={() => onChange('fa')}
        aria-pressed={language === 'fa'}
        className={`${
          compact ? 'px-2.5 h-10 text-[11px]' : 'px-3 h-10 sm:h-11 text-xs'
        } font-medium transition-colors cursor-pointer whitespace-nowrap ${
          language === 'fa'
            ? 'bg-[#f5f5f5] text-[#050505]'
            : 'text-neutral-300 hover:text-white hover:bg-white/10'
        }`}
        style={{ fontFamily: "'Vazirmatn', system-ui, sans-serif" }}
      >
        فارسی
      </button>
      <span className="h-5 w-px bg-white/20" aria-hidden="true" />
      <button
        type="button"
        onClick={() => onChange('en')}
        aria-pressed={language === 'en'}
        className={`${
          compact ? 'px-2.5 h-10 text-[10px]' : 'px-3 h-10 sm:h-11 text-[11px]'
        } font-mono-tech font-medium tracking-[0.06em] transition-colors cursor-pointer whitespace-nowrap ${
          language === 'en'
            ? 'bg-[#f5f5f5] text-[#050505]'
            : 'text-neutral-300 hover:text-white hover:bg-white/10'
        }`}
      >
        English
      </button>
    </div>
  );
}
