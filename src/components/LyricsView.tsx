"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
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

/**
 * Splits plain lyrics (e.g. from letras.mus.br) into natural spoken phrases / couplets ("falas")
 * so every speech block gets generous Spotify-like breathing room instead of dense walls of text.
 */
function splitPlainIntoFalas(plain: string): string[] {
  const rawStanzas = plain
    .replace(/\r\n/g, "\n")
    .split(/\n{2,}/)
    .map((s) =>
      s
        .split("\n")
        .map((l) => l.trim())
        .filter(Boolean)
    )
    .filter((s) => s.length > 0);

  const falas: string[] = [];
  for (const stanza of rawStanzas) {
    if (stanza.length <= 2) {
      falas.push(stanza.join("\n"));
    } else {
      for (let i = 0; i < stanza.length; i += 2) {
        const pair = stanza.slice(i, i + 2);
        falas.push(pair.join("\n"));
      }
    }
  }
  return falas;
}

export function LyricsView({
  compact = false,
  showEditor = false,
  onCloseEditor,
}: {
  compact?: boolean;
  showEditor?: boolean;
  onCloseEditor?: () => void;
}) {
  const {
    currentTrack,
    lyrics,
    lyricsLoading,
    currentTime,
    duration,
    seekTo,
    refreshLyrics,
  } = usePlayer();

  const [localEditorOpen, setLocalEditorOpen] = useState(false);
  const editorOpen = showEditor || localEditorOpen;
  const closeEditor = () => {
    setLocalEditorOpen(false);
    onCloseEditor?.();
  };

  const [customUrl, setCustomUrl] = useState("");
  const [manualText, setManualText] = useState("");
  const [saving, setSaving] = useState(false);
  const [selectedPlainIdx, setSelectedPlainIdx] = useState<number | null>(null);
  const activeLineRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    setSelectedPlainIdx(null);
  }, [currentTrack?.id]);

  const syncedLines = useMemo(() => {
    if (!lyrics?.syncedLrc) return [];
    return parseLrc(lyrics.syncedLrc);
  }, [lyrics?.syncedLrc]);

  const plainFalas = useMemo(() => {
    if (!lyrics?.plainLyrics) return [];
    return splitPlainIntoFalas(lyrics.plainLyrics);
  }, [lyrics?.plainLyrics]);

  const activeSyncedIndex = useMemo(() => {
    if (syncedLines.length === 0) return -1;
    let idx = -1;
    for (let i = 0; i < syncedLines.length; i++) {
      if (currentTime + 0.18 >= syncedLines[i].time) idx = i;
      else break;
    }
    return idx;
  }, [syncedLines, currentTime]);

  // Progressive highlight fallback for plain lyrics when user hasn't manually clicked a fala
  const activePlainIndex = useMemo(() => {
    if (plainFalas.length === 0) return -1;
    if (selectedPlainIdx !== null) return selectedPlainIdx;
    if (duration <= 0 || currentTime <= 1) return 0;
    const ratio = Math.min(0.999, Math.max(0, currentTime / (duration * 0.94)));
    return Math.min(plainFalas.length - 1, Math.floor(ratio * plainFalas.length));
  }, [plainFalas.length, selectedPlainIdx, currentTime, duration]);

  useEffect(() => {
    if (activeLineRef.current) {
      activeLineRef.current.scrollIntoView({ behavior: "smooth", block: "center" });
    }
  }, [activeSyncedIndex, activePlainIndex]);

  const handleSaveFix = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    await refreshLyrics(customUrl.trim() || undefined, manualText.trim() || undefined);
    setSaving(false);
    closeEditor();
    setCustomUrl("");
    setManualText("");
  };

  if (!currentTrack) return null;

  return (
    <div className="flex flex-col h-full relative">
      {/* Optional floating editor drawer when user clicks "..." / Vincular letra */}
      <AnimatePresence>
        {editorOpen && (
          <motion.form
            initial={{ opacity: 0, y: -10, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: -10, scale: 0.98 }}
            transition={{ duration: 0.2 }}
            onSubmit={handleSaveFix}
            className="mb-4 p-4 rounded-[20px] bg-[#0A0A0C]/85 backdrop-blur-2xl border border-white/12 space-y-3 shrink-0 shadow-2xl z-20"
          >
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-medium text-[#F5F5F7]/80">
                Fonte atual:{" "}
                <strong className="text-white">
                  {lyrics?.source === "letras.mus.br"
                    ? "letras.mus.br"
                    : lyrics?.source === "lrclib"
                    ? "LRCLIB (Sincronizada)"
                    : lyrics?.source === "manual"
                    ? "Manual"
                    : "Automática"}
                </strong>
                {lyrics?.sourceUrl && (
                  <a
                    href={lyrics.sourceUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="ml-2 inline-flex items-center gap-1 text-[#FB7185] hover:underline"
                  >
                    Abrir original <ExternalLink className="w-3 h-3" />
                  </a>
                )}
              </p>
              <button
                type="button"
                onClick={() => refreshLyrics()}
                title="Rebuscar automaticamente"
                className="inline-flex items-center gap-1 text-xs text-white/65 hover:text-white"
              >
                <RefreshCw className={`w-3.5 h-3.5 ${lyricsLoading ? "animate-spin" : ""}`} />
                Rebuscar
              </button>
            </div>

            <input
              type="url"
              value={customUrl}
              onChange={(e) => setCustomUrl(e.target.value)}
              placeholder="Cole a URL do letras.mus.br (ex: https://www.letras.mus.br/7-minutoz/...)"
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E11D48]"
            />
            <textarea
              rows={3}
              value={manualText}
              onChange={(e) => setManualText(e.target.value)}
              placeholder="Ou cole a letra completa manualmente (separe falas com linha em branco)..."
              className="w-full px-3.5 py-2 rounded-xl bg-white/[0.06] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#E11D48]"
            />
            <div className="flex justify-end gap-2">
              <button
                type="button"
                onClick={closeEditor}
                className="px-3.5 py-1.5 text-xs font-medium rounded-full bg-white/10 hover:bg-white/15 text-white"
              >
                Fechar
              </button>
              <button
                type="submit"
                disabled={saving || (!customUrl.trim() && !manualText.trim())}
                className="px-4 py-1.5 text-xs font-semibold rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-white disabled:opacity-45"
              >
                {saving ? "Salvando..." : "Salvar letra"}
              </button>
            </div>
          </motion.form>
        )}
      </AnimatePresence>

      {/* Main Spotify-inspired bold kinetic lyrics canvas */}
      <div
        className={`flex-1 overflow-y-auto scroll-smooth ${
          compact ? "px-2 sm:px-4 py-8" : "px-4 sm:px-10 lg:px-16 py-12"
        }`}
        style={{
          maskImage:
            "linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)",
          WebkitMaskImage:
            "linear-gradient(to bottom, transparent 0%, black 8%, black 88%, transparent 100%)",
        }}
      >
        {lyricsLoading ? (
          <div className="flex flex-col items-start justify-center h-60 gap-3 text-white/70">
            <Loader2 className="w-7 h-7 animate-spin text-white" />
            <span className="text-lg font-bold tracking-tight">Carregando letra...</span>
          </div>
        ) : syncedLines.length > 0 ? (
          <div className={compact ? "space-y-6 max-w-xl" : "space-y-9 max-w-4xl"}>
            {syncedLines.map((line, i) => {
              const isActive = i === activeSyncedIndex;
              const isPast = i < activeSyncedIndex;
              return (
                <motion.button
                  key={`${i}-${line.time}`}
                  ref={isActive ? activeLineRef : null}
                  onClick={() => seekTo(line.time)}
                  animate={{
                    y: isActive ? 0 : 0,
                    scale: isActive ? 1.015 : 1,
                    opacity: isActive ? 1 : isPast ? 0.38 : 0.56,
                  }}
                  transition={{ type: "spring", stiffness: 320, damping: 30 }}
                  className={`block w-full text-left font-extrabold tracking-[-0.025em] leading-[1.18] origin-left transition-colors cursor-pointer focus:outline-none ${
                    compact
                      ? "text-[22px] sm:text-[26px] lg:text-[28px]"
                      : "text-[28px] sm:text-[38px] lg:text-[44px]"
                  } ${
                    isActive
                      ? "text-white underline decoration-white decoration-[3px] underline-offset-[7px]"
                      : "text-white/85 hover:text-white hover:!opacity-95"
                  }`}
                >
                  {line.text}
                </motion.button>
              );
            })}
            <div className="h-24" />
          </div>
        ) : plainFalas.length > 0 ? (
          <div className={compact ? "space-y-6 max-w-xl" : "space-y-9 max-w-4xl"}>
            {plainFalas.map((fala, i) => {
              const isActive = i === activePlainIndex;
              const isPast = i < activePlainIndex;
              return (
                <motion.button
                  key={`fala-${i}`}
                  ref={isActive ? activeLineRef : null}
                  onClick={() => {
                    setSelectedPlainIdx(i);
                    if (duration > 0) {
                      seekTo((i / plainFalas.length) * duration * 0.94);
                    }
                  }}
                  animate={{
                    scale: isActive ? 1.012 : 1,
                    opacity: isActive ? 1 : isPast ? 0.42 : 0.58,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 28 }}
                  className={`block w-full text-left whitespace-pre-line font-extrabold tracking-[-0.025em] leading-[1.2] origin-left transition-colors cursor-pointer focus:outline-none ${
                    compact
                      ? "text-[21px] sm:text-[25px] lg:text-[27px]"
                      : "text-[26px] sm:text-[36px] lg:text-[43px]"
                  } ${
                    isActive
                      ? "text-white underline decoration-white decoration-[3px] underline-offset-[7px]"
                      : "text-white/85 hover:text-white hover:!opacity-95"
                  }`}
                >
                  {fala}
                </motion.button>
              );
            })}

            {/* Subtle footer credit + link editor trigger */}
            <div className="pt-8 pb-20 flex items-center gap-4 text-xs font-medium text-white/45">
              <span>
                Letra fornecida por{" "}
                {lyrics?.source === "letras.mus.br" ? "letras.mus.br" : lyrics?.source}
              </span>
              <button
                type="button"
                onClick={() => setLocalEditorOpen(true)}
                className="inline-flex items-center gap-1 text-white/65 hover:text-white underline underline-offset-4"
              >
                <Link2 className="w-3 h-3" /> Corrigir letra
              </button>
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-start justify-center h-64 gap-4 max-w-md">
            <p className="text-2xl sm:text-3xl font-extrabold tracking-tight text-white/85 leading-tight">
              Ainda não encontramos a letra automática desta faixa.
            </p>
            <button
              onClick={() => setLocalEditorOpen(true)}
              className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white text-[#0A0A0C] hover:bg-white/90 text-sm font-bold transition-transform active:scale-95"
            >
              <Link2 className="w-4 h-4" />
              Vincular link do letras.mus.br
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
