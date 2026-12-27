"use client";

import { useEffect, useState } from "react";

export interface AmbientPalette {
  r: number;
  g: number;
  b: number;
  lyricsBg: string;
  glowColor: string;
}

const DEFAULT_CRIMSON: AmbientPalette = {
  r: 136,
  g: 19,
  b: 55,
  lyricsBg: "linear-gradient(165deg, rgb(76, 13, 28) 0%, rgb(36, 8, 16) 62%, rgb(10, 10, 12) 100%)",
  glowColor: "rgba(225, 29, 72, 0.28)",
};

function rgbToHsl(r: number, g: number, b: number): [number, number, number] {
  r /= 255;
  g /= 255;
  b /= 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  let h = 0;
  let s = 0;
  const l = (max + min) / 2;

  if (max !== min) {
    const d = max - min;
    s = l > 0.5 ? d / (2 - max - min) : d / (max + min);
    switch (max) {
      case r:
        h = (g - b) / d + (g < b ? 6 : 0);
        break;
      case g:
        h = (b - r) / d + 2;
        break;
      case b:
        h = (r - g) / d + 4;
        break;
    }
    h /= 6;
  }
  return [h, s, l];
}

function hslToRgb(h: number, s: number, l: number): [number, number, number] {
  let r: number, g: number, b: number;
  if (s === 0) {
    r = g = b = l;
  } else {
    const hue2rgb = (p: number, q: number, t: number) => {
      if (t < 0) t += 1;
      if (t > 1) t -= 1;
      if (t < 1 / 6) return p + (q - p) * 6 * t;
      if (t < 1 / 2) return q;
      if (t < 2 / 3) return p + (q - p) * (2 / 3 - t) * 6;
      return p;
    };
    const q = l < 0.5 ? l * (1 + s) : l + s - l * s;
    const p = 2 * l - q;
    r = hue2rgb(p, q, h + 1 / 3);
    g = hue2rgb(p, q, h);
    b = hue2rgb(p, q, h - 1 / 3);
  }
  return [Math.round(r * 255), Math.round(g * 255), Math.round(b * 255)];
}

export function useAmbientColor(coverUrl?: string | null): AmbientPalette {
  const [palette, setPalette] = useState<AmbientPalette>(DEFAULT_CRIMSON);

  useEffect(() => {
    if (!coverUrl) {
      setPalette(DEFAULT_CRIMSON);
      return;
    }

    let cancelled = false;
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.src = coverUrl;

    img.onload = () => {
      if (cancelled) return;
      try {
        const canvas = document.createElement("canvas");
        canvas.width = 20;
        canvas.height = 20;
        const ctx = canvas.getContext("2d");
        if (!ctx) return;
        ctx.drawImage(img, 0, 0, 20, 20);
        const { data } = ctx.getImageData(0, 0, 20, 20);

        let bestH = 0.96;
        let bestS = 0.65;
        let bestWeight = -1;

        for (let i = 0; i < data.length; i += 4) {
          const r = data[i];
          const g = data[i + 1];
          const b = data[i + 2];
          const [h, s, l] = rgbToHsl(r, g, b);
          // Favor rich saturated mid-tones (like Spotify lyrics background)
          if (l < 0.12 || l > 0.85) continue;
          const weight = s * 1.6 + (1 - Math.abs(l - 0.45));
          if (weight > bestWeight) {
            bestWeight = weight;
            bestH = h;
            bestS = Math.max(0.42, Math.min(0.78, s));
          }
        }

        if (bestWeight < 0.25) {
          setPalette(DEFAULT_CRIMSON);
          return;
        }

        const [topR, topG, topB] = hslToRgb(bestH, bestS, 0.21);
        const [midR, midG, midB] = hslToRgb(bestH, bestS * 0.9, 0.12);
        const [glowR, glowG, glowB] = hslToRgb(bestH, Math.min(0.85, bestS * 1.15), 0.46);

        setPalette({
          r: topR,
          g: topG,
          b: topB,
          lyricsBg: `linear-gradient(170deg, rgb(${topR}, ${topG}, ${topB}) 0%, rgb(${midR}, ${midG}, ${midB}) 68%, rgb(10, 10, 12) 100%)`,
          glowColor: `rgba(${glowR}, ${glowG}, ${glowB}, 0.28)`,
        });
      } catch {
        setPalette(DEFAULT_CRIMSON);
      }
    };

    img.onerror = () => {
      if (!cancelled) setPalette(DEFAULT_CRIMSON);
    };

    return () => {
      cancelled = true;
    };
  }, [coverUrl]);

  return palette;
}
