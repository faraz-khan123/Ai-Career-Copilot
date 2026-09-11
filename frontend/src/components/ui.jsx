/**
 * Small shared UI primitives used across the app so the visual language
 * (colors, radii, type) stays consistent instead of being redefined per page.
 */

/** Circular progress ring for scores — reads at a glance, unlike a bare number. */
export function ScoreGauge({ score = 0, label, sublabel, size = 128 }) {
  const radius = (size - 14) / 2;
  const circumference = 2 * Math.PI * radius;
  const clamped = Math.max(0, Math.min(100, score));
  const offset = circumference - (clamped / 100) * circumference;

  const tone =
    clamped >= 70 ? "stroke-pine-500" : clamped >= 40 ? "stroke-gold-500" : "stroke-coral-500";
  const textTone =
    clamped >= 70 ? "text-pine-700" : clamped >= 40 ? "text-gold-600" : "text-coral-600";

  return (
    <div className="flex flex-col items-center">
      <div className="relative" style={{ width: size, height: size }}>
        <svg width={size} height={size} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={10}
            className="fill-none stroke-pine-100"
          />
          <circle
            cx={size / 2}
            cy={size / 2}
            r={radius}
            strokeWidth={10}
            strokeLinecap="round"
            className={`fill-none transition-all duration-700 ease-out ${tone}`}
            style={{ strokeDasharray: circumference, strokeDashoffset: offset }}
          />
        </svg>
        <div className="absolute inset-0 flex items-center justify-center">
          <span className={`font-tabular text-3xl font-semibold ${textTone}`}>{Math.round(clamped)}</span>
        </div>
      </div>
      {label && <div className="mt-2 text-sm font-semibold text-ink">{label}</div>}
      {sublabel && <div className="text-xs text-ink/50">{sublabel}</div>}
    </div>
  );
}

export function Chip({ children, tone = "neutral" }) {
  const tones = {
    neutral: "bg-pine-50 text-pine-800 border border-pine-100",
    gold: "bg-gold-100 text-gold-600 border border-gold-100",
    coral: "bg-coral-50 text-coral-600 border border-coral-100",
    pine: "bg-pine-600 text-white",
    ghost: "bg-white text-ink/60 border border-ink/10",
  };
  return (
    <span className={`inline-flex items-center rounded-full px-2.5 py-1 text-xs font-medium ${tones[tone]}`}>
      {children}
    </span>
  );
}

export function Card({ children, className = "" }) {
  return (
    <div className={`rounded-2xl border border-pine-100 bg-white p-5 shadow-[0_1px_2px_rgba(15,51,43,0.04)] ${className}`}>
      {children}
    </div>
  );
}

export function SectionEyebrow({ children }) {
  return (
    <div className="mb-1 text-xs font-semibold uppercase tracking-wider text-pine-500">{children}</div>
  );
}

export function Spinner({ label }) {
  return (
    <div className="flex items-center gap-2 text-sm text-ink/50">
      <svg className="h-4 w-4 animate-spin" viewBox="0 0 24 24" fill="none">
        <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="3" className="opacity-20" />
        <path d="M12 2a10 10 0 0 1 10 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
      </svg>
      {label}
    </div>
  );
}

/** A handful of small line icons so we don't pull in an icon library for a few glyphs. */
export const Icon = {
  Resume: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path d="M7 3h7l5 5v13a1 1 0 0 1-1 1H7a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1Z" strokeLinejoin="round" />
      <path d="M14 3v5h5" strokeLinejoin="round" />
      <path d="M9 13h6M9 16.5h6M9 9.5h2" strokeLinecap="round" />
    </svg>
  ),
  Target: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <circle cx="12" cy="12" r="8" />
      <circle cx="12" cy="12" r="4" />
      <circle cx="12" cy="12" r="0.6" fill="currentColor" />
    </svg>
  ),
  Gauge: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path d="M4 14a8 8 0 1 1 16 0" strokeLinecap="round" />
      <path d="M12 14 15.5 9" strokeLinecap="round" />
    </svg>
  ),
  Puzzle: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path
        d="M9 4h3a1 1 0 0 1 1 1v2.2a1.3 1.3 0 0 0 2 1.05A1.8 1.8 0 1 1 17.5 11.5 1.3 1.3 0 0 0 16.6 13.5H19a1 1 0 0 1 1 1v3a1 1 0 0 1-1 1h-3.2a1.3 1.3 0 0 0-1.05 2 1.8 1.8 0 1 1-3.5-.85 1.3 1.3 0 0 0-2-1.05V17a1 1 0 0 1-1 1H5a1 1 0 0 1-1-1v-3.2a1.3 1.3 0 0 0-2-1.05 1.8 1.8 0 1 1 .85-3.5A1.3 1.3 0 0 0 4 8.2V5a1 1 0 0 1 1-1h4Z"
        strokeLinejoin="round"
      />
    </svg>
  ),
  Map: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path d="M9 4 4 6v14l5-2 6 2 5-2V4l-5 2-6-2Z" strokeLinejoin="round" />
      <path d="M9 4v14M15 6v14" />
    </svg>
  ),
  Mail: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <rect x="3" y="5" width="18" height="14" rx="2" />
      <path d="m4 7 8 6 8-6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Hammer: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path d="m14.5 6.5 3 3L8 19l-4 1 1-4Z" strokeLinejoin="round" />
      <path d="m13 8 4.5-4.5a2 2 0 0 1 3 3L16 11" strokeLinejoin="round" />
    </svg>
  ),
  Check: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="2" stroke="currentColor" {...p}>
      <path d="m5 13 4 4L19 7" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  ),
  Copy: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <rect x="9" y="9" width="12" height="12" rx="2" />
      <path d="M5 15V5a2 2 0 0 1 2-2h10" />
    </svg>
  ),
  Mic: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <rect x="9" y="2" width="6" height="12" rx="3" />
      <path d="M5 10a7 7 0 0 0 14 0M12 19v3M8 22h8" strokeLinecap="round" />
    </svg>
  ),
  Speaker: (p) => (
    <svg viewBox="0 0 24 24" fill="none" strokeWidth="1.6" stroke="currentColor" {...p}>
      <path d="M4 9v6h4l5 4V5L8 9H4Z" strokeLinejoin="round" />
      <path d="M17 8a5 5 0 0 1 0 8" strokeLinecap="round" />
    </svg>
  ),
};
