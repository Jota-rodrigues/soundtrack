"use client";

import React, { useState } from "react";
import { X } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

export function QueuePanel() {
  const {
    currentTrack,
    queue,
    history,
    isPlaying,
    isQueueOpen,
    setIsQueueOpen,
    isNowPlayingOpen,
    stageMode,
    playTrack,
  } = usePlayer();
  const [tab, setTab] = useState<"queue" | "history">("queue");

  // Auto-hide queue in split mode so video + lyrics get full width
  if (!isQueueOpen || (isNowPlayingOpen && stageMode === "split")) {
    return null;
  }

  return (
    <aside className="hidden xl:flex flex-col w-[304px] bg-[#141418]/80 backdrop-blur-xl rounded-[24px] ring-1 ring-white/[0.08] p-4 shrink-0 overflow-hidden">
      <div className="flex items-center justify-between mb-4 px-1">
        <div className="flex items-center gap-4 text-[13px] font-semibold">
          <button
            onClick={() => setTab("queue")}
            className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === "queue"
                ? "border-[#E11D48] text-[#F5F5F7]"
                : "border-transparent text-[#8A8A93] hover:text-[#F5F5F7]"
            }`}
          >
            Fila
          </button>
          <button
            onClick={() => setTab("history")}
            className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === "history"
                ? "border-[#E11D48] text-[#F5F5F7]"
                : "border-transparent text-[#8A8A93] hover:text-[#F5F5F7]"
            }`}
          >
            Recentes
          </button>
        </div>
        <button
          onClick={() => setIsQueueOpen(false)}
          className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pr-1">
        {tab === "queue" ? (
          <>
            {currentTrack && (
              <div>
                <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8A93] mb-2 px-1">
                  Tocando agora
                </p>
                <div className="flex items-center gap-3 p-2.5 rounded-[14px] bg-white/[0.05] ring-1 ring-white/[0.07]">
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="w-11 h-11 rounded-[10px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.1]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-semibold text-[#E11D48] truncate">
                      {currentTrack.title}
                    </p>
                    <p className="text-[12px] text-[#8A8A93] truncate">{currentTrack.artist}</p>
                  </div>
                  {isPlaying && (
                    <div className="flex items-end gap-[3px] h-3.5 shrink-0 pr-1">
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-1" />
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-2" />
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-3" />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8A93] mb-2 px-1">
                A seguir
              </p>
              {queue.length === 0 ? (
                <p className="text-xs text-[#8A8A93]/70 py-4 px-1">Nenhuma faixa na fila.</p>
              ) : (
                <div className="space-y-0.5">
                  {queue.map((track, idx) => (
                    <button
                      key={`${track.id}-${idx}`}
                      onClick={() => playTrack(track)}
                      className="w-full flex items-center gap-3 p-2 rounded-[12px] hover:bg-white/[0.05] transition-colors text-left group cursor-pointer"
                    >
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="w-10 h-10 rounded-[9px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.08]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-[13.5px] font-medium text-[#F5F5F7] truncate group-hover:text-white">
                          {track.title}
                        </p>
                        <p className="text-[12px] text-[#8A8A93] truncate">{track.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-0.5">
            {history.length === 0 ? (
              <p className="text-xs text-[#8A8A93]/70 py-4 px-1">Seu histórico aparecerá aqui.</p>
            ) : (
              history.map((track, idx) => (
                <button
                  key={`${track.id}-hist-${idx}`}
                  onClick={() => playTrack(track)}
                  className="w-full flex items-center gap-3 p-2 rounded-[12px] hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded-[9px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.08]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-medium text-[#F5F5F7] truncate">{track.title}</p>
                    <p className="text-[12px] text-[#8A8A93] truncate">{track.artist}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </aside>
  );
}
