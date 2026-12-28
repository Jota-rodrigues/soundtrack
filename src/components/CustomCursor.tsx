"use client";

import React, { useEffect, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";

export function CustomCursor() {
  const [enabled, setEnabled] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [pressed, setPressed] = useState(false);
  const [visible, setVisible] = useState(false);

  const cx = useMotionValue(-100);
  const cy = useMotionValue(-100);
  const sx = useSpring(cx, { stiffness: 520, damping: 36, mass: 0.35 });
  const sy = useSpring(cy, { stiffness: 520, damping: 36, mass: 0.35 });

  useEffect(() => {
    if (typeof window === "undefined") return;
    const finePointer = window.matchMedia("(pointer: fine)").matches;
    const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!finePointer || reduced) return;

    setEnabled(true);

    const onMove = (e: MouseEvent) => {
      cx.set(e.clientX);
      cy.set(e.clientY);
      setVisible(true);
      const target = e.target as HTMLElement | null;
      const isInteractive = Boolean(
        target?.closest("button, a, input, textarea, select, [role='button']")
      );
      setHovered(isInteractive);
    };

    const onDown = () => setPressed(true);
    const onUp = () => setPressed(false);
    const onLeave = () => {
      setVisible(false);
      setPressed(false);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    window.addEventListener("mousedown", onDown, { passive: true });
    window.addEventListener("mouseup", onUp, { passive: true });
    document.addEventListener("mouseleave", onLeave);
    return () => {
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("mouseup", onUp);
      document.removeEventListener("mouseleave", onLeave);
    };
  }, [cx, cy]);

  if (!enabled) return null;

  // +30% size increase over original (14px -> 19px idle, 30px -> 39px hover)
  const size = pressed ? (hovered ? 32 : 15) : hovered ? 39 : 19;

  return (
    <>
      {/* Outer Red Chroma Ring (+30% ball with smooth red-tone transitions) */}
      <motion.div
        aria-hidden="true"
        style={{
          x: sx,
          y: sy,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          width: size,
          height: size,
          opacity: visible ? (hovered ? 0.92 : 0.72) : 0,
        }}
        transition={{ type: "spring", stiffness: 380, damping: 28 }}
        className="fixed top-0 left-0 z-[100] pointer-events-none rounded-full border-[1.5px] backdrop-blur-[1px] st-cursor-red-chroma"
      />
      {/* Inner Ruby Core Dot */}
      <motion.div
        aria-hidden="true"
        style={{
          x: cx,
          y: cy,
          translateX: "-50%",
          translateY: "-50%",
        }}
        animate={{
          width: pressed ? 5 : hovered ? 4 : 6,
          height: pressed ? 5 : hovered ? 4 : 6,
          opacity: visible ? 0.95 : 0,
        }}
        transition={{ type: "spring", stiffness: 520, damping: 32 }}
        className="fixed top-0 left-0 z-[101] pointer-events-none rounded-full bg-gradient-to-br from-[#FB7185] via-[#E11D48] to-[#9F1239] shadow-[0_0_8px_rgba(225,29,72,0.85)]"
      />
    </>
  );
}
