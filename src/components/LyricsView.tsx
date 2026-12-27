"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ExternalLink, Link2, Loader2, RefreshCw } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

interface SyncedLine {
  time: number;
  text: string;
}

function parseLrc(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  for (const raw of lrc.split("\n")) {
    const match = raw.match(/\[(\d{2}):(\d{2})(?:\.(\d{2,3}))?\](.*)/);
    if (!match) continue;
    const min = Number(match[1]);
    const sec = Number(match[2]);
    const ms = match[3] ? Number(match[3].padEnd(3, "0")) / 1000 : 0;
    const text = match[4].trim();
    if (text) {
      lines.push({ time: min * 60 + sec + ms, text });
    }
  }
  return lines;
}

export function LyricsView({ compact = false }: { compact?: boolean }) {
  const { currentTrack, lyrics, lyricsLoading, currentTime, seekTo, refreshLyrics } = usePlayer();
  const [showFixModal, setShowFixModal] = useState(false);
  const [customUrl, setCustomUrl] = useState("");
  const [manualText, setManualText] = useState("");
  const [saving, setSaving] = useState(false);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  const syncedLines = useMemo(() => {
    if (!lyrics?.syncedLrc) return [];
    return parseLrc(lyrics.syncedLrc);
  }, [lyrics?.syncedLrc]);

  const activeIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime >= syncedLines[i].time) idx = i;
      else break;
    }
    return idx;
  }, [syncedLines, currentTime]);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeIndex]);

  const handleSaveFix = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await refreshLyrics(customUrl.trim() || undefined, manualText.trim() || undefined);
    setSaving(false);
    setShowFixModal(false);
    setCustomUrl("");
    setManualText("");
  };

  if (!currentTrack) return null;

  return (
    <div className="flex flex-col h-full">
      {/* Header bar for lyrics source & fix */}
      <div className="flex items-center justify-between gap-2 pb-3 border-b border-white/10 shrink-0">
        <div className="flex items-center gap-2 text-xs text-white/60">
          <span className="px-2 py-0.5 rounded-full bg-white/10 text-white/80 font-medium">
            {lyrics?.source === "letras.mus.br"
              ? "letras.mus.br"
              : lyrics?.source === "lrclib"
              ? syncedLines.length > 0
                ? "Sincronizada • LRCLIB"
                : "LRCLIB"
              : lyrics?.source === "manual"
              ? "Personalizada"
              : "Sem fonte"}
          </span>
          {lyrics?.sourceUrl && (
            <a
              href={lyrics.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 hover:text-[#FF4D4D] transition-colors"
            >
              Ver original <ExternalLink className="w-3 h-3" />
            </a>
          )}
        </div>
        <div className="flex items-center gap-1.5">
          <button
            onClick={() => refreshLyrics()}
            title="Buscar letra novamente"
            className="p-1.5 rounded-lg text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${lyricsLoading ? "animate-spin" : ""}`} />
          </button>
          <button
            onClick={() => setShowFixModal((v) => !v)}
            className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium bg-white/10 hover:bg-[#FF4D4D] text-white transition-colors"
          >
            <Link2 className="w-3.5 h-3.5" />
            {showFixModal ? "Fechar" : "Vincular letra"}
          </button>
        </div>
      </div>

      {/* Manual link / edit drawer */}
      {showFixModal && (
        <form
          onSubmit={handleSaveFix}
          className="mt-3 p-3 rounded-xl bg-[#0E1116]/90 border border-white/10 space-y-2.5 shrink-0"
        >
          <p className="text-xs text-white/70">
            Cole o link do <strong>letras.mus.br</strong> ou escreva a letra manualmente:
          </p>
          <input
            type="url"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            placeholder="https://www.letras.mus.br/7-minutoz/..."
            className="w-full px-3 py-2 rounded-lg bg-[#1F1F24] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF4D4D]"
          />
          <textarea
            rows={3}
            value={manualText}
            onChange={(e) => setManualText(e.target.value)}
            placeholder="Ou cole a letra completa aqui..."
            className="w-full px-3 py-2 rounded-lg bg-[#1F1F24] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF4D4D]"
          />
          <div className="flex justify-end gap-2">
            <button
              type="button"
              onClick={() => setShowFixModal(false)}
              className="px-3 py-1.5 text-xs rounded-lg bg-white/10 hover:bg-white/20"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving || (!customUrl.trim() && !manualText.trim())}
              className="px-3 py-1.5 text-xs font-semibold rounded-lg bg-[#FF4D4D] hover:bg-[#D62828] disabled:opacity-50"
            >
              {saving ? "Salvando..." : "Salvar letra"}
            </button>
          </div>
        </form>
      )}

      {/* Lyrics body */}
      <div className="flex-1 overflow-y-auto pr-2 py-5 space-y-2">
        {lyricsLoading ? (
          <div className="flex flex-col items-center justify-center h-48 gap-3 text-white/60">
            <Loader2 className="w-6 h-6 animate-spin text-[#FF4D4D]" />
            <span className="text-sm">Buscando letra no letras.mus.br e LRCLIB...</span>
          </div>
        ) : syncedLines.length > 0 ? (
          <div className="space-y-3">
            {syncedLines.map((line, i) => {
              const isActive = i === activeIndex;
              const isPast = i < activeIndex;
              return (
                <motion.button
                  key={`${i}-${line.time}`}
                  ref={isActive ? activeLineRef : null}
                  onClick={() => seekTo(line.time)}
                  animate={{
                    scale: isActive ? 1.02 : 1,
                    opacity: isActive ? 1 : isPast ? 0.45 : 0.65,
                  }}
                  transition={{ duration: 0.2 }}
                  className={`block w-full text-left font-bold leading-snug transition-colors origin-left ${
                    compact ? "text-lg md:text-xl" : "text-2xl md:text-3xl"
                  } ${
                    isActive
                      ? "text-white underline decoration-[#FF4D4D] decoration-4 underline-offset-8"
                      : "text-white/75 hover:text-white"
                  }`}
                >
                  {line.text}
                </motion.button>
              );
            })}
          </div>
        ) : lyrics?.plainLyrics ? (
          <div
            className={`whitespace-pre-line font-semibold leading-relaxed text-white/90 ${
              compact ? "text-base md:text-lg" : "text-xl md:text-2xl"
            }`}
          >
            {lyrics.plainLyrics}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-48 text-center gap-3">
            <p className="text-white/60 text-sm max-w-sm">
              Não encontramos a letra automaticamente para <strong>{currentTrack.title}</strong>.
            </p>
            <button
              onClick={() => setShowFixModal(true)}
              className="px-4 py-2 rounded-full bg-[#FF4D4D] hover:bg-[#D62828] text-sm font-semibold transition-colors"
            >
              Colar link do letras.mus.br
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
