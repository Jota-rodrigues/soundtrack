"use client";

import React, { useEffect, useState, useSyncExternalStore } from "react";
import Image from "next/image";
import { Copy, Minus, Square, X } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

type DragStyle = React.CSSProperties & {
  WebkitAppRegion?: "drag" | "no-drag";
};

const dragRegionStyle: DragStyle = { WebkitAppRegion: "drag" };
const noDragStyle: DragStyle = { WebkitAppRegion: "no-drag" };

const emptySubscribe = () => () => {};
const getIsDesktopSnapshot = () => Boolean(window.soundtrackDesktop?.isDesktop);
const getServerSnapshot = () => false;

export function DesktopTitleBar() {
  const { currentTrack, isPlaying } = usePlayer();
  const isDesktop = useSyncExternalStore(
    emptySubscribe,
    getIsDesktopSnapshot,
    getServerSnapshot
  );
  const [isMaximized, setIsMaximized] = useState(false);

  useEffect(() => {
    if (!isDesktop) return;
    const bridge = window.soundtrackDesktop;
    if (!bridge) return;

    document.documentElement.style.setProperty("--st-titlebar-h", "36px");

    bridge.isMaximized().then(setIsMaximized).catch(() => {});
    const unsubscribe = bridge.onMaximizedChange(setIsMaximized);

    return () => {
      unsubscribe();
      document.documentElement.style.setProperty("--st-titlebar-h", "0px");
    };
  }, [isDesktop]);

  if (!isDesktop) return null;

  return (
    <header
      style={dragRegionStyle}
      onDoubleClick={() => window.soundtrackDesktop?.toggleMaximize()}
      className="h-9 shrink-0 px-3 flex items-center justify-between bg-[#0A0A0C] border-b border-white/[0.06] select-none z-50"
    >
      <div className="flex items-center gap-2.5 min-w-0">
        <Image
          src="/assets/logos/app-icon.svg"
          alt="Soundtrack"
          width={16}
          height={16}
          className="w-4 h-4 rounded-[4px] shrink-0"
        />
        <span className="text-[11px] font-bold tracking-[0.04em] text-[#F5F5F7]/90">
          SOUNDTRACK
        </span>
        <span className="px-1.5 py-0.5 rounded-full bg-white/[0.06] text-[9px] font-semibold tracking-[0.08em] text-[#8A8A93] uppercase">
          Desktop
        </span>

        {currentTrack && (
          <div className="hidden sm:flex items-center gap-2 pl-2 border-l border-white/[0.08] min-w-0">
            <span
              className={`w-1.5 h-1.5 rounded-full shrink-0 ${
                isPlaying ? "bg-[#E11D48] animate-pulse" : "bg-[#8A8A93]/60"
              }`}
            />
            <span className="text-[11px] text-[#8A8A93] truncate max-w-[360px]">
              {currentTrack.title} · {currentTrack.artist}
            </span>
          </div>
        )}
      </div>

      <div style={noDragStyle} className="flex items-center h-full -mr-3">
        <button
          type="button"
          onClick={() => window.soundtrackDesktop?.minimize()}
          title="Minimizar"
          aria-label="Minimizar janela"
          className="h-full w-11 flex items-center justify-center text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          <Minus className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={() => window.soundtrackDesktop?.toggleMaximize()}
          title={isMaximized ? "Restaurar" : "Maximizar"}
          aria-label={isMaximized ? "Restaurar janela" : "Maximizar janela"}
          className="h-full w-11 flex items-center justify-center text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.07] transition-colors cursor-pointer"
        >
          {isMaximized ? (
            <Copy className="w-3 h-3" />
          ) : (
            <Square className="w-3 h-3" />
          )}
        </button>
        <button
          type="button"
          onClick={() => window.soundtrackDesktop?.close()}
          title="Minimizar para a bandeja"
          aria-label="Fechar para a bandeja"
          className="h-full w-11 flex items-center justify-center text-[#8A8A93] hover:text-white hover:bg-[#E11D48] transition-colors cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </header>
  );
}
