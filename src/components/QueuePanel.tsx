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
    <aside className="hidden xl:flex flex-col w-[300px] bg-[#1F1F24]/70 rounded-xl border border-white/5 p-4 shrink-0 overflow-hidden">
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-4 text-sm font-semibold">
          <button
            onClick={() => setTab("queue")}
            className={`pb-1 border-b-2 transition-colors ${
              tab === "queue"
                ? "border-[#FF4D4D] text-white"
                : "border-transparent text-white/50 hover:text-white"
            }`}
          >
            Fila
          </button>
          <button
            onClick={() => setTab("history")}
            className={`pb-1 border-b-2 transition-colors ${
              tab === "history"
                ? "border-[#FF4D4D] text-white"
                : "border-transparent text-white/50 hover:text-white"
            }`}
          >
            Tocado recentemente
          </button>
        </div>
        <button
          onClick={() => setIsQueueOpen(false)}
          className="p-1 rounded-full text-white/50 hover:text-white hover:bg-white/10"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-5 pr-1">
        {tab === "queue" ? (
          <>
            {currentTrack && (
              <div>
                <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">
                  Tocando agora
                </p>
                <div className="flex items-center gap-3 p-2 rounded-lg bg-white/5">
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="w-11 h-11 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-[#FF4D4D] truncate">
                      {currentTrack.title}
                    </p>
                    <p className="text-xs text-white/60 truncate">{currentTrack.artist}</p>
                  </div>
                  {isPlaying && (
                    <div className="flex items-end gap-0.5 h-4 shrink-0 pr-1">
                      <span className="w-1 h-full bg-[#FF4D4D] rounded-full animate-eq-1" />
                      <span className="w-1 h-full bg-[#FF4D4D] rounded-full animate-eq-2" />
                      <span className="w-1 h-full bg-[#FF4D4D] rounded-full animate-eq-3" />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <p className="text-xs font-bold uppercase tracking-wider text-white/50 mb-2">
                Próximas da fila
              </p>
              {queue.length === 0 ? (
                <p className="text-xs text-white/40 py-4">Nenhuma música na fila.</p>
              ) : (
                <div className="space-y-1">
                  {queue.map((track, idx) => (
                    <button
                      key={`${track.id}-${idx}`}
                      onClick={() => playTrack(track)}
                      className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/10 transition-colors text-left group"
                    >
                      <img
                        src={track.coverUrl}
                        alt={track.title}
                        className="w-10 h-10 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-medium text-white truncate group-hover:text-[#FF8A8A]">
                          {track.title}
                        </p>
                        <p className="text-xs text-white/50 truncate">{track.artist}</p>
                      </div>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-1">
            {history.length === 0 ? (
              <p className="text-xs text-white/40 py-4">Seu histórico aparecerá aqui.</p>
            ) : (
              history.map((track, idx) => (
                <button
                  key={`${track.id}-hist-${idx}`}
                  onClick={() => playTrack(track)}
                  className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/10 transition-colors text-left"
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-medium text-white truncate">{track.title}</p>
                    <p className="text-xs text-white/50 truncate">{track.artist}</p>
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
