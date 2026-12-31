"use client";

import React, { useEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  Globe,
  Monitor,
  MonitorSpeaker,
  Radio,
  Smartphone,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { ConnectDeviceInfo } from "@/lib/types";

function DeviceIcon({
  platform,
  className = "w-4 h-4",
}: {
  platform: ConnectDeviceInfo["platform"];
  className?: string;
}) {
  if (platform === "mobile") return <Smartphone className={className} />;
  if (platform === "desktop") return <Monitor className={className} />;
  return <Globe className={className} />;
}

function EqualizerBars({ playing }: { playing: boolean }) {
  return (
    <span className="inline-flex items-end gap-[2px] h-3 w-3 shrink-0" aria-hidden>
      <span
        className={`w-[2.5px] rounded-full bg-emerald-400 transition-all ${
          playing ? "animate-[pulse_0.75s_ease-in-out_infinite] h-3" : "h-1.5 opacity-60"
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full bg-emerald-400 transition-all ${
          playing
            ? "animate-[pulse_0.55s_ease-in-out_0.15s_infinite] h-2"
            : "h-1 opacity-60"
        }`}
      />
      <span
        className={`w-[2.5px] rounded-full bg-emerald-400 transition-all ${
          playing
            ? "animate-[pulse_0.85s_ease-in-out_0.3s_infinite] h-2.5"
            : "h-1.5 opacity-60"
        }`}
      />
    </span>
  );
}

interface DeviceConnectMenuProps {
  open: boolean;
  onClose: () => void;
  variant?: "popover" | "sheet";
}

export function DeviceConnectMenu({
  open,
  onClose,
  variant = "popover",
}: DeviceConnectMenuProps) {
  const {
    availableDevices,
    connectedPeers,
    liveStatus,
    isPlaying,
    isRemoteControlling,
    audioOutputDeviceName,
    localDeviceName,
    volume,
    isMuted,
    setVolumeLevel,
    toggleMute,
    transferPlaybackToDevice,
  } = usePlayer();

  const panelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    const onPointerDown = (e: MouseEvent) => {
      if (
        variant === "popover" &&
        panelRef.current &&
        !panelRef.current.contains(e.target as Node)
      ) {
        onClose();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    window.addEventListener("mousedown", onPointerDown);
    return () => {
      window.removeEventListener("keydown", onKeyDown);
      window.removeEventListener("mousedown", onPointerDown);
    };
  }, [open, onClose, variant]);

  const activeDevice =
    availableDevices.find((d) => d.isActiveAudio) ?? availableDevices[0];
  const otherDevices = availableDevices.filter(
    (d) => d.deviceId !== activeDevice?.deviceId
  );

  const statusMeta =
    liveStatus === "connected"
      ? { label: "Conectado", dot: "bg-emerald-400" }
      : liveStatus === "connecting"
      ? { label: "Conectando...", dot: "bg-amber-400 animate-pulse" }
      : { label: "Offline", dot: "bg-zinc-500" };

  const content = (
    <div className="space-y-4">
      {/* Header */}
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2 min-w-0">
          <div className="w-8 h-8 rounded-xl bg-emerald-500/14 ring-1 ring-emerald-400/30 flex items-center justify-center text-emerald-400 shrink-0">
            <MonitorSpeaker className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-bold tracking-[-0.02em] text-[#F5F5F7] truncate">
              Soundtrack Connect
            </h3>
            <p className="text-[11px] text-[#8A8A93] flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${statusMeta.dot}`} />
              {statusMeta.label} · {availableDevices.length}{" "}
              {availableDevices.length === 1 ? "dispositivo" : "dispositivos"}
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onClose}
          aria-label="Fechar menu de dispositivos"
          className="p-1.5 rounded-full text-[#8A8A93] hover:text-white hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Active Audio Output Card */}
      {activeDevice && (
        <div className="p-3.5 rounded-[16px] bg-emerald-500/10 ring-1 ring-emerald-400/30 space-y-2.5">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-emerald-500/20 text-emerald-300 flex items-center justify-center shrink-0">
              <DeviceIcon platform={activeDevice.platform} className="w-5 h-5" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex items-center gap-1.5">
                <EqualizerBars playing={isPlaying} />
                <span className="text-[11px] font-semibold uppercase tracking-[0.08em] text-emerald-300">
                  Saída de áudio atual
                </span>
              </div>
              <p className="text-sm font-bold text-[#F5F5F7] truncate mt-0.5">
                {activeDevice.deviceName}
              </p>
              <p className="text-[11px] text-emerald-200/75 truncate">
                {activeDevice.isSelf
                  ? "Este dispositivo está tocando o áudio"
                  : `Controlando remotamente a partir de ${localDeviceName}`}
              </p>
            </div>
            <Check className="w-4 h-4 text-emerald-400 shrink-0" />
          </div>

          {/* Remote Volume Slider when controlling another device */}
          {isRemoteControlling && (
            <div className="pt-2 border-t border-emerald-400/15 flex items-center gap-2.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? "Ativar som" : "Silenciar"}
                className="p-1 text-emerald-300 hover:text-white transition-colors cursor-pointer"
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
                className="flex-1 h-1.5 accent-emerald-400 cursor-pointer"
              />
              <span className="text-[11px] font-semibold tabular-nums text-emerald-200/80 w-8 text-right">
                {isMuted ? 0 : volume}%
              </span>
            </div>
          )}
        </div>
      )}

      {/* Selectable Other Devices */}
      <div className="space-y-1.5">
        <p className="text-[11px] font-semibold uppercase tracking-[0.09em] text-[#8A8A93] px-1">
          {otherDevices.length > 0 ? "Trocar saída de áudio para" : "Outros dispositivos"}
        </p>

        {otherDevices.length > 0 ? (
          <div className="space-y-1">
            {otherDevices.map((device) => (
              <button
                key={device.deviceId}
                type="button"
                onClick={(e) => {
                  e.stopPropagation();
                  transferPlaybackToDevice(device.deviceId);
                  onClose();
                }}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-[14px] bg-white/[0.04] hover:bg-white/[0.09] active:bg-white/[0.14] ring-1 ring-white/[0.07] hover:ring-emerald-400/35 text-left transition-all cursor-pointer touch-manipulation group"
              >
                <div className="w-9 h-9 rounded-xl bg-white/[0.06] group-hover:bg-emerald-500/15 text-[#F5F5F7]/85 group-hover:text-emerald-300 flex items-center justify-center shrink-0 transition-colors">
                  <DeviceIcon platform={device.platform} className="w-4 h-4" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold text-[#F5F5F7] truncate">
                    {device.deviceName}
                    {device.isSelf && (
                      <span className="ml-1.5 text-[10px] font-medium text-[#8A8A93]">
                        (este aparelho)
                      </span>
                    )}
                  </p>
                  <p className="text-[11px] text-[#8A8A93] truncate">
                    {device.isSelf
                      ? "Trazer o áudio de volta para cá"
                      : `Transferir áudio e usar ${localDeviceName} como controle`}
                  </p>
                </div>
                <Radio className="w-3.5 h-3.5 text-[#8A8A93] group-hover:text-emerald-400 shrink-0 transition-colors" />
              </button>
            ))}
          </div>
        ) : (
          <div className="p-3.5 rounded-[14px] bg-white/[0.03] ring-1 ring-white/[0.06] text-xs text-[#8A8A93] leading-relaxed">
            Nenhum outro aparelho aberto no momento. Abra o Soundtrack no seu PC ou celular para
            trocar a saída de áudio instantaneamente sem eco.
          </div>
        )}
      </div>

      {connectedPeers.length > 0 && !isRemoteControlling && audioOutputDeviceName && (
        <p className="text-[10.5px] text-[#8A8A93] px-1">
          Os demais dispositivos conectados funcionam automaticamente como controle remoto sem
          duplicar o som.
        </p>
      )}
    </div>
  );

  if (variant === "sheet") {
    return (
      <AnimatePresence>
        {open && (
          <motion.div
            key="connect-sheet-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={onClose}
            className="fixed inset-0 z-[90] bg-black/65 backdrop-blur-sm flex items-end justify-center p-2.5"
          >
            <motion.div
              ref={panelRef}
              initial={{ y: 40, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 40, opacity: 0 }}
              transition={{ type: "spring", stiffness: 340, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md rounded-[24px] bg-[#16161C]/96 backdrop-blur-2xl ring-1 ring-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-5 pb-[max(1.25rem,env(safe-area-inset-bottom,0px))]"
            >
              {content}
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    );
  }

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          ref={panelRef}
          key="connect-popover"
          initial={{ opacity: 0, y: 12, scale: 0.96 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 10, scale: 0.96 }}
          transition={{ type: "spring", stiffness: 360, damping: 28 }}
          className="absolute right-0 bottom-[calc(100%+14px)] z-[85] w-[330px] rounded-[22px] bg-[#16161C]/96 backdrop-blur-2xl ring-1 ring-white/[0.12] shadow-[0_24px_70px_rgba(0,0,0,0.85)] p-4"
        >
          {content}
        </motion.div>
      )}
    </AnimatePresence>
  );
}
