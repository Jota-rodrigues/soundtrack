"use client";

import React, { useRef, useState } from "react";
import { motion, useMotionValue, useSpring } from "framer-motion";
import {
  Columns2,
  Heart,
  ListMusic,
  Loader2,
  Maximize2,
  Mic2,
  Monitor,
  MonitorSpeaker,
  Pause,
  Play,
  PlaySquare,
  Repeat,
  Repeat1,
  Shuffle,
  SkipBack,
  SkipForward,
  Smartphone,
  Volume2,
  VolumeX,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { DeviceConnectMenu } from "./DeviceConnectMenu";

function formatTime(sec: number): string {
  if (!sec || Number.isNaN(sec)) return "0:00";
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

function MagneticPlayButton({
  isPlaying,
  isBuffering,
  onClick,
}: {
  isPlaying: boolean;
  isBuffering: boolean;
  onClick: () => void;
}) {
  const ref = useRef<HTMLButtonElement | null>(null);
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, { stiffness: 360, damping: 22 });
  const sy = useSpring(y, { stiffness: 360, damping: 22 });

  const onMove = (e: React.PointerEvent<HTMLButtonElement>) => {
    const el = ref.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const dx = e.clientX - (rect.left + rect.width / 2);
    const dy = e.clientY - (rect.top + rect.height / 2);
    x.set(dx * 0.24);
    y.set(dy * 0.24);
  };

  const onLeave = () => {
    x.set(0);
    y.set(0);
  };

  return (
    <motion.button
      ref={ref}
      onClick={onClick}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      whileTap={{ scale: 0.92 }}
      style={{ x: sx, y: sy }}
      title={isPlaying ? "Pausar (Espaço)" : "Tocar (Espaço)"}
      className="w-10 h-10 rounded-full bg-[#F5F5F7] hover:bg-white text-[#0A0A0C] flex items-center justify-center shadow-[0_6px_22px_rgba(255,255,255,0.18)] transition-colors cursor-pointer"
    >
      {isBuffering ? (
        <Loader2 className="w-[18px] h-[18px] animate-spin text-[#E11D48]" />
      ) : isPlaying ? (
        <Pause className="w-[18px] h-[18px] fill-current" />
      ) : (
        <Play className="w-[18px] h-[18px] fill-current ml-0.5" />
      )}
    </motion.button>
  );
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
    liveStatus,
    connectedPeers,
    audioOutputDeviceName,
    audioOutputPlatform,
    isRemoteControlling,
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
    openTrackContextMenu,
  } = usePlayer();

  const [connectOpen, setConnectOpen] = useState(false);
  const progress = duration > 0 ? Math.min(100, (currentTime / duration) * 100) : 0;
  const primaryPeer = connectedPeers[0] ?? null;
  const activeOutputLabel = audioOutputDeviceName || primaryPeer?.deviceName || null;

  return (
    <>
      {/* MOBILE FLOATING MINI-PLAYER DOCK (< md) */}
      {currentTrack && !isNowPlayingOpen && (
        <div className="md:hidden px-2 pb-1.5 shrink-0 z-40">
          <div className="relative rounded-[18px] bg-[#17171D]/95 backdrop-blur-2xl ring-1 ring-white/[0.11] shadow-[0_14px_34px_rgba(0,0,0,0.75)] px-3 py-2 flex items-center gap-2.5 overflow-hidden">
            <button
              type="button"
              onClick={() => setIsNowPlayingOpen(true)}
              className="flex items-center gap-2.5 min-w-0 flex-1 text-left cursor-pointer"
            >
              <img
                src={currentTrack.coverUrl}
                alt={currentTrack.title}
                className="w-11 h-11 rounded-[11px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.12]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[13px] font-bold tracking-[-0.015em] text-[#F5F5F7] truncate">
                  {currentTrack.title}
                </p>
                <div className="flex items-center gap-1.5 min-w-0 mt-0.5">
                  {isRemoteControlling && activeOutputLabel ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      Tocando em {activeOutputLabel} ·
                    </span>
                  ) : primaryPeer ? (
                    <span className="inline-flex items-center gap-1 text-[10px] font-semibold text-emerald-400 shrink-0">
                      <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                      {primaryPeer.deviceName} ·
                    </span>
                  ) : null}
                  <p className="text-[11.5px] text-[#8A8A93] truncate">
                    {currentTrack.artist}
                  </p>
                </div>
              </div>
            </button>

            <div className="flex items-center gap-0.5 shrink-0">
              <button
                type="button"
                onClick={() => setConnectOpen(true)}
                aria-label="Trocar dispositivo (Soundtrack Connect)"
                className={`w-9 h-9 rounded-full flex items-center justify-center active:scale-105 transition-all ${
                  isRemoteControlling || connectedPeers.length > 0
                    ? "text-emerald-400"
                    : "text-[#8A8A93]"
                }`}
              >
                <MonitorSpeaker className="w-[17px] h-[17px]" />
              </button>

              <button
                type="button"
                onClick={() => toggleLike(currentTrack.id)}
                aria-label="Curtir faixa"
                className="w-9 h-9 rounded-full flex items-center justify-center active:scale-110 transition-transform"
              >
                <Heart
                  className={`w-[18px] h-[18px] ${
                    currentTrack.isLiked
                      ? "fill-[#E11D48] text-[#E11D48]"
                      : "text-[#8A8A93]"
                  }`}
                />
              </button>

              <button
                type="button"
                onClick={togglePlay}
                aria-label={isPlaying ? "Pausar" : "Reproduzir"}
                className="w-10 h-10 rounded-full bg-[#F5F5F7] text-[#0A0A0C] flex items-center justify-center shadow-md active:scale-95 transition-transform"
              >
                {isBuffering ? (
                  <Loader2 className="w-[18px] h-[18px] animate-spin text-[#E11D48]" />
                ) : isPlaying ? (
                  <Pause className="w-[18px] h-[18px] fill-current" />
                ) : (
                  <Play className="w-[18px] h-[18px] fill-current ml-0.5" />
                )}
              </button>

              <button
                type="button"
                onClick={nextTrack}
                aria-label="Próxima faixa"
                className="w-9 h-9 rounded-full flex items-center justify-center text-[#F5F5F7]/85 active:scale-95 transition-transform"
              >
                <SkipForward className="w-[18px] h-[18px] fill-current" />
              </button>
            </div>

            {/* Thin Crimson Progress Line */}
            <div className="absolute left-3 right-3 bottom-0 h-[2.5px] bg-white/[0.08] rounded-full overflow-hidden pointer-events-none">
              <div
                className="h-full bg-gradient-to-r from-[#E11D48] to-[#FB7185] transition-[width] duration-150"
                style={{ width: `${progress}%` }}
              />
            </div>
          </div>
        </div>
      )}

      {/* MOBILE CONNECT SHEET */}
      <div className="md:hidden">
        <DeviceConnectMenu
          open={connectOpen}
          onClose={() => setConnectOpen(false)}
          variant="sheet"
        />
      </div>

      {/* DESKTOP FULL 3-COLUMN PLAYER BAR (md+) */}
      <footer className="hidden md:block px-2.5 pb-2.5 pt-1 shrink-0 z-50">
        {isRemoteControlling && activeOutputLabel && (
          <div className="mb-1.5 px-3.5 py-1 rounded-[12px] bg-emerald-500/14 ring-1 ring-emerald-400/30 flex items-center justify-between text-[11px] font-semibold text-emerald-300">
            <span className="flex items-center gap-2 truncate">
              {audioOutputPlatform === "mobile" ? (
                <Smartphone className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              ) : (
                <Monitor className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
              )}
              <span className="truncate">
                Tocando agora em <strong className="text-white">{activeOutputLabel}</strong> ·
                Controle remoto ativo
              </span>
            </span>
            <button
              type="button"
              onClick={() => setConnectOpen(true)}
              className="text-[11px] underline underline-offset-2 text-emerald-200 hover:text-white shrink-0 ml-3 cursor-pointer"
            >
              Trocar dispositivo
            </button>
          </div>
        )}
        <div className="h-[80px] rounded-[22px] bg-[#141418]/82 backdrop-blur-2xl ring-1 ring-white/[0.09] shadow-[0_20px_50px_rgba(0,0,0,0.72),inset_0_1px_0_0_rgba(255,255,255,0.07)] px-4 sm:px-6 flex items-center justify-between gap-4">
          {/* Left: Track info & 1:1 Album Art */}
          <div
            onContextMenu={(e) => {
              if (currentTrack) openTrackContextMenu(e, currentTrack);
            }}
            className="flex items-center gap-3.5 w-[30%] min-w-[170px]"
          >
            {currentTrack ? (
              <>
                <button
                  onClick={() => setIsNowPlayingOpen(!isNowPlayingOpen)}
                  title="Abrir / Minimizar Palco"
                  className="relative w-[52px] h-[52px] rounded-[12px] overflow-hidden shrink-0 group ring-1 ring-white/[0.12] shadow-md cursor-pointer"
                >
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="w-full h-full object-cover aspect-square group-hover:scale-105 transition-transform duration-300"
                  />
                </button>
                <div className="min-w-0">
                  <button
                    onClick={() => setIsNowPlayingOpen(true)}
                    className="text-[14px] font-semibold tracking-[-0.015em] text-[#F5F5F7] hover:text-white hover:underline truncate block text-left max-w-full cursor-pointer"
                  >
                    {currentTrack.title}
                  </button>
                  <p className="text-[12px] text-[#8A8A93] truncate mt-0.5">
                    {currentTrack.artist}
                  </p>
                </div>
                <button
                  onClick={() => toggleLike(currentTrack.id)}
                  title="Curtir"
                  className="p-1.5 rounded-full hover:bg-white/[0.08] transition-transform active:scale-125 shrink-0 cursor-pointer"
                >
                  <Heart
                    className={`w-4 h-4 transition-colors ${
                      currentTrack.isLiked
                        ? "fill-[#E11D48] text-[#E11D48]"
                        : "text-[#8A8A93] hover:text-[#F5F5F7]"
                    }`}
                  />
                </button>
              </>
            ) : (
              <div className="text-xs text-[#8A8A93]">Selecione uma faixa</div>
            )}
          </div>

          {/* Center: Controls & Thin Crimson Scrubber */}
          <div className="flex flex-col items-center gap-1.5 w-[40%] max-w-xl">
            <div className="flex items-center gap-5">
              <button
                onClick={toggleShuffle}
                title="Aleatório"
                className={`relative p-1.5 rounded-full transition-colors cursor-pointer ${
                  shuffle ? "text-[#E11D48]" : "text-[#8A8A93] hover:text-[#F5F5F7]"
                }`}
              >
                <Shuffle className="w-[15px] h-[15px]" />
              </button>

              <button
                onClick={prevTrack}
                title="Anterior"
                className="p-1.5 text-[#F5F5F7]/80 hover:text-white transition-colors cursor-pointer"
              >
                <SkipBack className="w-[18px] h-[18px] fill-current" />
              </button>

              <MagneticPlayButton
                isPlaying={isPlaying}
                isBuffering={isBuffering}
                onClick={togglePlay}
              />

              <button
                onClick={nextTrack}
                title="Próxima"
                className="p-1.5 text-[#F5F5F7]/80 hover:text-white transition-colors cursor-pointer"
              >
                <SkipForward className="w-[18px] h-[18px] fill-current" />
              </button>

              <button
                onClick={cycleRepeat}
                title="Repetir"
                className={`relative p-1.5 rounded-full transition-colors cursor-pointer ${
                  repeat !== "off" ? "text-[#E11D48]" : "text-[#8A8A93] hover:text-[#F5F5F7]"
                }`}
              >
                {repeat === "one" ? (
                  <Repeat1 className="w-[15px] h-[15px]" />
                ) : (
                  <Repeat className="w-[15px] h-[15px]" />
                )}
              </button>
            </div>

            <div className="w-full flex items-center gap-3">
              <span className="text-[11px] font-medium text-[#8A8A93] w-9 text-right tabular-nums">
                {formatTime(currentTime)}
              </span>
              <div className="relative flex-1 h-[4px] hover:h-[6px] bg-white/[0.12] rounded-full group transition-all cursor-pointer">
                <div
                  className="h-full bg-gradient-to-r from-[#E11D48] to-[#FB7185] rounded-full relative transition-[width] duration-150"
                  style={{ width: `${progress}%` }}
                >
                  <span className="absolute right-0 top-1/2 -translate-y-1/2 w-2.5 h-2.5 rounded-full bg-white shadow-[0_0_8px_rgba(225,29,72,0.8)] opacity-0 group-hover:opacity-100 transition-opacity" />
                </div>
                <input
                  type="range"
                  min={0}
                  max={duration || 100}
                  step={0.5}
                  value={currentTime}
                  onChange={(e) => seekTo(Number(e.target.value))}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
              <span className="text-[11px] font-medium text-[#8A8A93] w-9 tabular-nums">
                {formatTime(duration)}
              </span>
            </div>
          </div>

          {/* Right: Soundtrack Connect, Stage Mode Toggles & Volume */}
          <div className="flex items-center justify-end gap-1.5 w-[30%]">
            <div className="relative">
              <button
                type="button"
                onClick={() => setConnectOpen((v) => !v)}
                title={
                  isRemoteControlling && activeOutputLabel
                    ? `Tocando em ${activeOutputLabel} · Clique para trocar dispositivo`
                    : primaryPeer
                    ? `Conectado com ${primaryPeer.deviceName} · Clique para trocar saída de áudio`
                    : "Soundtrack Connect — Trocar dispositivo"
                }
                className={`relative inline-flex items-center gap-1.5 rounded-xl transition-all cursor-pointer ${
                  isRemoteControlling || primaryPeer
                    ? "px-2.5 py-1.5 rounded-full bg-emerald-500/14 ring-1 ring-emerald-400/35 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 max-w-[165px]"
                    : connectOpen
                    ? "p-2 text-[#E11D48] bg-[#E11D48]/14"
                    : "p-2 text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06]"
                }`}
              >
                {isRemoteControlling ? (
                  audioOutputPlatform === "mobile" ? (
                    <Smartphone className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  )
                ) : primaryPeer ? (
                  primaryPeer.platform === "mobile" ? (
                    <Smartphone className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  ) : (
                    <Monitor className="w-3.5 h-3.5 shrink-0 text-emerald-400" />
                  )
                ) : (
                  <MonitorSpeaker className="w-[17px] h-[17px]" />
                )}
                {(isRemoteControlling || primaryPeer) && (
                  <span className="hidden lg:inline truncate">
                    {isRemoteControlling
                      ? activeOutputLabel
                      : primaryPeer?.deviceName}
                  </span>
                )}
                {!primaryPeer && !isRemoteControlling && liveStatus === "connected" && (
                  <span className="absolute top-1.5 right-1.5 w-1.5 h-1.5 rounded-full bg-emerald-400/80" />
                )}
              </button>

              <DeviceConnectMenu
                open={connectOpen}
                onClose={() => setConnectOpen(false)}
                variant="popover"
              />
            </div>

            <button
              onClick={toggleLyricsMode}
              title="Letra (L)"
              className={`p-2 rounded-xl transition-all cursor-pointer ${
                isNowPlayingOpen && (stageMode === "lyrics" || stageMode === "split")
                  ? "text-[#E11D48] bg-[#E11D48]/14"
                  : "text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06]"
              }`}
            >
              <Mic2 className="w-[17px] h-[17px]" />
            </button>

            <button
              onClick={toggleVideoMode}
              title="Videoclipe (V)"
              className={`p-2 rounded-xl transition-all cursor-pointer ${
                isNowPlayingOpen && (stageMode === "video" || stageMode === "split")
                  ? "text-[#E11D48] bg-[#E11D48]/14"
                  : "text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06]"
              }`}
            >
              <PlaySquare className="w-[17px] h-[17px]" />
            </button>

            <button
              onClick={toggleSplitMode}
              title="Palco dividido: Clipe + Letra (S)"
              className={`inline-flex p-2 rounded-xl transition-all cursor-pointer ${
                isNowPlayingOpen && stageMode === "split"
                  ? "text-[#E11D48] bg-[#E11D48]/14"
                  : "text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06]"
              }`}
            >
              <Columns2 className="w-[17px] h-[17px]" />
            </button>

            <button
              onClick={() => setIsQueueOpen(!isQueueOpen)}
              title="Fila de reprodução (Q)"
              className={`relative inline-flex p-2 rounded-xl transition-all cursor-pointer ${
                isQueueOpen
                  ? "text-[#E11D48] bg-[#E11D48]/14"
                  : "text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06]"
              }`}
            >
              <ListMusic className="w-[17px] h-[17px]" />
              {isQueueOpen && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 w-1 h-1 rounded-full bg-[#E11D48]" />
              )}
            </button>

            <div className="hidden lg:flex items-center gap-2 ml-1">
              <button
                onClick={toggleMute}
                className="p-1.5 text-[#8A8A93] hover:text-[#F5F5F7] transition-colors cursor-pointer"
              >
                {isMuted || volume === 0 ? (
                  <VolumeX className="w-[17px] h-[17px]" />
                ) : (
                  <Volume2 className="w-[17px] h-[17px]" />
                )}
              </button>
              <input
                type="range"
                min={0}
                max={100}
                value={isMuted ? 0 : volume}
                onChange={(e) => setVolumeLevel(Number(e.target.value))}
                className="w-20 h-1 accent-[#E11D48] cursor-pointer"
              />
            </div>

            <button
              onClick={() => setIsNowPlayingOpen(!isNowPlayingOpen)}
              title="Expandir palco"
              className="p-2 rounded-xl text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.06] transition-colors cursor-pointer"
            >
              <Maximize2 className="w-[16px] h-[16px]" />
            </button>
          </div>
        </div>
      </footer>
    </>
  );
}
