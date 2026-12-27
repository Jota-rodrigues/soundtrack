"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import {
  Heart,
  ListPlus,
  Loader2,
  Play,
  PlaySquare,
  Plus,
  Search,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { TrackItem } from "@/lib/types";
import type { AppView } from "./Sidebar";
import { StatsView } from "./StatsView";

const QUICK_GENRES = [
  { label: "Rap de Anime", query: "rap de anime 7 minutoz m4rkim anirap", color: "from-[#FF4D4D] to-[#7f1d1d]" },
  { label: "Geek / Nerd Hits", query: "player tauz vmz enygma rap", color: "from-[#D62828] to-[#1F1F24]" },
  { label: "J-Pop & Openings", query: "kenshi yonezu yoasobi ali lost in paradise", color: "from-rose-500 to-slate-900" },
  { label: "Trap BR", query: "matue teto wiu trap", color: "from-amber-600 to-zinc-900" },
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
    playTrack,
    addToQueue,
    toggleLike,
    toggleVideoMode,
  } = usePlayer();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [addingTrackId, setAddingTrackId] = useState<string | null>(null);
  const [greeting, setGreeting] = useState("Bem-vindo");

  React.useEffect(() => {
    const h = new Date().getHours();
    if (h < 12) setGreeting("Bom dia");
    else if (h < 18) setGreeting("Boa tarde");
    else setGreeting("Boa noite");
  }, []);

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

  const renderTrackRow = (track: TrackItem, list: TrackItem[], index: number) => {
    const isCurrent = currentTrack?.id === track.id;
    return (
      <div
        key={track.id}
        className={`group flex items-center gap-3 px-3 py-2 rounded-xl transition-colors ${
          isCurrent ? "bg-white/10" : "hover:bg-white/5"
        }`}
      >
        <button
          onClick={() => playTrack(track, list)}
          className="w-7 text-center text-xs font-semibold text-white/50 group-hover:text-white shrink-0"
        >
          {isCurrent && isPlaying ? (
            <span className="inline-flex items-end gap-0.5 h-3.5">
              <span className="w-0.5 h-full bg-[#FF4D4D] animate-eq-1" />
              <span className="w-0.5 h-full bg-[#FF4D4D] animate-eq-2" />
              <span className="w-0.5 h-full bg-[#FF4D4D] animate-eq-3" />
            </span>
          ) : (
            <span className="group-hover:hidden">{index + 1}</span>
          )}
          <Play className="w-3.5 h-3.5 hidden group-hover:inline fill-current text-[#FF4D4D]" />
        </button>

        <img
          src={track.coverUrl}
          alt={track.title}
          onClick={() => playTrack(track, list)}
          className="w-11 h-11 rounded-lg object-cover shrink-0 cursor-pointer"
        />

        <div className="min-w-0 flex-1 cursor-pointer" onClick={() => playTrack(track, list)}>
          <p
            className={`text-sm font-semibold truncate ${
              isCurrent ? "text-[#FF4D4D]" : "text-white"
            }`}
          >
            {track.title}
          </p>
          <p className="text-xs text-[#6B7280] truncate">
            {track.artist} • <span className="text-white/45">{track.genre}</span>
          </p>
        </div>

        <div className="flex items-center gap-1 relative">
          <button
            onClick={() => {
              playTrack(track, list, true);
              setTimeout(() => toggleVideoMode(), 50);
            }}
            title="Assistir videoclipe"
            className="p-2 rounded-lg text-white/50 hover:text-[#FF4D4D] hover:bg-white/10 transition-colors"
          >
            <PlaySquare className="w-4 h-4" />
          </button>

          <button
            onClick={() => toggleLike(track.id)}
            title="Curtir"
            className="p-2 rounded-lg hover:bg-white/10 transition-colors"
          >
            <Heart
              className={`w-4 h-4 ${
                track.isLiked ? "fill-[#FF4D4D] text-[#FF4D4D]" : "text-white/50 hover:text-white"
              }`}
            />
          </button>

          <button
            onClick={() => addToQueue(track)}
            title="Adicionar à fila"
            className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <ListPlus className="w-4 h-4" />
          </button>

          <button
            onClick={() => setAddingTrackId(addingTrackId === track.id ? null : track.id)}
            title="Adicionar à playlist"
            className="p-2 rounded-lg text-white/50 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>

          {addingTrackId === track.id && (
            <div className="absolute right-0 top-10 z-40 w-48 rounded-xl bg-[#0E1116] border border-white/15 shadow-2xl p-1.5">
              <p className="text-[11px] text-white/50 px-2 py-1 font-semibold">
                Adicionar à playlist:
              </p>
              {playlists.map((pl) => (
                <button
                  key={pl.id}
                  onClick={() => handleAddToPlaylist(pl.id, track)}
                  className="w-full text-left px-2.5 py-1.5 text-xs text-white hover:bg-[#FF4D4D] rounded-lg truncate transition-colors"
                >
                  {pl.name}
                </button>
              ))}
            </div>
          )}
        </div>

        <span className="text-xs text-[#6B7280] w-12 text-right tabular-nums hidden sm:block">
          {formatDuration(track.durationSec)}
        </span>
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#1F1F24]/70 rounded-xl border border-white/5 overflow-hidden relative">
      {/* Top Bar with Search */}
      <header className="px-6 py-4 flex items-center justify-between gap-4 border-b border-white/5 bg-[#0E1116]/40 backdrop-blur-md shrink-0">
        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-white/50 absolute left-3.5 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="O que você quer ouvir ou assistir? (ex: 7 Minutoz Gojo)"
            className="w-full pl-10 pr-4 py-2 rounded-full bg-[#0E1116] border border-white/10 text-sm text-white placeholder:text-white/40 focus:outline-none focus:border-[#FF4D4D] transition-colors"
          />
        </form>

        <div className="flex items-center gap-2">
          <span className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#FF4D4D]/15 text-[#FF4D4D] text-xs font-semibold">
            Music • Lyrics • Videos
          </span>
        </div>
      </header>

      {/* Scrollable Content */}
      <div className="flex-1 overflow-y-auto p-6">
        {activeView.type === "stats" ? (
          <StatsView />
        ) : activeView.type === "search" ? (
          <div className="space-y-6">
            <div>
              <h1 className="text-2xl font-bold text-white mb-4">Explorar Gêneros</h1>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {QUICK_GENRES.map((g) => (
                  <button
                    key={g.label}
                    onClick={() => {
                      setQuery(g.query);
                      runSearch(g.query);
                    }}
                    className={`p-4 rounded-xl bg-gradient-to-br ${g.color} text-left font-bold text-white hover:scale-[1.02] transition-transform shadow-lg`}
                  >
                    {g.label}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <h2 className="text-lg font-bold text-white mb-3">
                {searching ? "Buscando no YouTube..." : "Resultados"}
              </h2>
              {searching ? (
                <div className="flex items-center gap-2 text-white/60 py-8">
                  <Loader2 className="w-5 h-5 animate-spin text-[#FF4D4D]" />
                  Buscando músicas e videoclipes...
                </div>
              ) : searchResults.length === 0 ? (
                <p className="text-sm text-white/50">
                  Digite o nome da música, anime ou artista acima para buscar no YouTube.
                </p>
              ) : (
                <div className="space-y-1">
                  {searchResults.map((t, i) => renderTrackRow(t, searchResults, i))}
                </div>
              )}
            </div>
          </div>
        ) : activeView.type === "liked" ? (
          <div className="space-y-6">
            <div className="flex items-end gap-5 p-6 rounded-2xl bg-gradient-to-r from-[#FF4D4D]/30 via-[#D62828]/15 to-transparent border border-white/10">
              <div className="w-28 h-28 rounded-2xl bg-gradient-to-br from-[#FF4D4D] to-[#D62828] flex items-center justify-center shadow-2xl shrink-0">
                <Heart className="w-12 h-12 text-white fill-white" />
              </div>
              <div>
                <p className="text-xs uppercase tracking-wider font-bold text-white/70">Playlist</p>
                <h1 className="text-3xl font-bold text-white mt-1">Músicas Curtidas</h1>
                <p className="text-sm text-white/60 mt-1">
                  {tracks.filter((t) => t.isLiked).length} faixas salvas
                </p>
              </div>
            </div>
            <div className="space-y-1">
              {tracks
                .filter((t) => t.isLiked)
                .map((t, i, arr) => renderTrackRow(t, arr, i))}
            </div>
          </div>
        ) : activeView.type === "playlist" ? (
          (() => {
            const pl = playlists.find((p) => p.id === activeView.id);
            if (!pl) return <p className="text-white/50">Playlist não encontrada.</p>;
            return (
              <div className="space-y-6">
                <div className="flex items-end gap-5 p-6 rounded-2xl bg-gradient-to-r from-[#FF4D4D]/25 to-transparent border border-white/10">
                  <img
                    src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                    alt={pl.name}
                    className="w-28 h-28 rounded-2xl object-cover shadow-2xl shrink-0"
                  />
                  <div>
                    <p className="text-xs uppercase tracking-wider font-bold text-white/70">
                      Playlist
                    </p>
                    <h1 className="text-3xl font-bold text-white mt-1">{pl.name}</h1>
                    {pl.description && (
                      <p className="text-sm text-white/60 mt-1">{pl.description}</p>
                    )}
                  </div>
                </div>
                <div className="space-y-1">
                  {pl.tracks.map((t, i) => renderTrackRow(t, pl.tracks, i))}
                </div>
              </div>
            );
          })()
        ) : (
          /* HOME VIEW */
          <div className="space-y-8">
            {/* Hero Banner using generated wave background */}
            <motion.div
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              className="relative rounded-2xl overflow-hidden border border-white/10 p-6 md:p-8"
              style={{
                backgroundImage: `linear-gradient(90deg, rgba(14,17,22,0.92) 0%, rgba(14,17,22,0.55) 100%), url('/assets/backgrounds/red-wave-bg.jpg')`,
                backgroundSize: "cover",
                backgroundPosition: "center",
              }}
            >
              <p className="text-xs font-bold uppercase tracking-widest text-[#FF4D4D]">
                Soundtrack • Palco Unificado
              </p>
              <h1 className="text-3xl md:text-4xl font-bold text-white mt-2">
                {greeting}. Seu som em sincronia perfeita.
              </h1>
              <p className="text-sm text-white/70 mt-2 max-w-xl">
                Ouça suas músicas, alterne instantaneamente para o videoclipe completo no botão{" "}
                <strong className="text-white">Videoclipe</strong> ou acompanhe a letra completa do{" "}
                <strong className="text-white">letras.mus.br</strong> lado a lado.
              </p>
              {tracks[0] && (
                <button
                  onClick={() => playTrack(tracks[0], tracks, true)}
                  className="mt-5 inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#FF4D4D] hover:bg-[#D62828] text-sm font-bold text-white shadow-lg shadow-[#FF4D4D]/30 transition-all hover:scale-105"
                >
                  <Play className="w-4 h-4 fill-current" />
                  Começar a ouvir
                </button>
              )}
            </motion.div>

            {/* Quick grid */}
            <div>
              <h2 className="text-lg font-bold text-white mb-3">Destaques & Raps de Anime</h2>
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {tracks.slice(0, 6).map((t) => (
                  <button
                    key={t.id}
                    onClick={() => playTrack(t, tracks)}
                    className="flex items-center gap-3 p-2.5 rounded-xl bg-white/5 hover:bg-white/10 transition-colors text-left group"
                  >
                    <img
                      src={t.coverUrl}
                      alt={t.title}
                      className="w-14 h-14 rounded-lg object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold text-white truncate group-hover:text-[#FF8A8A]">
                        {t.title}
                      </p>
                      <p className="text-xs text-[#6B7280] truncate">{t.artist}</p>
                    </div>
                    <div className="w-9 h-9 rounded-full bg-[#FF4D4D] flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity shrink-0 shadow-lg">
                      <Play className="w-4 h-4 fill-current text-white ml-0.5" />
                    </div>
                  </button>
                ))}
              </div>
            </div>

            {/* Full Track List */}
            <div>
              <h2 className="text-lg font-bold text-white mb-3">Catálogo Recente</h2>
              <div className="space-y-1">
                {tracks.map((t, i) => renderTrackRow(t, tracks, i))}
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
