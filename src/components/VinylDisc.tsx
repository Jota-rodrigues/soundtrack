"use client";

import React from "react";

interface VinylDiscProps {
  coverUrl: string;
  isPlaying: boolean;
  className?: string;
}

export function VinylDisc({
  coverUrl,
  isPlaying,
  className = "",
}: VinylDiscProps) {
  return (
    <div
      aria-hidden="true"
      className={`relative w-full h-full rounded-full bg-[#09090b] shadow-[0_24px_60px_rgba(0,0,0,0.88)] ring-1 ring-white/[0.15] overflow-hidden ${className}`}
    >
      {/* Spinning vinyl grooves + center label */}
      <div
        className="w-full h-full rounded-full animate-vinyl-spin flex items-center justify-center relative"
        style={{ animationPlayState: isPlaying ? "running" : "paused" }}
      >
        {/* Concentric micro-grooves */}
        <div
          className="absolute inset-0 rounded-full"
          style={{
            background: `
              radial-gradient(circle at center, transparent 21%, rgba(255,255,255,0.06) 21.5%, transparent 22.2%, transparent 45%, rgba(255,255,255,0.04) 45.3%, transparent 45.8%, transparent 72%, rgba(255,255,255,0.04) 72.3%, transparent 72.8%, transparent 94%, rgba(255,255,255,0.08) 96%, rgba(0,0,0,0.9) 100%),
              repeating-radial-gradient(circle at center, rgba(255,255,255,0.045) 0px, rgba(255,255,255,0.045) 1px, rgba(0,0,0,0.35) 1.5px, rgba(0,0,0,0.35) 3.5px)
            `,
          }}
        />

        {/* Subtle rotating sheen so groove rotation is perceptible */}
        <div
          className="absolute inset-0 rounded-full opacity-35"
          style={{
            background:
              "conic-gradient(from 0deg, transparent 0deg, rgba(255,255,255,0.07) 35deg, transparent 70deg, transparent 180deg, rgba(255,255,255,0.06) 215deg, transparent 250deg)",
          }}
        />

        {/* Run-out groove area around center label */}
        <div className="relative w-[40%] h-[40%] rounded-full bg-[#0c0c0f] p-[4%] shadow-[0_0_0_1px_rgba(255,255,255,0.1)] flex items-center justify-center">
          {/* Center artwork label */}
          <div className="relative w-full h-full rounded-full overflow-hidden ring-1 ring-black/80 shadow-inner">
            <img
              src={coverUrl}
              alt=""
              draggable={false}
              className="w-full h-full object-cover"
            />
            <div className="absolute inset-0 rounded-full ring-1 ring-inset ring-white/15" />
          </div>

          {/* Center spindle hole */}
          <div className="absolute w-[18%] h-[18%] rounded-full bg-[#0A0A0C] ring-1 ring-white/20 shadow-[inset_0_2px_4px_rgba(0,0,0,0.9)]" />
        </div>
      </div>

      {/* Static studio specular light reflection across the spinning vinyl */}
      <div
        className="absolute inset-0 rounded-full pointer-events-none"
        style={{
          background:
            "conic-gradient(from 205deg, transparent 0deg, rgba(255,255,255,0.18) 22deg, rgba(255,255,255,0.05) 42deg, transparent 68deg, transparent 175deg, rgba(255,255,255,0.14) 200deg, rgba(255,255,255,0.03) 222deg, transparent 248deg)",
        }}
      />

      {/* Crisp outer rim highlight */}
      <div className="absolute inset-0 rounded-full pointer-events-none ring-1 ring-inset ring-white/15" />
    </div>
  );
}
