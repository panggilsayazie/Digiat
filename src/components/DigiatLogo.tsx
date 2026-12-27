interface DigiatLogoProps {
  size?: number;
  showWordmark?: boolean;
  subtitle?: string;
  inverted?: boolean;
}

export function DigiatLogo({
  size = 32,
  showWordmark = true,
  subtitle,
  inverted = false,
}: DigiatLogoProps) {
  return (
    <div className="inline-flex items-center gap-2.5 shrink-0">
      <svg
        width={size}
        height={size}
        viewBox="0 0 40 40"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0"
        aria-label="Logo DIGIAT"
      >
        <rect
          width="40"
          height="40"
          rx="10"
          fill={inverted ? '#1e4b75' : '#0f2942'}
        />
        {/* Rising activity bars representing school program progress */}
        <rect x="9" y="21" width="4.5" height="9" rx="1.2" fill="#e2e8f0" />
        <rect x="17.5" y="16" width="4.5" height="14" rx="1.2" fill="#ffffff" />
        <rect x="26" y="19" width="4.5" height="11" rx="1.2" fill="#93c5fd" />
        {/* Digital trajectory line & verified completion spark */}
        <path
          d="M8.5 16L16.5 11.5L22.5 14L31 8.5"
          stroke="#38bdf8"
          strokeWidth="2.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
        <circle cx="31" cy="8.5" r="2.6" fill="#34d399" />
      </svg>
      {showWordmark && (
        <div className="leading-tight min-w-0">
          <div
            className={`text-base font-bold tracking-tight whitespace-nowrap ${
              inverted ? 'text-white' : 'text-slate-900 dark:text-slate-100'
            }`}
          >
            DIGIAT
          </div>
          {subtitle && (
            <div
              className={`text-[10px] truncate max-w-[155px] ${
                inverted ? 'text-slate-300' : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {subtitle}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
