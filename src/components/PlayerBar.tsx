"use client";

import React from "react";
import {
  Columns2,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Mic2,
  Pause,
  Play,
  PlaySquare,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

function formatTime(sec: number): string {
  if (!sec || Number.isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function PlayerBar() {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    volume,
    isMuted,
    shuffle,
    repeat,
    stageMode,
    isNowPlayingOpen,
    isQueueOpen,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    setVolumeLevel,
    toggleMute,
    toggleShuffle,
    cycleRepeat,
    toggleVideoMode,
    toggleLyricsMode,
    toggleSplitMode,
    setIsNowPlayingOpen,
    setIsQueueOpen,
    toggleLike,
  } = usePlayer();

  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;

  return (
    <footer className="h-[88px] bg-[#0E1116] border-t border-white/10 px-4 flex items-center justify-between gap-4 shrink-0 z-50">
      {/* Left: Track info */}
      <div className="flex items-center gap-3 w-[30%] min-w-[180px]">
        {currentTrack ? (
          <>
            <button
              onClick={() => setIsNowPlayingOpen(!isNowPlayingOpen)}
              title="Abrir / Minimizar Palco"
              className="relative w-14 h-14 rounded-lg overflow-hidden shrink-0 group border border-white/10"
            >
              <img
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="w-full h-full object-cover group-hover:scale-105 transition-transform"
              />
            </button>
            <div className="min-w-0">
              <button
                onClick={() => setIsNowPlayingOpen(true)}
                className="text-sm font-semibold text-white hover:underline truncate block text-left max-w-full"
              >
                {currentTrack.title}
              </button>
              <p className="text-xs text-[#6B7280] truncate">{currentTrack.artist}</p>
            </div>
            <button
              onClick={() => toggleLike(currentTrack.id)}
              title="Curtir"
              className="p-1.5 rounded-full hover:bg-white/10 transition-transform active:scale-125 shrink-0"
            >
              <Heart
                className={`w-4 h-4 ${
                  currentTrack.isLiked ? "fill-[#FF4D4D] text-[#FF4D4D]" : "text-white/60 hover:text-white"
                }`}
              />
            </button>
          </>
        ) : (
          <div className="text-xs text-[#6B7280]">Escolha uma música para começar</div>
        )}
      </div>

      {/* Center: Playback controls & scrubber */}
      <div className="flex flex-col items-center gap-1.5 w-[40%] max-w-xl">
        <div className="flex items-center gap-4">
          <button
            onClick={toggleShuffle}
            title="Aleatório"
            className={`p-1.5 rounded-full transition-colors ${
              shuffle ? "text-[#FF4D4D]" : "text-white/60 hover:text-white"
            }`}
          >
            <Shuffle className="w-4 h-4" />
          </button>

          <button
            onClick={prevTrack}
            title="Anterior"
            className="p-1.5 text-white/80 hover:text-white transition-colors"
          >
            <SkipBack className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={togglePlay}
            title={isPlaying ? "Pausar (Espaço)" : "Tocar (Espaço)"}
            className="w-10 h-10 rounded-full bg-[#FF4D4D] hover:bg-[#FF8A8A] text-white flex items-center justify-center shadow-lg shadow-[#FF4D4D]/25 transition-transform active:scale-95"
          >
            {isBuffering ? (
              <Loader2 className="w-5 h-5 animate-spin" />
            ) : isPlaying ? (
              <Pause className="w-5 h-5 fill-current" />
            ) : (
              <Play className="w-5 h-5 fill-current ml-0.5" />
            )}
          </button>

          <button
            onClick={nextTrack}
            title="Próxima"
            className="p-1.5 text-white/80 hover:text-white transition-colors"
          >
            <SkipForward className="w-5 h-5 fill-current" />
          </button>

          <button
            onClick={cycleRepeat}
            title="Repetir"
            className={`p-1.5 rounded-full transition-colors ${
              repeat !== "off" ? "text-[#FF4D4D]" : "text-white/60 hover:text-white"
            }`}
          >
            {repeat === "one" ? <Repeat1 className="w-4 h-4" /> : <Repeat className="w-4 h-4" />}
          </button>
        </div>

        <div className="w-full flex items-center gap-2.5">
          <span className="text-[11px] text-[#6B7280] w-9 text-right tabular-nums">
            {formatTime(currentTime)}
          </span>
          <div className="relative flex-1 h-1.5 bg-white/15 rounded-full group cursor-pointer">
            <div
              className="h-full bg-[#FF4D4D] rounded-full transition-all duration-150"
              style={{ width: `${progress}%` }}
            />
            <input
              type="range"
              min={0}
              max={duration || 100}
              value={currentTime}
              onChange={(e) => seekTo(Number(e.target.value))}
              className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
            />
          </div>
          <span className="text-[11px] text-[#6B7280] w-9 tabular-nums">
            {formatTime(duration)}
          </span>
        </div>
      </div>

      {/* Right: Lyrics, Video, Split, Queue, Volume */}
      <div className="flex items-center justify-end gap-2 w-[30%]">
        <button
          onClick={toggleLyricsMode}
          title="Letra (L)"
          className={`p-2 rounded-lg transition-colors ${
            isNowPlayingOpen && (stageMode === "lyrics" || stageMode === "split")
              ? "text-[#FF4D4D] bg-[#FF4D4D]/15"
              : "text-white/65 hover:text-white hover:bg-white/10"
          }`}
        >
          <Mic2 className="w-4 h-4" />
        </button>

        <button
          onClick={toggleVideoMode}
          title="Videoclipe (V)"
          className={`p-2 rounded-lg transition-colors ${
            isNowPlayingOpen && (stageMode === "video" || stageMode === "split")
              ? "text-[#FF4D4D] bg-[#FF4D4D]/15"
              : "text-white/65 hover:text-white hover:bg-white/10"
          }`}
        >
          <PlaySquare className="w-4 h-4" />
        </button>

        <button
          onClick={toggleSplitMode}
          title="Clipe + Letra juntos (S)"
          className={`hidden md:inline-flex p-2 rounded-lg transition-colors ${
            isNowPlayingOpen && stageMode === "split"
              ? "text-[#FF4D4D] bg-[#FF4D4D]/15"
              : "text-white/65 hover:text-white hover:bg-white/10"
          }`}
        >
          <Columns2 className="w-4 h-4" />
        </button>

        <button
          onClick={() => setIsQueueOpen(!isQueueOpen)}
          title="Fila"
          className={`hidden lg:inline-flex p-2 rounded-lg transition-colors ${
            isQueueOpen ? "text-[#FF4D4D]" : "text-white/65 hover:text-white hover:bg-white/10"
          }`}
        >
          <ListMusic className="w-4 h-4" />
        </button>

        <div className="hidden sm:flex items-center gap-1.5 ml-1">
          <button
            onClick={toggleMute}
            className="p-1.5 text-white/65 hover:text-white transition-colors"
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>
          <input
            type="range"
            min={0}
            max={100}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolumeLevel(Number(e.target.value))}
            className="w-20 accent-[#FF4D4D] cursor-pointer"
          />
        </div>

        <button
          onClick={() => setIsNowPlayingOpen(!isNowPlayingOpen)}
          title="Expandir palco"
          className="p-2 rounded-lg text-white/65 hover:text-white hover:bg-white/10 transition-colors"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
      </div>
    </footer>
  );
}
