"use client";

import React, { useRef } from "react";
import { motion, useMotionTemplate, useMotionValue, useSpring, useTransform } from "framer-motion";

export function TiltCover({
  src,
  alt,
  className = "",
  reflection = false,
  maxTilt = 11,
  children,
  onClick,
}: {
  src: string;
  alt: string;
  className?: string;
  reflection?: boolean;
  maxTilt?: number;
  children?: React.ReactNode;
  onClick?: () => void;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const mx = useMotionValue(0);
  const my = useMotionValue(0);
  const glareX = useMotionValue(50);
  const glareY = useMotionValue(50);
  const glareOpacity = useMotionValue(0);

  const springConfig = { stiffness: 260, damping: 24, mass: 0.6 };
  const rotateX = useSpring(useTransform(my, [-0.5, 0.5], [maxTilt, -maxTilt]), springConfig);
  const rotateY = useSpring(useTransform(mx, [-0.5, 0.5], [-maxTilt, maxTilt]), springConfig);
  const smoothGlareOpacity = useSpring(glareOpacity, { stiffness: 200, damping: 26 });

  const glareBg = useMotionTemplate`radial-gradient(circle at ${glareX}% ${glareY}%, rgba(255,255,255,0.22) 0%, rgba(255,255,255,0.0) 62%)`;

  const handleMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const px = (e.clientX - rect.left) / rect.width;
    const py = (e.clientY - rect.top) / rect.height;
    mx.set(px - 0.5);
    my.set(py - 0.5);
    glareX.set(px * 100);
    glareY.set(py * 100);
    glareOpacity.set(1);
  };

  const handleLeave = () => {
    mx.set(0);
    my.set(0);
    glareOpacity.set(0);
  };

  return (
    <div className="relative select-none" style={{ perspective: 950 }}>
      <motion.div
        ref={ref}
        onClick={onClick}
        onPointerMove={handleMove}
        onPointerLeave={handleLeave}
        whileHover={{ scale: 1.025 }}
        whileTap={{ scale: 0.985 }}
        transition={{ type: "spring", stiffness: 300, damping: 24 }}
        style={{
          rotateX,
          rotateY,
          transformStyle: "preserve-3d",
        }}
        className={`relative overflow-hidden shadow-[0_24px_60px_rgba(0,0,0,0.65)] ring-1 ring-white/[0.12] ${className}`}
      >
        <img
          src={src}
          alt={alt}
          draggable={false}
          className="w-full h-full object-cover aspect-square block"
        />
        <motion.div
          aria-hidden="true"
          style={{ background: glareBg, opacity: smoothGlareOpacity }}
          className="absolute inset-0 pointer-events-none"
        />
        {children}
      </motion.div>

      {reflection && (
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-7 left-3 right-3 h-8 overflow-hidden opacity-30 blur-md scale-y-[-0.45] rounded-2xl"
        >
          <img src={src} alt="" className="w-full h-full object-cover" />
        </div>
      )}
    </div>
  );
}
