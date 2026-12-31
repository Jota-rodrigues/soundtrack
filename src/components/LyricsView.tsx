"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ExternalLink, Link2, Loader2, Minus, Plus, RefreshCw, RotateCcw } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

interface SyncedLine {
  time: number;
  text: string;
}

function parseLrc(lrc: string): SyncedLine[] {
  const lines: SyncedLine[] = [];
  const tagRegex = /\[(\d{1,2}):(\d{2})(?:[.:](\d{1,3}))?\]/g;

  for (const raw of lrc.split("\n")) {
    const matches = Array.from(raw.matchAll(tagRegex));
    if (matches.length === 0) continue;
    const text = raw.replace(tagRegex, "").trim();
    if (!text) continue;

    for (const m of matches) {
      const min = Number(m[1]);
      const sec = Number(m[2]);
      const ms = m[3] ? Number(m[3].padEnd(3, "0")) / 1000 : 0;
      lines.push({ time: min * 60 + sec + ms, text });
    }
  }

  return lines.sort((a, b) => a.time - b.time);
}

/**
 * Splits plain lyrics (e.g. from letras.mus.br) into natural spoken couplets ("falas")
 * and computes character-weighted progress ranges so rap verses pace more naturally.
 */
function splitPlainIntoFalas(plain: string): Array<{ text: string; startRatio: number; endRatio: number }> {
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

  const rawFalas: string[] = [];
  for (const stanza of rawStanzas) {
    if (stanza.length <= 2) {
      rawFalas.push(stanza.join("\n"));
    } else {
      for (let i = 0; i < stanza.length; i += 2) {
        rawFalas.push(stanza.slice(i, i + 2).join("\n"));
      }
    }
  }

  const weights = rawFalas.map((f) => Math.max(12, f.replace(/\s+/g, "").length));
  const totalWeight = weights.reduce((a, b) => a + b, 0) || 1;

  let acc = 0;
  return rawFalas.map((text, idx) => {
    const startRatio = acc / totalWeight;
    acc += weights[idx];
    const endRatio = acc / totalWeight;
    return { text, startRatio, endRatio };
  });
}

const SYNC_OFFSET_STORAGE_KEY = "st_lyrics_sync_offset_v1";

function loadSavedSyncOffset(trackId: string): number {
  try {
    const raw = localStorage.getItem(SYNC_OFFSET_STORAGE_KEY);
    if (!raw) return 0;
    const map = JSON.parse(raw) as Record<string, number>;
    const val = map[trackId];
    return typeof val === "number" && Number.isFinite(val) ? val : 0;
  } catch {
    return 0;
  }
}

