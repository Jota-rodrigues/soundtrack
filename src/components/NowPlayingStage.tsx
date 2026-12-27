"use client";

import React from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronDown, Columns2, Disc3, Heart, Mic2, PlaySquare } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { LyricsView } from "./LyricsView";

export function NowPlayingStage() {
  const {
    currentTrack,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    stageMode,
    setStageMode,
    toggleVideoMode,
    toggleLyricsMode,
    toggleSplitMode,
    toggleLike,
    ytHostRef,
  } = usePlayer();

  const showVideo = isNowPlayingOpen && (stageMode === "video" || stageMode === "split");

  return (
    <>
      {/* Persistent YouTube Player Wrapper: stays mounted inside viewport so Chrome never throttles audio */}
      <div
        className={
          showVideo
            ? stageMode === "split"
              ? "fixed z-40 left-4 md:left-[264px] right-4 lg:right-[42%] top-[76px] bottom-[104px] flex items-center justify-center pointer-events-auto transition-all duration-300"
              : "fixed z-40 left-4 md:left-[264px] right-4 xl:right-[336px] top-[76px] bottom-[104px] flex items-center justify-center pointer-events-auto transition-all duration-300"
            : "fixed bottom-4 right-4 w-[220px] h-[124px] opacity-[0.002] pointer-events-none z-0 overflow-hidden"
        }
      >
        <div
          className={`w-full max-w-4xl aspect-video rounded-2xl overflow-hidden bg-black shadow-2xl border border-white/10 transition-transform duration-300 ${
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
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 24 }}
            transition={{ duration: 0.28, ease: "easeOut" }}
            className="absolute inset-0 z-30 flex flex-col overflow-hidden rounded-xl"
            style={{
              background:
                stageMode === "lyrics"
                  ? "linear-gradient(160deg, #5c1111 0%, #24090b 55%, #0E1116 100%)"
                  : "radial-gradient(circle at 30% 20%, rgba(255,77,77,0.22) 0%, #16181f 48%, #0E1116 100%)",
            }}
          >
            {/* Top Toolbar inside Canvas (mirrors Spotify's top-right icon strip) */}
            <div className="flex items-center justify-between px-6 py-4 shrink-0 z-10">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  onClick={() => setIsNowPlayingOpen(false)}
                  title="Minimizar palco"
                  className="p-2 rounded-full bg-black/35 hover:bg-white/15 text-white/80 hover:text-white transition-colors"
                >
                  <ChevronDown className="w-5 h-5" />
                </button>
                <div className="min-w-0">
                  <p className="text-xs uppercase tracking-wider text-white/55 font-semibold">
                    {currentTrack.album || currentTrack.genre}
                  </p>
                  <h2 className="text-sm font-bold text-white truncate">
                    {currentTrack.title}
                  </h2>
                </div>
              </div>

              {/* Mode Switcher Bar (Capa | Videoclipe [red highlight] | Clipe+Letra | Letra) */}
              <div className="flex items-center gap-1.5 bg-black/40 backdrop-blur-md p-1.5 rounded-full border border-white/10">
                <button
                  onClick={() => setStageMode("cover")}
                  title="Capa da música"
                  className={`p-2 rounded-full transition-all ${
                    stageMode === "cover"
                      ? "bg-white/20 text-white"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Disc3 className="w-4 h-4" />
                </button>

                {/* Highlighted Videoclipe button (red rectangle feature from user's screenshot) */}
                <button
                  onClick={toggleVideoMode}
                  title="Videoclipe completo (Tecla V)"
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    stageMode === "video"
                      ? "bg-[#FF4D4D] text-white shadow-lg shadow-[#FF4D4D]/30"
                      : "text-white/80 hover:text-white hover:bg-white/10 border border-[#FF4D4D]/50"
                  }`}
                >
                  <PlaySquare className="w-4 h-4" />
                  <span className="hidden sm:inline">Videoclipe</span>
                </button>

                <button
                  onClick={toggleSplitMode}
                  title="Videoclipe + Letra lado a lado (Tecla S)"
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-full text-xs font-semibold transition-all ${
                    stageMode === "split"
                      ? "bg-[#FF4D4D] text-white shadow-lg shadow-[#FF4D4D]/30"
                      : "text-white/65 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Columns2 className="w-4 h-4" />
                  <span className="hidden md:inline">Clipe + Letra</span>
                </button>

                <button
                  onClick={toggleLyricsMode}
                  title="Ver Letra (Tecla L)"
                  className={`p-2 rounded-full transition-all ${
                    stageMode === "lyrics"
                      ? "bg-[#FF4D4D] text-white shadow-lg shadow-[#FF4D4D]/30"
                      : "text-white/60 hover:text-white hover:bg-white/10"
                  }`}
                >
                  <Mic2 className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Main Stage Area */}
            <div className="flex-1 min-h-0 px-6 pb-6 flex items-center justify-center relative">
              <AnimatePresence mode="wait">
                {stageMode === "cover" && (
                  <motion.div
                    key="mode-cover"
                    initial={{ opacity: 0, scale: 0.94 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.94 }}
                    transition={{ duration: 0.25 }}
                    className="flex flex-col items-center text-center max-w-md w-full"
                  >
                    <div className="relative w-64 h-64 sm:w-80 sm:h-80 rounded-2xl overflow-hidden shadow-2xl border border-white/10 group">
                      <img
                        src={currentTrack.coverUrl}
                        alt={currentTrack.title}
                        className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-105"
                      />
                      <button
                        onClick={toggleVideoMode}
                        className="absolute bottom-3 right-3 px-3 py-1.5 rounded-full bg-black/75 backdrop-blur-md text-xs font-semibold text-white border border-white/15 hover:bg-[#FF4D4D] hover:border-[#FF4D4D] transition-colors inline-flex items-center gap-1.5"
                      >
                        <PlaySquare className="w-3.5 h-3.5" />
                        Ver Videoclipe
                      </button>
                    </div>
                    <div className="mt-6 flex items-center gap-3">
                      <div>
                        <h1 className="text-2xl font-bold text-white leading-tight">
                          {currentTrack.title}
                        </h1>
                        <p className="text-base text-white/65 mt-1">{currentTrack.artist}</p>
                      </div>
                      <button
                        onClick={() => toggleLike(currentTrack.id)}
                        className="p-2 rounded-full hover:bg-white/10 transition-colors"
                      >
                        <Heart
                          className={`w-5 h-5 ${
                            currentTrack.isLiked
                              ? "fill-[#FF4D4D] text-[#FF4D4D]"
                              : "text-white/60"
                          }`}
                        />
                      </button>
                    </div>
                  </motion.div>
                )}

                {stageMode === "lyrics" && (
                  <motion.div
                    key="mode-lyrics"
                    initial={{ opacity: 0, y: 16 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -16 }}
                    transition={{ duration: 0.25 }}
                    className="w-full max-w-3xl h-full"
                  >
                    <LyricsView />
                  </motion.div>
                )}

                {stageMode === "split" && (
                  <motion.div
                    key="mode-split"
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    exit={{ opacity: 0, x: 20 }}
                    transition={{ duration: 0.25 }}
                    className="w-full h-full flex justify-end"
                  >
                    {/* Right 40% reserved for readable lyrics while video plays on the left 60% */}
                    <div className="w-full lg:w-[40%] h-full bg-[#0E1116]/75 backdrop-blur-xl rounded-2xl border border-white/10 p-5 shadow-2xl">
                      <LyricsView compact />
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
