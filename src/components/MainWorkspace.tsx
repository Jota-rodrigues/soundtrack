"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import {
  Heart,
  ListPlus,
  Loader2,
  Mic2,
  Pause,
  Play,
  PlaySquare,
  Plus,
  Search,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { TrackItem } from "@/lib/types";
import { InteractiveWaveCanvas } from "./InteractiveWaveCanvas";
import { MentalSpaceView } from "./MentalSpaceView";
import type { AppView } from "./Sidebar";
import { StatsView } from "./StatsView";
import { TiltCover } from "./TiltCover";

const QUICK_GENRES = [
  {
    label: "Rap de Anime",
    subtitle: "7 Minutoz, M4rkim, Anirap",
    query: "rap de anime 7 minutoz m4rkim anirap",
    gradient: "from-[#E11D48]/35 via-[#7F1D1D]/25 to-[#141418]",
  },
  {
    label: "Clássicos Geek",
    subtitle: "Tauz, VMZ, Enygma",
    query: "player tauz vmz enygma rap",
    gradient: "from-[#9F1239]/35 via-[#450A0A]/30 to-[#141418]",
  },
  {
    label: "J-Pop & Openings",
    subtitle: "ALI, Kenshi Yonezu, YOASOBI",
    query: "kenshi yonezu yoasobi ali lost in paradise",
    gradient: "from-rose-500/25 via-zinc-900/60 to-[#141418]",
  },
  {
    label: "Trap & Beats",
    subtitle: "Matuê, Teto, WIU",
    query: "matue teto wiu trap",
    gradient: "from-neutral-700/35 via-neutral-900/60 to-[#141418]",
  },
];

