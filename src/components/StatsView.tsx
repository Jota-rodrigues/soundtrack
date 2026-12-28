"use client";

import React, { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Clock, Disc3, Flame, Headphones, Play, PlaySquare } from "lucide-react";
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
  { id: "all", label: "Tudo" },
];

export function StatsView() {
  const { playTrack } = usePlayer();
  const [range, setRange] = useState("all");
  const [data, setData] = useState<StatsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let active = true;
    const load = (showSkeleton: boolean) => {
      if (showSkeleton) setLoading(true);
      fetch(`/api/stats?range=${range}&t=${Date.now()}`)
        .then((r) => r.json())
        .then((d) => {
          if (active) setData(d);
        })
        .finally(() => {
          if (active) setLoading(false);
        });
    };
    load(true);

    const onStatsUpdated = () => load(false);
    window.addEventListener("st-stats-updated", onStatsUpdated);
    return () => {
      active = false;
      window.removeEventListener("st-stats-updated", onStatsUpdated);
    };
  }, [range]);

  const totalModeSec = data
    ? data.modeBreakdown.audio + data.modeBreakdown.video + data.modeBreakdown.split
    : 0;

  return (
    <div className="space-y-8 pb-8">
      {/* Header + Period Filters */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
            Insights Pessoais
          </p>
          <h1 className="text-2xl md:text-3xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-0.5">
            Estatísticas Musicais
          </h1>
        </div>

        <div className="flex flex-wrap gap-1 bg-white/[0.04] p-1 rounded-full ring-1 ring-white/[0.08]">
          {RANGES.map((r) => (
            <button
              key={r.id}
              onClick={() => setRange(r.id)}
              className={`px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                range === r.id
                  ? "bg-[#E11D48] text-white shadow-sm"
                  : "text-[#8A8A93] hover:text-[#F5F5F7]"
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
            <div key={n} className="h-28 rounded-[20px] bg-white/[0.04] animate-pulse" />
          ))}
        </div>
      ) : (
        <>
          {/* KPIs */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
            <div className="p-5 rounded-[20px] bg-[#1A1A20]/60 ring-1 ring-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#8A8A93]">
                <Clock className="w-4 h-4 text-[#E11D48]" /> Tempo Escutado
              </div>
              <p className="text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7] mt-2 tabular-nums">
                {formatHours(data.summary.totalSeconds)}
              </p>
            </div>
            <div className="p-5 rounded-[20px] bg-[#1A1A20]/60 ring-1 ring-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#8A8A93]">
                <Headphones className="w-4 h-4 text-[#E11D48]" /> Reproduções
              </div>
              <p className="text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7] mt-2 tabular-nums">
                {data.summary.totalPlays}
              </p>
            </div>
            <div className="p-5 rounded-[20px] bg-[#1A1A20]/60 ring-1 ring-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#8A8A93]">
                <Disc3 className="w-4 h-4 text-[#E11D48]" /> Faixas Únicas
              </div>
              <p className="text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7] mt-2 tabular-nums">
                {data.summary.uniqueTracks}
              </p>
            </div>
            <div className="p-5 rounded-[20px] bg-[#1A1A20]/60 ring-1 ring-white/[0.08]">
              <div className="flex items-center gap-2 text-xs font-medium text-[#8A8A93]">
                <Flame className="w-4 h-4 text-[#E11D48]" /> Dias Ativos
              </div>
              <p className="text-2xl font-bold tracking-[-0.02em] text-[#F5F5F7] mt-2 tabular-nums">
                {data.summary.activeDays}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Top Tracks */}
            <div className="p-6 rounded-[22px] bg-[#1A1A20]/55 ring-1 ring-white/[0.08]">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7] mb-4">
                Músicas com mais plays
              </h2>
              {data.topTracks.length === 0 ? (
                <p className="text-sm text-[#8A8A93]">
                  Ouça suas faixas favoritas para construir seu ranking.
                </p>
              ) : (
                <div className="space-y-1.5">
                  {data.topTracks.map((item, idx) => (
                    <button
                      key={item.track.id}
                      onClick={() => playTrack(item.track)}
                      className="w-full flex items-center gap-3.5 p-2 rounded-[14px] hover:bg-white/[0.05] transition-colors text-left group cursor-pointer"
                    >
                      <span className="w-5 text-xs font-bold text-[#E11D48] tabular-nums">
                        {idx + 1}
                      </span>
                      <img
                        src={item.track.coverUrl}
                        alt={item.track.title}
                        className="w-11 h-11 rounded-[10px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.08]"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-semibold text-[#F5F5F7] truncate">
                          {item.track.title}
                        </p>
                        <p className="text-xs text-[#8A8A93] truncate">{item.track.artist}</p>
                      </div>
                      <div className="text-right shrink-0 tabular-nums">
                        <p className="text-xs font-semibold text-[#F5F5F7]">{item.plays} plays</p>
                        <p className="text-[11px] text-[#8A8A93]">{formatHours(item.seconds)}</p>
                      </div>
                      <Play className="w-3.5 h-3.5 text-[#8A8A93] opacity-0 group-hover:opacity-100" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Top Genres + Mode Breakdown */}
            <div className="space-y-6">
              <div className="p-6 rounded-[22px] bg-[#1A1A20]/55 ring-1 ring-white/[0.08]">
                <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7] mb-4">
                  Gêneros mais ouvidos
                </h2>
                {data.topGenres.length === 0 ? (
                  <p className="text-sm text-[#8A8A93]">Sem dados de gênero ainda.</p>
                ) : (
                  <div className="space-y-3.5">
                    {data.topGenres.map((g) => (
                      <div key={g.genre} className="space-y-1.5">
                        <div className="flex justify-between text-xs font-semibold tabular-nums">
                          <span className="text-[#F5F5F7]">{g.genre}</span>
                          <span className="text-[#8A8A93]">
                            {g.percentage}% • {formatHours(g.seconds)}
                          </span>
                        </div>
                        <div className="h-1.5 rounded-full bg-white/[0.08] overflow-hidden">
                          <motion.div
                            initial={{ width: 0 }}
                            animate={{ width: `${Math.max(4, g.percentage)}%` }}
                            transition={{ duration: 0.6 }}
                            className="h-full rounded-full bg-gradient-to-r from-[#E11D48] to-[#FB7185]"
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="p-6 rounded-[22px] bg-[#1A1A20]/55 ring-1 ring-white/[0.08]">
                <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7] mb-3.5 flex items-center gap-2">
                  <PlaySquare className="w-4 h-4 text-[#E11D48]" /> Experiência no Palco
                </h2>
                <div className="grid grid-cols-3 gap-3 text-center tabular-nums">
                  <div className="p-3.5 rounded-[14px] bg-white/[0.04] ring-1 ring-white/[0.06]">
                    <p className="text-[11px] text-[#8A8A93]">Áudio / Capa</p>
                    <p className="text-base font-bold text-[#F5F5F7] mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.audio / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-[14px] bg-white/[0.04] ring-1 ring-white/[0.06]">
                    <p className="text-[11px] text-[#8A8A93]">Videoclipe</p>
                    <p className="text-base font-bold text-[#E11D48] mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.video / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                  <div className="p-3.5 rounded-[14px] bg-white/[0.04] ring-1 ring-white/[0.06]">
                    <p className="text-[11px] text-[#8A8A93]">Clipe + Letra</p>
                    <p className="text-base font-bold text-[#FB7185] mt-1">
                      {totalModeSec > 0
                        ? `${Math.round((data.modeBreakdown.split / totalModeSec) * 100)}%`
                        : "0%"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {data.topArtists.length > 0 && (
            <div className="p-6 rounded-[22px] bg-[#1A1A20]/55 ring-1 ring-white/[0.08]">
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7] mb-4">
                Artistas mais ouvidos
              </h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
                {data.topArtists.map((a) => (
                  <div
                    key={a.artist}
                    className="p-4 rounded-[18px] bg-white/[0.03] ring-1 ring-white/[0.06] flex flex-col items-center text-center"
                  >
                    <img
                      src={a.coverUrl}
                      alt={a.artist}
                      className="w-20 h-20 rounded-full object-cover aspect-square ring-1 ring-white/15 shadow-md"
                    />
                    <p className="text-sm font-bold text-[#F5F5F7] mt-3 truncate w-full">
                      {a.artist}
                    </p>
                    <p className="text-xs text-[#8A8A93] tabular-nums mt-0.5">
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
