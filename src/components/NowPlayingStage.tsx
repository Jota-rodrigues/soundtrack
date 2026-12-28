"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Columns2,
  Disc3,
  Heart,
  Mic2,
  MoreHorizontal,
  PlaySquare,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { useAmbientColor } from "@/lib/ambient-color";
import { LyricsView } from "./LyricsView";
import { TiltCover } from "./TiltCover";
import { VinylDisc } from "./VinylDisc";

export function NowPlayingStage() {
  const {
    currentTrack,
    isPlaying,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    stageMode,
    setStageMode,
    toggleVideoMode,
    toggleLyricsMode,
    toggleSplitMode,
    toggleLike,
    openTrackContextMenu,
    ytHostRef,
  } = usePlayer();

  const [lyricsEditorOpen, setLyricsEditorOpen] = useState(false);
  const ambient = useAmbientColor(currentTrack?.coverUrl);
  const showVideo = isNowPlayingOpen && (stageMode === "video" || stageMode === "split");

  return (
    <>
      {/* Persistent YouTube Player Wrapper: stays mounted inside viewport so Chrome never throttles audio */}
      <div
        className={
          showVideo
            ? stageMode === "split"
              ? "fixed z-40 left-4 md:left-[268px] right-4 lg:right-[43%] top-[calc(78px+var(--st-titlebar-h,0px))] bottom-[112px] flex items-center justify-center pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
              : "fixed z-40 left-4 md:left-[268px] right-4 xl:right-[332px] top-[calc(78px+var(--st-titlebar-h,0px))] bottom-[112px] flex items-center justify-center pointer-events-auto transition-all duration-500 ease-[cubic-bezier(0.22,1,0.36,1)]"
            : "fixed bottom-4 right-4 w-[220px] h-[124px] opacity-[0.002] pointer-events-none z-0 overflow-hidden"
        }
      >
        <div
          className={`w-full max-w-4xl aspect-video rounded-[22px] overflow-hidden bg-black shadow-[0_32px_80px_rgba(0,0,0,0.8)] ring-1 ring-white/[0.12] transition-transform duration-500 ${
            showVideo ? "scale-100 opacity-100" : "scale-100"
          }`}
        >
          <div ref={ytHostRef} className="w-full h-full" />
        </div>
      </div>

      {/* Expanded Now Playing Canvas Overlay */}
      <AnimatePresence>
        {isNowPlayingOpen && currentTrack && (
          <motion.div
            key="now-playing-stage"
            initial={{ opacity: 0, y: 20, scale: 0.99 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 20, scale: 0.99 }}
            transition={{ type: "spring", stiffness: 280, damping: 28 }}
            className="absolute inset-0 z-30 flex flex-col overflow-hidden rounded-[24px] ring-1 ring-white/[0.08] transition-[background] duration-700"
            style={{
              background:
                stageMode === "lyrics"
                  ? ambient.lyricsBg
                  : `radial-gradient(circle at 35% 22%, ${ambient.glowColor} 0%, #111115 54%, #0A0A0C 100%)`,
            }}
          >
            {/* Clean Spotify-like Top Stage Bar */}
            <div className="flex items-center justify-between px-6 sm:px-8 pt-5 pb-3 shrink-0 z-10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setIsNowPlayingOpen(false)}
                  title="Minimizar palco"
                  className="p-2 rounded-full bg-white/[0.07] hover:bg-white/[0.14] text-white/85 hover:text-white transition-colors"
                >
                  <ChevronDown className="w-4 h-4" />
                </button>
                <span className="text-base font-bold tracking-[-0.02em] text-white truncate">
                  {currentTrack.album || currentTrack.genre}
                </span>
              </div>

              {/* Top-Right Mode Icons (matching user's Spotify screenshots) */}
              <div className="flex items-center gap-1.5 bg-black/25 backdrop-blur-xl px-2 py-1.5 rounded-full ring-1 ring-white/[0.09]">
                <button
                  onClick={() => setStageMode("cover")}
                  title="Capa do álbum"
                  className={`relative p-2 rounded-full transition-colors ${
                    stageMode === "cover"
                      ? "text-white bg-white/[0.14]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Disc3 className="w-[18px] h-[18px]" />
                </button>

                <button
                  onClick={toggleVideoMode}
                  title="Videoclipe no palco (Tecla V)"
                  className={`relative inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    stageMode === "video"
                      ? "bg-[#E11D48] text-white shadow-[0_4px_18px_rgba(225,29,72,0.45)]"
                      : "text-white/80 hover:text-white hover:bg-white/[0.08] ring-1 ring-[#E11D48]/50"
                  }`}
                >
                  <PlaySquare className="w-[17px] h-[17px]" />
                  <span className="hidden sm:inline">Videoclipe</span>
                </button>

                <button
                  onClick={toggleSplitMode}
                  title="Palco dividido: Clipe + Letra (Tecla S)"
                  className={`relative inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    stageMode === "split"
                      ? "bg-white/[0.16] text-white"
                      : "text-white/65 hover:text-white hover:bg-white/[0.08]"
                  }`}
                >
                  <Columns2 className="w-[17px] h-[17px]" />
                  <span className="hidden md:inline">Clipe + Letra</span>
                </button>

                <button
                  onClick={toggleLyricsMode}
                  title="Letra da música (Tecla L)"
                  className={`relative p-2 rounded-full transition-colors ${
                    stageMode === "lyrics"
                      ? "text-white bg-white/[0.14]"
                      : "text-white/60 hover:text-white"
                  }`}
                >
                  <Mic2 className="w-[18px] h-[18px]" />
                  {(stageMode === "lyrics" || stageMode === "split") && (
                    <span className="absolute -bottom-0.5 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E11D48]" />
                  )}
                </button>

                {(stageMode === "lyrics" || stageMode === "split") && (
                  <>
                    <span className="w-px h-4 bg-white/15 mx-1" />
                    <button
                      onClick={() => setLyricsEditorOpen((v) => !v)}
                      title="Vincular ou corrigir letra"
                      className={`p-2 rounded-full transition-colors ${
                        lyricsEditorOpen
                          ? "text-white bg-white/[0.16]"
                          : "text-white/60 hover:text-white"
                      }`}
                    >
                      <MoreHorizontal className="w-[18px] h-[18px]" />
                    </button>
                  </>
                )}
              </div>
            </div>

            {/* Stage Body with 3D / spring transitions */}
            <div
              className="flex-1 min-h-0 px-6 pb-6 flex items-center justify-center relative"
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
                    <div className="relative flex items-center justify-center">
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
                        className="absolute -left-[38%] sm:-left-[42%] z-0 w-[92%] h-[92%] pointer-events-none select-none"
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
                          className="w-64 h-64 sm:w-[330px] sm:h-[330px] rounded-[22px] group"
                        >
                          <button
                            onClick={toggleVideoMode}
                            className="absolute bottom-3.5 right-3.5 px-3.5 py-1.5 rounded-full bg-black/70 backdrop-blur-xl text-xs font-semibold text-white ring-1 ring-white/15 hover:bg-[#E11D48] hover:ring-[#E11D48] transition-all inline-flex items-center gap-1.5"
                          >
                            <PlaySquare className="w-3.5 h-3.5" />
                            Videoclipe
                          </button>
                        </TiltCover>
                      </div>
                    </div>

                    <div
                      onContextMenu={(e) => openTrackContextMenu(e, currentTrack)}
                      className="mt-10 flex items-center gap-3 max-w-full"
                    >
                      <div className="min-w-0">
                        <h1 className="text-2xl sm:text-[26px] font-bold tracking-[-0.03em] text-[#F5F5F7] leading-tight truncate">
                          {currentTrack.title}
                        </h1>
                        <p className="text-[15px] text-[#8A8A93] mt-1 truncate">
                          {currentTrack.artist}
                        </p>
                      </div>
                      <button
                        onClick={() => toggleLike(currentTrack.id)}
                        className="p-2 rounded-full hover:bg-white/10 transition-transform active:scale-125 shrink-0"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            currentTrack.isLiked
                              ? "fill-[#E11D48] text-[#E11D48]"
                              : "text-white/50 hover:text-white"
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
                    className="w-full h-full"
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
                    initial={{ opacity: 0, x: 24 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 24 }}
                    transition={{ type: "spring", stiffness: 280, damping: 28 }}
                    className="w-full h-full min-h-0 flex justify-end"
                  >
                    <div
                      className="w-full lg:w-[41%] h-full min-h-0 flex flex-col rounded-[22px] ring-1 ring-white/[0.1] p-4 sm:p-6 shadow-2xl overflow-hidden transition-[background] duration-700"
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
                    className="w-full h-full pointer-events-none"
                  />
                )}
              </AnimatePresence>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
