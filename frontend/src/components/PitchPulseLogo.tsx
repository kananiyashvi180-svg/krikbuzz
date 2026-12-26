"use client";

export function PitchPulseLogo({
  compact = false,
  showTagline = false,
}: {
  compact?: boolean;
  showTagline?: boolean;
}) {
  return (
    <div className="flex items-center gap-2.5 select-none">
      <div className="relative h-9 w-9 sm:h-10 sm:w-10 rounded-xl bg-gradient-to-br from-[#0d1f3d] via-[#09152b] to-[#050b18] border border-cyan-400/35 flex items-center justify-center shadow-[0_0_24px_rgba(14,165,233,0.28)] shrink-0">
        <svg
          viewBox="0 0 36 36"
          className="h-5 w-5 sm:h-6 sm:w-6"
          fill="none"
          aria-hidden="true"
        >
          <path
            d="M4 19H9.5L13 10L17.5 26L22 13.5L25.5 19H31.5"
            stroke="url(#pitchPulseLogoGrad)"
            strokeWidth="2.8"
            strokeLinecap="round"
            strokeLinejoin="round"
          />
          <circle cx="31.5" cy="19" r="2.2" fill="#22D3EE" />
          <defs>
            <linearGradient id="pitchPulseLogoGrad" x1="4" y1="10" x2="32" y2="26" gradientUnits="userSpaceOnUse">
              <stop stopColor="#38BDF8" />
              <stop offset="0.55" stopColor="#22D3EE" />
              <stop offset="1" stopColor="#3B82F6" />
            </linearGradient>
          </defs>
        </svg>
      </div>

      <div className="flex flex-col leading-none min-w-0">
        <div className="flex items-center gap-2">
          <span className="font-extrabold tracking-tight text-base sm:text-lg text-white">
            PITCH<span className="text-sky-400">PULSE</span>
          </span>
          {!compact && (
            <span className="inline-flex items-center gap-1 rounded-full bg-rose-500/15 border border-rose-500/40 px-1.5 py-0.5 text-[9px] font-bold uppercase tracking-wider text-rose-300">
              <span className="h-1.5 w-1.5 rounded-full bg-rose-500 animate-pulse" />
              Live
            </span>
          )}
        </div>
        <span className="text-[10px] text-slate-400 tracking-wide truncate mt-0.5">
          {showTagline ? "Every Ball. Every Moment. Every Emotion." : "Every Ball. Every Moment."}
        </span>
      </div>
    </div>
  );
}
