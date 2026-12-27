"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Disc3, Flame, Headphones, Play, PlaySquare, Sparkles } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { TrackItem } from "@/lib/types";

interface StatsResponse {
  summary: {
    totalSeconds: number;
    totalPlays: number;
    uniqueTracks: number;
    uniqueArtists: number;
    activeDays: number;
  };
  topTracks: Array<{ track: TrackItem; plays: number; seconds: number }>;
  topArtists: Array<{ artist: string; plays: number; seconds: number; coverUrl: string }>;
  topGenres: Array<{ genre: string; plays: number; seconds: number; percentage: number }>;
  modeBreakdown: { audio: number; video: number; split: number };
}

function formatHours(sec: number): string {
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  if (h > 0) return `${h}h ${m}m`;
  return `${m}m ${sec % 60}s`;
}

const RANGES = [
  { id: "today", label: "Hoje" },
  { id: "7d", label: "7 dias" },
  { id: "30d", label: "30 dias" },
  { id: "6m", label: "6 meses" },
  { id: "all", label: "Todo o período" },
];

export function StatsView() {
  const { playTrack } = usePlayer();
  const [range, setRange] = useState("all");
  const [data, setData] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    setLoading(true);
    fetch(`/api/stats?range=${range}`)
      .then((r) => r.json())
      .then((d) => setData(d))
      .finally(() => setLoading(false));
  }, [range]);

  const totalModeSec = data
    ? data.modeBreakdown.audio + data.modeBreakdown.video + data.modeBreakdown.split
    : 0;

  return (
    <div className="space-y-6 pb-8">
      {/* Header + Period Filters */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl md:text-3xl font-bold text-white flex items-center gap-2.5">
            <Sparkles className="w-6 h-6 text-[#FF4D4D]" />
            Estatísticas Musicais
          </h1>
          <p className="text-sm text-[#6B7280] mt-1">
            Seu histórico real de plays, tempo escutado, gêneros e videoclipes no SoundTrack.
          </p>
        </div>

        <div className="flex flex-wrap gap-1.5 bg-[#0E1116] p-1 rounded-full border border-white/10">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-colors ${
                range === r.id
                  ? "bg-[#FF4D4D] text-white"
                  : "text-white/60 hover:text-white"
              }`}
            >
              {r.label}
            </button>
          ))}
        </div>
      </div>

      {loading || !data ? (
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[1, 2, 3, 4].map((n) => (
            <div key={n} className="h-28 rounded-xl bg-white/5 animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-4 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <Clock className="w-4 h-4 text-[#FF4D4D]" /> Tempo Escutado
              </div>
              <p className="text-2xl font-bold text-white mt-2">
                {formatHours(data.summary.totalSeconds)}
              </p>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <Headphones className="w-4 h-4 text-[#FF4D4D]" /> Total de Plays
              </div>
              <p className="text-2xl font-bold text-white mt-2">{data.summary.totalPlays}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <Disc3 className="w-4 h-4 text-[#FF4D4D]" /> Músicas Únicas
              </div>
              <p className="text-2xl font-bold text-white mt-2">{data.summary.uniqueTracks}</p>
            </div>
            <div className="p-4 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <div className="flex items-center gap-2 text-xs text-white/60">
                <Flame className="w-4 h-4 text-[#FF4D4D]" /> Dias Ativos
              </div>
              <p className="text-2xl font-bold text-white mt-2">{data.summary.activeDays}</p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Tracks */}
            <div className="p-5 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <h2 className="text-lg font-bold text-white mb-4">Músicas com mais plays</h2>
              {data.topTracks.length === 0 ? (
                <p className="text-sm text-white/50">
                  Toque algumas músicas para ver seu ranking aqui!
                </p>
              ) : (
                <div className="space-y-2.5">
                  {data.topTracks.map((item, idx) => (
                    <button
                      key={item.track.id}
                      onClick={() => playTrack(item.track)}
                      className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-white/5 transition-colors text-left group"
                    >
                      <span className="w-5 text-sm font-bold text-[#FF4D4D]">{idx + 1}</span>
                      <img
                        src={item.track.coverUrl}
                        alt={item.track.title}
                        className="w-11 h-11 rounded object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-white truncate group-hover:text-[#FF8A8A]">
                          {item.track.title}
                        </p>
                        <p className="text-xs text-white/50 truncate">{item.track.artist}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <p className="text-xs font-bold text-white">{item.plays} plays</p>
                        <p className="text-[11px] text-white/45">{formatHours(item.seconds)}</p>
                      </div>
                      <Play className="w-4 h-4 text-white/40 group-hover:text-[#FF4D4D]" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Top Genres + Mode Breakdown */}
            <div className="space-y-6">
              <div className="p-5 rounded-xl bg-[#0E1116]/80 border border-white/10">
                <h2 className="text-lg font-bold text-white mb-4">Gêneros mais ouvidos</h2>
                {data.topGenres.length === 0 ? (
                  <p className="text-sm text-white/50">Sem dados de gênero ainda.</p>
                ) : (
                  <div className="space-y-3">
                    {data.topGenres.map((g) => (
                      <div key={g.genre} className="space-y-1">
                        <div className="flex justify-between text-xs font-semibold">
                          <span className="text-white">{g.genre}</span>
                          <span className="text-white/60">
                            {g.percentage}% • {formatHours(g.seconds)}
                          </span>
                        </div>
                        <div className="h-2 rounded-full bg-white/10 overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, g.percentage)}%` }}
                            transition={{ duration: 0.6 }}
                            className="h-full rounded-full bg-gradient-to-r from-[#FF4D4D] to-[#D62828]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-5 rounded-xl bg-[#0E1116]/80 border border-white/10">
                <h2 className="text-lg font-bold text-white mb-3 flex items-center gap-2">
                  <PlaySquare className="w-5 h-5 text-[#FF4D4D]" /> Áudio vs Videoclipe
                </h2>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <div className="p-3 rounded-lg bg-white/5">
                    <p className="text-xs text-white/60">Capa / Áudio</p>
                    <p className="text-base font-bold text-white mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.audio / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5">
                    <p className="text-xs text-white/60">Videoclipe</p>
                    <p className="text-base font-bold text-[#FF4D4D] mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.video / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                  <div className="p-3 rounded-lg bg-white/5">
                    <p className="text-xs text-white/60">Clipe + Letra</p>
                    <p className="text-base font-bold text-[#FF8A8A] mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.split / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Top Artists */}
          {data.topArtists.length > 0 && (
            <div className="p-5 rounded-xl bg-[#0E1116]/80 border border-white/10">
              <h2 className="text-lg font-bold text-white mb-4">Artistas mais ouvidos</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {data.topArtists.map((a) => (
                  <div
                    key={a.artist}
                    className="p-3 rounded-xl bg-white/5 flex flex-col items-center text-center"
                  >
                    <img
                      src={a.coverUrl}
                      alt={a.artist}
                      className="w-20 h-20 rounded-full object-cover border-2 border-[#FF4D4D]/50"
                    />
                    <p className="text-sm font-bold text-white mt-2 truncate w-full">{a.artist}</p>
                    <p className="text-xs text-white/50">
                      {a.plays} plays • {formatHours(a.seconds)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}