function saveSyncOffset(trackId: string, offset: number) {
  try {
    const raw = localStorage.getItem(SYNC_OFFSET_STORAGE_KEY);
    const map = raw ? (JSON.parse(raw) as Record<string, number>) : {};
    if (offset === 0) {
      delete map[trackId];
    } else {
      map[trackId] = offset;
    }
    localStorage.setItem(SYNC_OFFSET_STORAGE_KEY, JSON.stringify(map));
  } catch {
    // ignore storage errors
  }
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
  const [syncOffset, setSyncOffset] = useState(0);
  const [userScrolling, setUserScrolling] = useState(false);

  const scrollContainerRef = useRef<HTMLDivElement | null>(null);
  const scrollTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const rafScrollRef = useRef<number | null>(null);

  useEffect(() => {
    setSyncOffset(currentTrack?.id ? loadSavedSyncOffset(currentTrack.id) : 0);
    setUserScrolling(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [currentTrack?.id]);

  useEffect(() => {
    setUserScrolling(false);
    if (scrollContainerRef.current) {
      scrollContainerRef.current.scrollTo({ top: 0, behavior: "auto" });
    }
  }, [lyrics?.trackId, lyrics?.source]);

  const updateSyncOffset = (nextOffset: number) => {
    const rounded = Number(nextOffset.toFixed(1));
    setSyncOffset(rounded);
    if (currentTrack?.id) {
      saveSyncOffset(currentTrack.id, rounded);
    }
  };

  useEffect(() => {
    return () => {
      if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
      if (rafScrollRef.current !== null) cancelAnimationFrame(rafScrollRef.current);
    };
  }, []);

  const adjustedTime = Math.max(0, currentTime + syncOffset);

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
      if (adjustedTime + 0.12 >= syncedLines[i].time) idx = i;
      else break;
    }
    return idx;
  }, [syncedLines, adjustedTime]);

  // Character-weighted fallback with 5% intro / 6% outro margin for plain lyrics
  const activePlainIndex = useMemo(() => {
    if (plainFalas.length === 0) return -1;
    if (duration <= 0) return 0;

    const introSec = Math.min(10, duration * 0.05);
    const outroSec = Math.min(14, duration * 0.06);
    const vocalSpan = Math.max(1, duration - introSec - outroSec);
    const progress = Math.min(0.999, Math.max(0, (adjustedTime - introSec) / vocalSpan));

    const found = plainFalas.findIndex(
      (f) => progress >= f.startRatio && progress < f.endRatio
    );
    return found >= 0 ? found : plainFalas.length - 1;
  }, [plainFalas, adjustedTime, duration]);

  useEffect(() => {
    if (userScrolling || lyricsLoading) return;
    const container = scrollContainerRef.current;
    if (!container) return;

    const scrollToActive = (behavior: ScrollBehavior = "smooth") => {
      const activeEl = container.querySelector<HTMLElement>('[data-lyric-active="true"]');
      if (!activeEl || container.clientHeight <= 0) return;

      // Compute layout offset relative to scroll container (immune to CSS scale/transform animations)
      let offsetInsideContainer = 0;
      let node: HTMLElement | null = activeEl;
      while (node && node !== container) {
        offsetInsideContainer += node.offsetTop;
        node = node.offsetParent as HTMLElement | null;
      }
      if (node !== container) {
        const containerRect = container.getBoundingClientRect();
        const activeRect = activeEl.getBoundingClientRect();
        offsetInsideContainer = activeRect.top - containerRect.top + container.scrollTop;
      }

      const targetTop = Math.max(
        0,
        offsetInsideContainer - container.clientHeight * 0.42 + activeEl.offsetHeight / 2
      );

      container.scrollTo({
        top: targetTop,
        behavior,
      });
    };

    if (rafScrollRef.current !== null) {
      cancelAnimationFrame(rafScrollRef.current);
    }
    rafScrollRef.current = requestAnimationFrame(() => {
      scrollToActive("smooth");
    });

    const resizeObserver = new ResizeObserver(() => {
      scrollToActive("auto");
    });
    resizeObserver.observe(container);

    return () => {
      if (rafScrollRef.current !== null) {
        cancelAnimationFrame(rafScrollRef.current);
        rafScrollRef.current = null;
      }
      resizeObserver.disconnect();
    };
  }, [
    activeSyncedIndex,
    activePlainIndex,
    userScrolling,
    lyricsLoading,
    syncedLines.length,
    plainFalas.length,
    compact,
  ]);

  const handleManualScroll = () => {
    setUserScrolling(true);
    if (scrollTimerRef.current) clearTimeout(scrollTimerRef.current);
    scrollTimerRef.current = setTimeout(() => {
      setUserScrolling(false);
    }, 5000);
  };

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
    <div className="flex flex-col h-full min-h-0 relative">
      {/* Subtle floating sync offset pill (fixes MV intro/outro drift in 1 click) */}
      {(syncedLines.length > 0 || plainFalas.length > 0) && !lyricsLoading && (
        <div className="absolute top-1 right-2 z-20 flex items-center gap-1 px-2.5 py-1 rounded-full bg-black/35 backdrop-blur-xl ring-1 ring-white/[0.1] text-[11px] text-white/75">
          <span className="text-white/50 mr-0.5">Sync</span>
          <button
            type="button"
            onClick={() => updateSyncOffset(syncOffset - 0.5)}
            title="Atrasar letra (-0.5s)"
            className="p-1 rounded-full hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <Minus className="w-3 h-3" />
          </button>
          <span className="tabular-nums font-semibold min-w-[38px] text-center">
            {syncOffset > 0 ? `+${syncOffset.toFixed(1)}s` : `${syncOffset.toFixed(1)}s`}
          </span>
          <button
            type="button"
            onClick={() => updateSyncOffset(syncOffset + 0.5)}
            title="Adiantar letra (+0.5s)"
            className="p-1 rounded-full hover:bg-white/15 hover:text-white cursor-pointer"
          >
            <Plus className="w-3 h-3" />
          </button>
          {syncOffset !== 0 && (
            <button
              type="button"
              onClick={() => updateSyncOffset(0)}
              title="Resetar sync"
              className="p-1 rounded-full hover:bg-white/15 hover:text-white cursor-pointer"
            >
              <RotateCcw className="w-3 h-3" />
            </button>
          )}
        </div>
      )}

      {/* Optional floating editor drawer */}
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
                  {lyrics?.source === "youtube-cc"
                    ? "YouTube (Legenda Oficial)"
                    : lyrics?.source === "youtube-cc-aligned"
                    ? "YouTube + Letra Alinhada"
                    : lyrics?.source === "letras.mus.br"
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
        ref={scrollContainerRef}
        onWheel={handleManualScroll}
        onTouchStart={handleManualScroll}
        className={`flex-1 min-h-0 overflow-y-auto ${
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
                  data-lyric-active={isActive ? "true" : undefined}
                  onClick={() => {
                    setUserScrolling(false);
                    seekTo(Math.max(0, line.time - syncOffset));
                  }}
                  animate={{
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
                  data-lyric-active={isActive ? "true" : undefined}
                  onClick={() => {
                    setUserScrolling(false);
                    if (duration > 0) {
                      const introSec = Math.min(10, duration * 0.05);
                      const outroSec = Math.min(14, duration * 0.06);
                      const vocalSpan = Math.max(1, duration - introSec - outroSec);
                      seekTo(Math.max(0, introSec + fala.startRatio * vocalSpan - syncOffset));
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
                  {fala.text}
                </motion.button>
              );
            })}

            <div className="pt-8 pb-20 flex items-center gap-4 text-xs font-medium text-white/45">
              <span>
                Letra fornecida por{" "}
                {lyrics?.source === "youtube-cc"
                  ? "YouTube (Legenda Oficial)"
                  : lyrics?.source === "youtube-cc-aligned"
                  ? "YouTube + Letra Alinhada"
                  : lyrics?.source === "letras.mus.br"
                  ? "letras.mus.br"
                  : lyrics?.source}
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
