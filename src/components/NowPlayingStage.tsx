"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Columns2,
  Disc3,
  Heart,
  ListMusic,
  Loader2,
  Mic2,
  MonitorSpeaker,
  MoreHorizontal,
  Pause,
  Play,
  PlaySquare,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { useAmbientColor } from "@/lib/ambient-color";
import { LyricsView } from "./LyricsView";
import { TiltCover } from "./TiltCover";
import { VinylDisc } from "./VinylDisc";
import { DeviceConnectMenu } from "./DeviceConnectMenu";

function formatTime(sec: number): string {
  if (!sec || Number.isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function NowPlayingStage() {
  const {
    currentTrack,
    isPlaying,
    isBuffering,
    currentTime,
    duration,
    shuffle,
    repeat,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    isQueueOpen,
    setIsQueueOpen,
    stageMode,
    setStageMode,
    connectedPeers,
    audioOutputDeviceName,
    isRemoteControlling,
    togglePlay,
    nextTrack,
    prevTrack,
    seekTo,
    toggleShuffle,
    cycleRepeat,
    toggleVideoMode,
    toggleLyricsMode,
    toggleSplitMode,
    toggleLike,
    openTrackContextMenu,
    ytHostRef,
  } = usePlayer();

  const [lyricsEditorOpen, setLyricsEditorOpen] = useState(false);
  const [connectSheetOpen, setConnectSheetOpen] = useState(false);
  const ambient = useAmbientColor(currentTrack?.coverUrl);
  const showVideo = isNowPlayingOpen && (stageMode === "video" || stageMode === "split");
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const primaryPeer = connectedPeers[0] ?? null;
  const activeOutputLabel = audioOutputDeviceName || primaryPeer?.deviceName || null;

  return (
    <>
      {/* Persistent YouTube Player Wrapper: stays non-occluded with non-zero 8-bit alpha (>= 4/255) so Chromium never throttles OOPIF currentTime updates */}
      <div
        className={
          showVideo
            ? stageMode === "split"
              ? "fixed z-[65] md:z-40 left-3 right-3 top-[calc(64px+env(safe-area-inset-top,0px))] h-[26vh] lg:h-auto md:left-[268px] md:right-4 lg:right-[43%] md:top-[calc(78px+var(--st-titlebar-h,0px))] md:bottom-[112px] flex items-center justify-center pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "fixed z-[65] md:z-40 left-3 right-3 top-[calc(68px+env(safe-area-inset-top,0px))] bottom-[204px] md:left-[268px] md:right-4 xl:right-[332px] md:top-[calc(78px+var(--st-titlebar-h,0px))] md:bottom-[112px] flex items-center justify-center pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            : "fixed bottom-1 right-1 w-[8px] h-[8px] opacity-[0.015] pointer-events-none z-[62] md:z-[35] overflow-hidden"
        }
      >
        <div
          className={`w-full max-w-4xl aspect-video max-h-full rounded-[18px] sm:rounded-[22px] overflow-hidden bg-black shadow-[0_32px_80px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.12] transition-transform duration-500 ${
            showVideo ? "scale-100 opacity-100" : "scale-100"
          }`}
        >
          <div ref={ytHostRef} className="w-full h-full" />
        </div>
      </div>

      {/* Expanded Now Playing Canvas Overlay (Full-screen on Mobile, Card Stage on Desktop) */}
      <AnimatePresence>
        {isNowPlayingOpen && currentTrack && (
          <motion.div
            key="now-playing-stage"
            initial={{ opacity: 0, y: 24, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.99 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="fixed inset-0 z-[60] md:absolute md:inset-0 md:z-30 flex flex-col overflow-hidden rounded-none md:rounded-[24px] md:ring-1 md:ring-white/[0.08] bg-[#0A0A0C] pt-[env(safe-area-inset-top,0px)] pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] md:pt-0 md:pb-0 transition-[background] duration-700"
            style={{
              background:
                stageMode === "lyrics"
                  ? ambient.lyricsBg
                  : `radial-gradient(circle at 35% 22%, ${ambient.glowColor} 0%, #111115 54%, #0A0A0C 100%)`,
            }}
          >
            {/* Top Stage Bar */}
            <div className="flex items-center justify-between px-4 sm:px-8 pt-3.5 sm:pt-5 pb-2.5 shrink-0 z-10 gap-2">
              <div className="flex items-center gap-2.5 min-w-0">
                <button
                  onClick={() => setIsNowPlayingOpen(false)}
                  title="Minimizar palco"
                  className="p-2 rounded-full bg-white/[0.08] hover:bg-white/[0.14] text-white/90 hover:text-white transition-colors cursor-pointer shrink-0"
                >
                  <ChevronDown className="w-5 h-5 sm:w-4 sm:h-4" />
                </button>
                <div className="min-w-0">
                  <span className="text-sm sm:text-base font-bold tracking-[-0.02em] text-white truncate block">
                    {currentTrack.album || currentTrack.genre}
                  </span>
                  {(isRemoteControlling || primaryPeer) && (
                    <button
                      type="button"
                      onClick={() => setConnectSheetOpen(true)}
                      className="text-[10.5px] font-semibold text-emerald-400 flex items-center gap-1 truncate cursor-pointer"
                    >
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
                      {isRemoteControlling && activeOutputLabel
                        ? `Tocando em ${activeOutputLabel}`
                        : `Live · ${primaryPeer?.deviceName}`}
                    </button>
                  )}
                </div>
              </div>

              {/* Top-Right Mode Switcher Icons */}
              <div className="flex items-center gap-1 bg-black/30 backdrop-blur-xl px-1.5 py-1 rounded-full ring-1 ring-white/[0.09] shrink-0">
                <button
                  onClick={() => setStageMode("cover")}
                  title="Capa do álbum"
                  className={`relative p-2 rounded-full transition-colors cursor-pointer ${
                    stageMode === "cover"
                      ? "text-white bg-white/[0.15]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Disc3 className="w-[17px] h-[17px]" />
                </button>

                <button
                  onClick={toggleVideoMode}
                  title="Videoclipe no palco (Tecla V)"
                  className={`relative inline-flex items-center gap-1.5 px-2.5 sm:px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    stageMode === "video"
                      ? "bg-[#E11D48] text-white shadow-[0_4px_18px_rgba(225,29,72,0.45)]"
                      : "text-white/80 hover:text-white hover:bg-white/[0.08] ring-1 ring-[#E11D48]/50"
                  }`}
                >
                  <PlaySquare className="w-[16px] h-[16px]" />
                  <span className="hidden sm:inline">Videoclipe</span>
                </button>

                <button
                  onClick={toggleSplitMode}
                  title="Palco dividido: Clipe + Letra (Tecla S)"
                  className={`relative inline-flex items-center gap-1.5 px-2 sm:px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                    stageMode === "split"
                      ? "bg-white/[0.16] text-white"
                      : "text-white/65 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  <Columns2 className="w-[16px] h-[16px]" />
                  <span className="hidden md:inline">Clipe + Letra</span>
                </button>

                <button
                  onClick={toggleLyricsMode}
                  title="Letra da música (Tecla L)"
                  className={`relative p-2 rounded-full transition-colors cursor-pointer ${
                    stageMode === "lyrics"
                      ? "text-white bg-white/[0.15]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Mic2 className="w-[17px] h-[17px]" />
                  {(stageMode === "lyrics" || stageMode === "split") && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E11D48]" />
                  )}
                </button>

                {(stageMode === "lyrics" || stageMode === "split") ? (
                  <button
                    onClick={() => setLyricsEditorOpen((v) => !v)}
                    title="Vincular ou corrigir letra"
                    className={`p-2 rounded-full transition-colors cursor-pointer ${
                      lyricsEditorOpen
                        ? "text-white bg-white/[0.16]"
                        : "text-white/60 hover:text-white"
                    }`}
                  >
                    <MoreHorizontal className="w-[17px] h-[17px]" />
                  </button>
                ) : (
                  <button
                    onClick={(e) => openTrackContextMenu(e, currentTrack)}
                    title="Opções da faixa"
                    className="md:hidden p-2 rounded-full text-white/70 hover:text-white transition-colors cursor-pointer"
                  >
                    <MoreHorizontal className="w-[17px] h-[17px]" />
                  </button>
                )}
              </div>
            </div>

            {/* Stage Body */}
            <div
              className="flex-1 min-h-0 px-4 sm:px-6 pb-2 md:pb-6 flex items-center justify-center relative"
              style={{ perspective: 1200 }}
            >
              <AnimatePresence mode="wait">
                {stageMode === "cover" && (
                  <motion.div
                    key="mode-cover"
                    initial={{ opacity: 0, rotateY: -12, scale: 0.94 }}
                    animate={{ opacity: 1, rotateY: 0, scale: 1 }}
                    exit={{ opacity: 0, rotateY: 12, scale: 0.94 }}
                    transition={{ type: "spring", stiffness: 260, damping: 26 }}
                    className="flex flex-col items-center text-center max-w-md w-full"
                  >
                    <div className="relative flex items-center justify-center translate-x-[13%] sm:translate-x-[18%]">
                      <motion.div
                        initial={{ x: 56, opacity: 0 }}
                        animate={{ x: 0, opacity: 1 }}
                        exit={{ x: 56, opacity: 0 }}
                        transition={{
                          type: "spring",
                          stiffness: 220,
                          damping: 24,
                          delay: 0.05,
                        }}
                        className="absolute -left-[30%] sm:-left-[42%] z-0 w-[88%] sm:w-[92%] h-[88%] sm:h-[92%] pointer-events-none select-none"
                      >
                        <VinylDisc
                          coverUrl={currentTrack.coverUrl}
                          isPlaying={isPlaying}
                        />
                      </motion.div>

                      <div className="relative z-10">
                        <TiltCover
                          src={currentTrack.coverUrl}
                          alt={currentTrack.title}
                          reflection
                          className="w-[216px] h-[216px] sm:w-[330px] sm:h-[330px] rounded-[20px] sm:rounded-[22px] group"
                        >
                          <button
                            onClick={toggleVideoMode}
                            className="absolute bottom-3.5 right-3.5 px-3.5 py-1.5 rounded-full bg-black/70 backdrop-blur-xl text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-[#E11D48] hover:ring-[#E11D48] transition-all inline-flex items-center gap-1.5 cursor-pointer"
                          >
                            <PlaySquare className="w-3.5 h-3.5" />
                            Videoclipe
                          </button>
                        </TiltCover>
                      </div>
                    </div>

                    <div
                      onContextMenu={(e) => openTrackContextMenu(e, currentTrack)}
                      className="mt-6 sm:mt-10 flex items-center justify-between sm:justify-center gap-3 w-full max-w-[320px] sm:max-w-full"
                    >
                      <div className="min-w-0 text-left sm:text-center flex-1">
                        <h1 className="text-xl sm:text-[26px] font-bold tracking-[-0.03em] text-[#F5F5F7] leading-tight truncate">
                          {currentTrack.title}
                        </h1>
                        <p className="text-[14px] sm:text-[15px] text-[#8A8A93] mt-1 truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleLike(currentTrack.id)}
                        className="p-2.5 rounded-full hover:bg-white/10 transition-transform active:scale-125 shrink-0 cursor-pointer"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            currentTrack.isLiked
                              ? "fill-[#E11D48] text-[#E11D48]"
                              : "text-white/60 hover:text-white"
                          }`}
                        />
                      </button>
                    </div>
                  </motion.div>
                )}

                {stageMode === "lyrics" && (
                  <motion.div
                    key="mode-lyrics"
                    initial={{ opacity: 0, y: 18 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -18 }}
                    transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    className="w-full h-full min-h-0"
                  >
                    <LyricsView
                      showEditor={lyricsEditorOpen}
                      onCloseEditor={() => setLyricsEditorOpen(false)}
                    />
                  </motion.div>
                )}

                {stageMode === "split" && (
                  <motion.div
                    key="mode-split"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: 16 }}
                    transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    className="w-full h-full min-h-0 flex flex-col lg:flex-row lg:justify-end pt-[calc(26vh+8px)] lg:pt-0"
                  >
                    <div
                      className="w-full lg:w-[41%] flex-1 lg:flex-none lg:h-full min-h-0 flex flex-col rounded-[20px] sm:rounded-[22px] ring-1 ring-white/[0.1] p-3.5 sm:p-6 shadow-2xl overflow-hidden transition-[background] duration-700"
                      style={{ background: ambient.lyricsBg }}
                    >
                      <LyricsView
                        compact
                        showEditor={lyricsEditorOpen}
                        onCloseEditor={() => setLyricsEditorOpen(false)}
                      />
                    </div>
                  </motion.div>
                )}

                {stageMode === "video" && (
                  <motion.div
                    key="mode-video"
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={{ opacity: 0 }}
                    className="w-full h-full pointer-events-none flex flex-col justify-end md:hidden pb-1"
                  >
                    <div className="pointer-events-auto flex items-center justify-between gap-2 px-1">
                      <div className="min-w-0">
                        <p className="text-base font-bold text-white truncate">
                          {currentTrack.title}
                        </p>
                        <p className="text-xs text-[#8A8A93] truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleLike(currentTrack.id)}
                        className="p-2 rounded-full bg-white/[0.07]"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            currentTrack.isLiked
                              ? "fill-[#E11D48] text-[#E11D48]"
                              : "text-white/70"
                          }`}
                        />
                      </button>
                    </div>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* MOBILE TOUCH TRANSPORT CONTROLS (< md) */}
            <div className="md:hidden px-5 pt-2 pb-3 shrink-0 space-y-3 bg-gradient-to-t from-black/75 via-black/35 to-transparent">
              {/* Scrubber */}
              <div className="space-y-1.5">
                <div className="relative h-2 bg-white/[0.15] rounded-full">
                  <div
                    className="h-full bg-gradient-to-r from-[#E11D48] to-[#FB7185] rounded-full relative"
                    style={{ width: `${progress}%` }}
                  >
                    <span className="absolute right-0 top-1/2 -translate-y-1/2 w-3.5 h-3.5 rounded-full bg-white shadow-[0_0_10px_rgba(225,29,72,0.9)]" />
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={duration || 100}
                    step={0.5}
                    value={currentTime}
                    onChange={(e) => seekTo(Number(e.target.value))}
                    className="absolute -inset-y-2 inset-x-0 w-full h-6 opacity-0 cursor-pointer"
                  />
                </div>
                <div className="flex items-center justify-between text-[11px] font-medium text-white/60 tabular-nums">
                  <span>{formatTime(currentTime)}</span>
                  <span>{formatTime(duration)}</span>
                </div>
              </div>

              {/* Primary Buttons */}
              <div className="flex items-center justify-between px-1">
                <button
                  type="button"
                  onClick={toggleShuffle}
                  aria-label="Aleatório"
                  className={`p-2.5 rounded-full transition-colors ${
                    shuffle ? "text-[#E11D48]" : "text-white/65"
                  }`}
                >
                  <Shuffle className="w-5 h-5" />
                </button>

                <button
                  type="button"
                  onClick={prevTrack}
                  aria-label="Faixa anterior"
                  className="p-2.5 text-white active:scale-90 transition-transform"
                >
                  <SkipBack className="w-7 h-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={togglePlay}
                  aria-label={isPlaying ? "Pausar" : "Tocar"}
                  className="w-14 h-14 rounded-full bg-[#F5F5F7] text-[#0A0A0C] flex items-center justify-center shadow-[0_10px_28px_rgba(255,255,255,0.22)] active:scale-92 transition-transform"
                >
                  {isBuffering ? (
                    <Loader2 className="w-6 h-6 animate-spin text-[#E11D48]" />
                  ) : isPlaying ? (
                    <Pause className="w-6 h-6 fill-current" />
                  ) : (
                    <Play className="w-6 h-6 fill-current ml-0.5" />
                  )}
                </button>

                <button
                  type="button"
                  onClick={nextTrack}
                  aria-label="Próxima faixa"
                  className="p-2.5 text-white active:scale-90 transition-transform"
                >
                  <SkipForward className="w-7 h-7 fill-current" />
                </button>

                <button
                  type="button"
                  onClick={cycleRepeat}
                  aria-label="Repetir"
                  className={`p-2.5 rounded-full transition-colors ${
                    repeat !== "off" ? "text-[#E11D48]" : "text-white/65"
                  }`}
                >
                  {repeat === "one" ? (
                    <Repeat1 className="w-5 h-5" />
                  ) : (
                    <Repeat className="w-5 h-5" />
                  )}
                </button>
              </div>

              {/* Bottom Utility Bar: Connect Switcher & Queue */}
              <div className="flex items-center justify-between pt-0.5 text-xs text-white/65 gap-2">
                <button
                  type="button"
                  onClick={() => setConnectSheetOpen(true)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ring-1 transition-colors max-w-[68%] ${
                    isRemoteControlling || primaryPeer
                      ? "bg-emerald-500/15 text-emerald-300 ring-emerald-400/35"
                      : "bg-white/[0.08] text-white/85 ring-white/[0.1]"
                  }`}
                >
                  <MonitorSpeaker className="w-3.5 h-3.5 shrink-0" />
                  <span className="truncate">
                    {isRemoteControlling && activeOutputLabel
                      ? `Tocando em ${activeOutputLabel}`
                      : primaryPeer
                      ? `Dispositivos (${connectedPeers.length + 1})`
                      : "Dispositivos"}
                  </span>
                </button>
                <button
                  type="button"
                  onClick={() => setIsQueueOpen(!isQueueOpen)}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full ring-1 transition-colors shrink-0 ${
                    isQueueOpen
                      ? "bg-[#E11D48]/20 text-[#FB7185] ring-[#E11D48]/40"
                      : "bg-white/[0.08] text-white/85 ring-white/[0.1]"
                  }`}
                >
                  <ListMusic className="w-3.5 h-3.5" />
                  Fila
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <DeviceConnectMenu
        open={connectSheetOpen}
        onClose={() => setConnectSheetOpen(false)}
        variant="sheet"
      />
    </>
  );
}