function formatDuration(sec: number): string {
  if (!sec) return "--:--";
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function MainWorkspace({
  activeView,
  onNavigate,
}: {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
}) {
  const {
    tracks,
    playlists,
    setPlaylists,
    currentTrack,
    isPlaying,
    lyrics,
    playTrack,
    togglePlay,
    addToQueue,
    toggleLike,
    setStageMode,
    setIsNowPlayingOpen,
  } = usePlayer();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingTrackId, setAddingTrackId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Bem-vindo");

  useEffect(() => {
    const h = new Date().getHours();
    if (h < 12) setGreeting("Bom dia");
    else if (h < 18) setGreeting("Boa tarde");
    else setGreeting("Boa noite");
  }, []);

  const spotlightTrack = currentTrack ?? tracks[0] ?? null;

  const lyricsSnippet = useMemo(() => {
    if (!lyrics?.plainLyrics) return null;
    const lines = lyrics.plainLyrics
      .split("\n")
      .map((l) => l.trim())
      .filter(Boolean);
    return lines.slice(0, 2).join(" • ");
  }, [lyrics?.plainLyrics]);

  const runSearch = async (q: string) => {
    if (!q.trim()) return;
    setSearching(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(q.trim())}`);
      const data = await res.json();
      setSearchResults(Array.isArray(data.results) ? data.results : []);
    } finally {
      setSearching(false);
    }
  };

  const handleSearchSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onNavigate({ type: "search" });
    runSearch(query);
  };

  const handleAddToPlaylist = async (playlistId: string, track: TrackItem) => {
    await fetch(`/api/playlists/${playlistId}/tracks`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: track.id }),
    });
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id !== playlistId) return pl;
        if (pl.tracks.some((t) => t.id === track.id)) return pl;
        return { ...pl, tracks: [...pl.tracks, track] };
      })
    );
    setAddingTrackId(null);
  };

  const openTrackInMode = (
    track: TrackItem,
    list: TrackItem[],
    mode: "video" | "lyrics",
    sourceName?: string
  ) => {
    if (currentTrack?.id !== track.id) {
      playTrack(track, list, true, sourceName);
    } else {
      setIsNowPlayingOpen(true);
    }
    setStageMode(mode);
  };

  const renderTrackRow = (
    track: TrackItem,
    list: TrackItem[],
    index: number,
    sourceName = "Catálogo"
  ) => {
    const isCurrent = currentTrack?.id === track.id;
    return (
      <motion.div
        key={`${sourceName}-${track.id}-${index}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.22, delay: Math.min(index * 0.02, 0.16) }}
        className={`group flex items-center gap-3.5 px-3.5 py-2.5 rounded-[14px] transition-colors ${
          isCurrent ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"
        }`}
      >
        <button
          onClick={() => (isCurrent ? togglePlay() : playTrack(track, list, false, sourceName))}
          className="w-6 text-center text-[12px] font-medium text-[#8A8A93] group-hover:text-[#F5F5F7] tabular-nums shrink-0 cursor-pointer"
        >
          {isCurrent && isPlaying ? (
            <span className="inline-flex items-end gap-[2.5px] h-3.5">
              <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-1" />
              <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-2" />
              <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-3" />
            </span>
          ) : (
            <span className="group-hover:hidden">{index + 1}</span>
          )}
          <Play className="w-3.5 h-3.5 hidden group-hover:inline fill-current text-[#F5F5F7]" />
        </button>

        <img
          src={track.coverUrl}
          alt={track.title}
          onClick={() => playTrack(track, list, false, sourceName)}
          className="w-11 h-11 rounded-[10px] object-cover aspect-square shrink-0 cursor-pointer ring-1 ring-white/[0.09] shadow-sm"
        />

        <div
          className="min-w-0 flex-1 cursor-pointer"
          onClick={() => playTrack(track, list, false, sourceName)}
        >
          <div className="flex items-center gap-2">
            <p
              className={`text-[14px] font-semibold tracking-[-0.012em] truncate ${
                isCurrent ? "text-[#E11D48]" : "text-[#F5F5F7]"
              }`}
            >
              {track.title}
            </p>
            <span className="text-[10px] font-semibold uppercase tracking-wider px-1.5 py-0.5 rounded-[5px] bg-white/[0.07] text-[#8A8A93] shrink-0">
              MV
            </span>
          </div>
          <p className="text-[12.5px] text-[#8A8A93] truncate mt-0.5">
            {track.artist}
            {track.album ? ` • ${track.album}` : ""}
          </p>
        </div>

        {/* Clean Apple Music hover-revealed actions */}
        <div className="flex items-center gap-1 relative">
          <button
            onClick={() => openTrackInMode(track, list, "video")}
            title="Abrir Videoclipe no Palco"
            className="p-2 rounded-lg text-[#8A8A93] opacity-0 group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
          >
            <PlaySquare className="w-4 h-4" />
          </button>

          <button
            onClick={() => addToQueue(track)}
            title="Adicionar à fila"
            className="p-2 rounded-lg text-[#8A8A93] opacity-0 group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          <button
            onClick={() => setAddingTrackId(addingTrackId === track.id ? null : track.id)}
            title="Adicionar à playlist"
            className="p-2 rounded-lg text-[#8A8A93] opacity-0 group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>

          <button
            onClick={() => toggleLike(track.id)}
            title="Curtir"
            className={`p-2 rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer ${
              track.isLiked ? "opacity-100" : "opacity-0 group-hover:opacity-100"
            }`}
          >
            <Heart
              className={`w-4 h-4 ${
                track.isLiked
                  ? "fill-[#E11D48] text-[#E11D48]"
                  : "text-[#8A8A93] hover:text-[#F5F5F7]"
              }`}
            />
          </button>

          {addingTrackId === track.id && (
            <div className="absolute right-0 top-10 z-40 w-52 rounded-[16px] bg-[#141418]/95 backdrop-blur-2xl ring-1 ring-white/[0.12] shadow-2xl p-1.5">
              <p className="text-[11px] text-[#8A8A93] px-2.5 py-1.5 font-semibold">
                Salvar na playlist
              </p>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => handleAddToPlaylist(pl.id, track)}
                  className="w-full text-left px-2.5 py-2 text-xs font-medium text-[#F5F5F7] hover:bg-[#E11D48] rounded-[10px] truncate transition-colors cursor-pointer"
                >
                  {pl.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-[12.5px] font-medium text-[#8A8A93] w-11 text-right tabular-nums hidden sm:block">
          {formatDuration(track.durationSec)}
        </span>
      </motion.div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#141418]/75 backdrop-blur-xl rounded-[24px] ring-1 ring-white/[0.08] overflow-hidden relative">
      {/* Frosted Header Bar */}
      <header className="px-6 sm:px-8 py-4 flex items-center justify-between gap-4 border-b border-white/[0.06] bg-[#0A0A0C]/35 backdrop-blur-xl shrink-0 z-10">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar músicas, raps de anime, artistas..."
            className="w-full pl-10 pr-4 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.07] focus:bg-[#0A0A0C] ring-1 ring-white/[0.09] focus:ring-[#E11D48]/70 text-[13.5px] text-[#F5F5F7] placeholder:text-[#8A8A93] focus:outline-none transition-all"
          />
        </form>

        <div className="hidden sm:flex items-center gap-2 text-[12px] font-medium text-[#8A8A93]">
          <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
          <span>{greeting}</span>
        </div>
      </header>

      {/* Main Content Scroll */}
      <div className="flex-1 overflow-y-auto px-6 sm:px-8 py-7">
        {activeView.type === "mental" ? (
          <MentalSpaceView />
        ) : activeView.type === "stats" ? (
          <StatsView />
        ) : activeView.type === "search" ? (
          <div className="space-y-9">
            <div>
              <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93] mb-1">
                Explorar
              </p>
              <h1 className="text-2xl font-bold tracking-[-0.03em] text-[#F5F5F7] mb-4">
                Categorias & Cenas
              </h1>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5">
                {QUICK_GENRES.map((g) => (
                  <button
                    key={g.label}
                    onClick={() => {
                      setQuery(g.query);
                      runSearch(g.query);
                    }}
                    className={`p-5 rounded-[20px] bg-gradient-to-br ${g.gradient} ring-1 ring-white/[0.09] hover:ring-white/[0.18] text-left transition-all hover:-translate-y-0.5 cursor-pointer shadow-lg`}
                  >
                    <p className="text-base font-bold tracking-[-0.02em] text-[#F5F5F7]">
                      {g.label}
                    </p>
                    <p className="text-xs text-[#8A8A93] mt-1">{g.subtitle}</p>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold tracking-[-0.02em] text-[#F5F5F7] mb-3">
                {searching ? "Buscando catálogo e capas de álbum..." : "Resultados"}
              </h2>
              {searching ? (
                <div className="flex items-center gap-2.5 text-[#8A8A93] py-10">
                  <Loader2 className="w-5 h-5 animate-spin text-[#E11D48]" />
                  <span className="text-sm">Sincronizando faixas, videoclipes e capas 1:1...</span>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="text-sm text-[#8A8A93]">
                  Pesquise qualquer música, anime ou artista acima.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {searchResults.map((t, i) => renderTrackRow(t, searchResults, i, "Busca"))}
                </div>
              )}
            </div>
          </div>
        ) : activeView.type === "liked" ? (
          <div className="space-y-8">
            <div className="flex flex-col sm:flex-row sm:items-end gap-6 p-7 rounded-[24px] bg-gradient-to-br from-[#E11D48]/22 via-[#450A0A]/25 to-[#0A0A0C]/60 ring-1 ring-white/[0.09]">
              <div className="w-36 h-36 rounded-[18px] bg-gradient-to-br from-[#E11D48] to-[#7F1D1D] flex items-center justify-center shadow-2xl ring-1 ring-white/15 shrink-0">
                <Heart className="w-14 h-14 text-white fill-white" />
              </div>
              <div>
                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#FB7185]">
                  Coleção Pessoal
                </p>
                <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-1">
                  Músicas Curtidas
                </h1>
                <p className="text-sm text-[#8A8A93] mt-1.5">
                  {tracks.filter((t) => t.isLiked).length} faixas com letra e videoclipe integrados
                </p>
              </div>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {tracks
                .filter((t) => t.isLiked)
                .map((t, i, arr) => renderTrackRow(t, arr, i, "Músicas Curtidas"))}
            </div>
          </div>
        ) : activeView.type === "playlist" ? (
          (() => {
            const pl = playlists.find((p) => p.id === activeView.id);
            if (!pl) return <p className="text-[#8A8A93]">Playlist não encontrada.</p>;
            return (
              <div className="space-y-8">
                <div className="flex flex-col sm:flex-row sm:items-end gap-6 p-7 rounded-[24px] bg-gradient-to-br from-[#E11D48]/18 via-[#1A1A20]/80 to-[#0A0A0C]/80 ring-1 ring-white/[0.09]">
                  <TiltCover
                    src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                    alt={pl.name}
                    className="w-36 h-36 sm:w-40 sm:h-40 rounded-[18px] shrink-0"
                  />
                  <div className="min-w-0">
                    <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
                      Playlist Editorial
                    </p>
                    <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-1">
                      {pl.name}
                    </h1>
                    {pl.description && (
                      <p className="text-sm text-[#8A8A93] mt-1.5 max-w-xl">{pl.description}</p>
                    )}
                    {pl.tracks[0] && (
                      <button
                        onClick={() => playTrack(pl.tracks[0], pl.tracks, false, pl.name)}
                        className="mt-4 inline-flex items-center gap-2 px-5 py-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white shadow-[0_8px_24px_rgba(225,29,72,0.35)] transition-all cursor-pointer"
                      >
                        <Play className="w-3.5 h-3.5 fill-current" />
                        Reproduzir ({pl.tracks.length} faixas)
                      </button>
                    )}
                  </div>
                </div>
                <div className="divide-y divide-white/[0.04]">
                  {pl.tracks.map((t, i) => renderTrackRow(t, pl.tracks, i, pl.name))}
                </div>
              </div>
            );
          })()
        ) : (
          /* EDITORIAL HOME VIEW */
          <div className="space-y-11 pb-6">
            {/* Interactive WebGL Crimson Waves + Content-Driven Spotlight Stage */}
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              className="relative rounded-[26px] overflow-hidden ring-1 ring-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.65)] min-h-[260px]"
            >
              {/* Live WebGL Crimson Wave Shader (hover locally blurs & accelerates waves around cursor) */}
              <div className="absolute inset-0">
                <InteractiveWaveCanvas />
              </div>

              {/* Editorial Spotlight Foreground */}
              <div className="relative z-10 p-6 sm:p-8 lg:p-9 flex flex-col sm:flex-row items-start sm:items-center gap-7">
                {spotlightTrack && (
                  <TiltCover
                    src={spotlightTrack.coverUrl}
                    alt={spotlightTrack.title}
                    reflection
                    onClick={() =>
                      currentTrack?.id === spotlightTrack.id
                        ? togglePlay()
                        : playTrack(spotlightTrack, tracks)
                    }
                    className="w-36 h-36 sm:w-44 sm:h-44 rounded-[18px] shrink-0 cursor-pointer"
                  />
                )}

                <div className="min-w-0 flex-1 space-y-2.5">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-white/[0.07] backdrop-blur-md ring-1 ring-white/[0.1] text-[11px] font-semibold uppercase tracking-[0.12em] text-[#FB7185]">
                    <span>Spotlight • Em Sincronia</span>
                  </div>

                  <h1 className="text-2xl sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] text-[#F5F5F7] leading-[1.12] max-w-2xl">
                    {spotlightTrack ? spotlightTrack.title : "Seu som em sincronia perfeita."}
                  </h1>

                  <p className="text-[15px] font-medium text-[#F5F5F7]/70">
                    {spotlightTrack
                      ? `${spotlightTrack.artist}${
                          spotlightTrack.album ? ` — ${spotlightTrack.album}` : ""
                        }`
                      : "Música, letras completas e videoclipes no mesmo palco."}
                  </p>

                  {lyricsSnippet && (
                    <p className="text-[13px] italic text-white/55 truncate max-w-xl pt-0.5">
                      “{lyricsSnippet}”
                    </p>
                  )}

                  {spotlightTrack && (
                    <div className="pt-2 flex flex-wrap items-center gap-2.5">
                      <button
                        onClick={() =>
                          currentTrack?.id === spotlightTrack.id
                            ? togglePlay()
                            : playTrack(spotlightTrack, tracks)
                        }
                        className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-[13.5px] font-semibold text-white shadow-[0_10px_28px_rgba(225,29,72,0.38)] transition-all active:scale-95 cursor-pointer"
                      >
                        {currentTrack?.id === spotlightTrack.id && isPlaying ? (
                          <>
                            <Pause className="w-4 h-4 fill-current" />
                            Pausar
                          </>
                        ) : (
                          <>
                            <Play className="w-4 h-4 fill-current" />
                            Ouvir agora
                          </>
                        )}
                      </button>

                      <button
                        onClick={() => openTrackInMode(spotlightTrack, tracks, "video")}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-xl ring-1 ring-white/[0.12] text-[13px] font-semibold text-[#F5F5F7] transition-all cursor-pointer"
                      >
                        <PlaySquare className="w-4 h-4 text-[#FB7185]" />
                        Videoclipe
                      </button>

                      <button
                        onClick={() => openTrackInMode(spotlightTrack, tracks, "lyrics")}
                        className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-xl ring-1 ring-white/[0.12] text-[13px] font-semibold text-[#F5F5F7] transition-all cursor-pointer"
                      >
                        <Mic2 className="w-4 h-4 text-[#FB7185]" />
                        Letra
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </motion.section>

            {/* Curated Shelf: 3D Album Art Tiles */}
            <section>
              <div className="flex items-baseline justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
                    Seleção Editorial
                  </p>
                  <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#F5F5F7] mt-0.5">
                    Álbuns & Singles em Destaque
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {tracks.slice(0, 6).map((t) => {
                  const active = currentTrack?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => playTrack(t, tracks)}
                      className="group cursor-pointer space-y-2.5"
                    >
                      <TiltCover
                        src={t.coverUrl}
                        alt={t.title}
                        maxTilt={9}
                        className="w-full aspect-square rounded-[16px]"
                      >
                        <div className="absolute bottom-2.5 right-2.5 w-9 h-9 rounded-full bg-[#E11D48] text-white flex items-center justify-center opacity-0 translate-y-1.5 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200 shadow-lg">
                          {active && isPlaying ? (
                            <Pause className="w-4 h-4 fill-current" />
                          ) : (
                            <Play className="w-4 h-4 fill-current ml-0.5" />
                          )}
                        </div>
                      </TiltCover>
                      <div className="px-0.5">
                        <p
                          className={`text-[13.5px] font-semibold tracking-[-0.015em] truncate ${
                            active ? "text-[#E11D48]" : "text-[#F5F5F7]"
                          }`}
                        >
                          {t.title}
                        </p>
                        <p className="text-[12px] text-[#8A8A93] truncate mt-0.5">{t.artist}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Clean Apple Music-Style Scannable Library List */}
            <section>
              <div className="mb-3">
                <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
                  Biblioteca Rápida
                </p>
                <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#F5F5F7] mt-0.5">
                  Todas as Faixas
                </h2>
              </div>
              <div className="divide-y divide-white/[0.04]">
                {tracks.map((t, i) => renderTrackRow(t, tracks, i))}
              </div>
            </section>
          </div>
        )}
      </div>
    </div>
  );
}
