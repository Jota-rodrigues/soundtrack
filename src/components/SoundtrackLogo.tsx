"use client";

import React from "react";

export function SoundtrackLogo({
  size = 28,
  showWordmark = true,
  className = "",
}: {
  size?: number;
  showWordmark?: boolean;
  className?: string;
}) {
  return (
    <div className={`inline-flex items-center gap-2.5 select-none ${className}`}>
      <svg
        width={size}
        height={size}
        viewBox="16 19 68 63"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        className="shrink-0 drop-shadow-[0_2px_10px_rgba(225,29,72,0.35)]"
      >
        <defs>
          <linearGradient id="stMarkCrimson" x1="16" y1="20" x2="82" y2="80" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FB7185" />
            <stop offset="35%" stopColor="#E11D48" />
            <stop offset="100%" stopColor="#BE123C" />
          </linearGradient>
        </defs>
        <rect x="19" y="43.5" width="6" height="14.5" rx="3" fill="url(#stMarkCrimson)" />
        <rect x="28.8" y="36.5" width="6" height="28.5" rx="3" fill="url(#stMarkCrimson)" />
        <rect x="38.5" y="43.5" width="6" height="14.5" rx="3" fill="url(#stMarkCrimson)" />
        <rect x="48.2" y="47.8" width="4.5" height="6" rx="2.25" fill="url(#stMarkCrimson)" />
        <path
          d="M 43.5 29.5 L 73 50.8 L 43.5 72"
          stroke="url(#stMarkCrimson)"
          strokeWidth="15.4"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {showWordmark && (
        <span className="text-[19px] font-bold tracking-[-0.03em] text-[#F5F5F7]">
          Soundtrack
        </span>
      )}
    </div>
  );
}
