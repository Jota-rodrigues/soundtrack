"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  GitBranch,
  GitMerge,
  Heart,
  Library,
  ListPlus,
  Loader2,
  Mic2,
  Monitor,
  MoreHorizontal,
  Pause,
  Pencil,
  Play,
  PlaySquare,
  Plus,
  Search,
  Shuffle,
  SlidersHorizontal,
  Smartphone,
  Trash2,
  X,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { PlaylistItem, TrackItem } from "@/lib/types";
import { InteractiveWaveCanvas } from "./InteractiveWaveCanvas";
import { MentalSpaceView } from "./MentalSpaceView";
import type { AppView } from "./Sidebar";
import { SoundtrackLogo } from "./SoundtrackLogo";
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
  onOpenNewPlaylist,
}: {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewPlaylist?: () => void;
}) {
  const {
    tracks,
    featuredTracks,
    playlists,
    currentTrack,
    isPlaying,
    lyrics,
    liveStatus,
    connectedPeers,
    playTrack,
    playListSequential,
    playListShuffled,
    togglePlay,
    addToQueue,
    toggleLike,
    setStageMode,
    setIsNowPlayingOpen,
    openTrackContextMenu,
    createBranch,
    absorbPlaylistAsBranch,
    updateBranch,
    deleteBranch,
  } = usePlayer();

  const [query, setQuery] = useState("");
  const [searchResults, setSearchResults] = useState<TrackItem[]>([]);
  const [searching, setSearching] = useState(false);
  const [greeting, setGreeting] = useState("Bem-vindo");

  // Playlist Branching UI states
  const [selectedBranchByPlaylist, setSelectedBranchByPlaylist] = useState<
    Record<string, string | null>
  >({});
  const [isEditingBranch, setIsEditingBranch] = useState(false);
  const [branchEditFilter, setBranchEditFilter] = useState("");
  const [branchCreatorOpen, setBranchCreatorOpen] = useState(false);
  const [branchCreatorMode, setBranchCreatorMode] = useState<"create" | "absorb">(
    "create"
  );
  const [newBranchName, setNewBranchName] = useState("");
  const [newBranchInitMode, setNewBranchInitMode] = useState<"all" | "empty">(
    "all"
  );
  const [removeAbsorbedSource, setRemoveAbsorbedSource] = useState(true);
  const [branchBusy, setBranchBusy] = useState(false);
  const [branchError, setBranchError] = useState<string | null>(null);
  const [renamingBranch, setRenamingBranch] = useState(false);
  const [renameValue, setRenameValue] = useState("");

  useEffect(() => {
    const h = new Date().getHours();
    if (h < 12) setGreeting("Bom dia");
    else if (h < 18) setGreeting("Boa tarde");
    else setGreeting("Boa noite");
  }, []);

  // Reset transient branch editors when switching playlist view
  const activePlaylistId =
    activeView.type === "playlist" ? activeView.id : null;
  useEffect(() => {
    setIsEditingBranch(false);
    setBranchEditFilter("");
    setBranchCreatorOpen(false);
    setBranchError(null);
    setRenamingBranch(false);
  }, [activePlaylistId]);

  const spotlightTrack = currentTrack ?? tracks[0] ?? null;
  const likedTracks = useMemo(
    () => tracks.filter((t) => t.isLiked),
    [tracks]
  );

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
    sourceName = "Catálogo",
    opts?: {
      playlistId?: string;
      branchId?: string;
      branchEdit?: {
        included: boolean;
        onToggle: () => void;
      };
    }
  ) => {
    const isCurrent = currentTrack?.id === track.id;
    const editInfo = opts?.branchEdit;

    return (
      <motion.div
        key={`${sourceName}-${track.id}-${index}`}
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2, delay: Math.min(index * 0.015, 0.14) }}
        onContextMenu={(e) =>
          openTrackContextMenu(e, track, {
            list,
            sourceName,
            playlistId: opts?.playlistId,
            branchId: opts?.branchId,
          })
        }
        className={`group flex items-center gap-2.5 sm:gap-3.5 px-2.5 sm:px-3.5 py-2.5 rounded-[14px] transition-all ${
          isCurrent ? "bg-white/[0.07]" : "hover:bg-white/[0.04]"
        } ${editInfo && !editInfo.included ? "opacity-50 hover:opacity-80" : ""}`}
      >
        {editInfo ? (
          <button
            type="button"
            onClick={editInfo.onToggle}
            title={
              editInfo.included
                ? "Incluída nesta ramificação (clique para ocultar)"
                : "Oculta nesta ramificação (clique para incluir)"
            }
            className={`w-6 h-6 rounded-[8px] flex items-center justify-center transition-all shrink-0 cursor-pointer ${
              editInfo.included
                ? "bg-[#E11D48] text-white shadow-[0_2px_10px_rgba(225,29,72,0.45)]"
                : "bg-white/[0.06] ring-1 ring-white/[0.16] text-transparent hover:ring-white/30"
            }`}
          >
            <Check className="w-3.5 h-3.5 stroke-[2.6]" />
          </button>
        ) : (
          <button
            onClick={() =>
              isCurrent
                ? togglePlay()
                : playTrack(track, list, false, sourceName)
            }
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
        )}

        <img
          src={track.coverUrl}
          alt={track.title}
          onClick={() =>
            editInfo
              ? editInfo.onToggle()
              : playTrack(track, list, false, sourceName)
          }
          className="w-11 h-11 rounded-[10px] object-cover aspect-square shrink-0 cursor-pointer ring-1 ring-white/[0.09] shadow-sm"
        />

        <div
          className="min-w-0 flex-1 cursor-pointer"
          onClick={() =>
            editInfo
              ? editInfo.onToggle()
              : playTrack(track, list, false, sourceName)
          }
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

        {editInfo ? (
          <button
            type="button"
            onClick={editInfo.onToggle}
            className={`px-2.5 py-1 rounded-full text-[11px] font-semibold transition-colors cursor-pointer shrink-0 ${
              editInfo.included
                ? "bg-[#E11D48]/18 text-[#FB7185] ring-1 ring-[#E11D48]/40"
                : "bg-white/[0.06] text-[#8A8A93] hover:text-white ring-1 ring-white/[0.1]"
            }`}
          >
            {editInfo.included ? "Incluída" : "Oculta"}
          </button>
        ) : (
          <div className="flex items-center gap-0.5 sm:gap-1 relative shrink-0">
            <button
              onClick={() => openTrackInMode(track, list, "video", sourceName)}
              title="Abrir Videoclipe no Palco"
              className="hidden sm:inline-flex p-2 rounded-lg text-[#8A8A93] opacity-0 group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
            >
              <PlaySquare className="w-4 h-4" />
            </button>

            <button
              onClick={() => addToQueue(track)}
              title="Adicionar à fila"
              className="hidden sm:inline-flex p-2 rounded-lg text-[#8A8A93] opacity-0 group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
            >
              <ListPlus className="w-4 h-4" />
            </button>

            <button
              onClick={() => toggleLike(track.id)}
              title={track.isLiked ? "Remover das Curtidas" : "Curtir"}
              className={`p-2 rounded-lg hover:bg-white/[0.08] transition-all cursor-pointer ${
                track.isLiked
                  ? "opacity-100"
                  : "hidden sm:inline-flex opacity-0 group-hover:opacity-100"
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

            <button
              onClick={(e) =>
                openTrackContextMenu(e, track, {
                  list,
                  sourceName,
                  playlistId: opts?.playlistId,
                  branchId: opts?.branchId,
                })
              }
              title="Mais opções"
              className="p-2 rounded-lg text-[#8A8A93] opacity-100 md:opacity-0 md:group-hover:opacity-100 hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-all cursor-pointer"
            >
              <MoreHorizontal className="w-4 h-4" />
            </button>
          </div>
        )}

        <span className="text-[12.5px] font-medium text-[#8A8A93] w-11 text-right tabular-nums hidden sm:block">
          {formatDuration(track.durationSec)}
        </span>
      </motion.div>
    );
  };

  const renderPlaylistView = (pl: PlaylistItem) => {
    const branches = pl.branches ?? [];
    const activeBranchId = selectedBranchByPlaylist[pl.id] ?? null;
    const activeBranch =
      branches.find((b) => b.id === activeBranchId) ?? null;

    const activeBranchSet = new Set(activeBranch?.trackIds ?? []);
    const visibleTracks = activeBranch
      ? pl.tracks.filter((t) => activeBranchSet.has(t.id))
      : pl.tracks;

    const activeSourceName = activeBranch
      ? `${pl.name} • ${activeBranch.name}`
      : pl.name;

    // Detect candidate playlists in library that look like a filtered cut of this playlist (e.g. "Play" inside "Raps")
    const parentTrackSet = new Set(pl.tracks.map((t) => t.id));
    const existingBranchNames = new Set(
      branches.map((b) => b.name.toLowerCase())
    );

    const absorbCandidates = playlists
      .filter(
        (other) =>
          other.id !== pl.id &&
          !other.isSystem &&
          other.tracks.length > 0 &&
          !existingBranchNames.has(other.name.toLowerCase())
      )
      .map((other) => {
        const sharedCount = other.tracks.filter((t) =>
          parentTrackSet.has(t.id)
        ).length;
        const overlapRatio = sharedCount / other.tracks.length;
        return { playlist: other, sharedCount, overlapRatio };
      })
      .sort((a, b) => b.overlapRatio - a.overlapRatio);

    const topAutoSuggestion = absorbCandidates.find(
      (c) =>
        c.overlapRatio >= 0.6 &&
        c.playlist.tracks.length <= pl.tracks.length
    );

    const selectBranch = (branchId: string | null) => {
      setSelectedBranchByPlaylist((prev) => ({ ...prev, [pl.id]: branchId }));
      setIsEditingBranch(false);
      setBranchEditFilter("");
      setRenamingBranch(false);
    };

    const handleCreateBranch = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!newBranchName.trim()) return;
      setBranchBusy(true);
      setBranchError(null);
      try {
        const res = await createBranch(pl.id, {
          name: newBranchName.trim(),
          initialMode: newBranchInitMode,
        });
        if (res.error) {
          setBranchError(res.error);
          return;
        }
        setNewBranchName("");
        setBranchCreatorOpen(false);
        if (res.branchId) {
          setSelectedBranchByPlaylist((prev) => ({
            ...prev,
            [pl.id]: res.branchId,
          }));
          setIsEditingBranch(true);
        }
      } finally {
        setBranchBusy(false);
      }
    };

    const handleAbsorb = async (
      sourcePlaylistId: string,
      removeOrig = true
    ) => {
      setBranchBusy(true);
      setBranchError(null);
      try {
        const res = await absorbPlaylistAsBranch(
          pl.id,
          sourcePlaylistId,
          removeOrig
        );
        if (res.error) {
          setBranchError(res.error);
          return;
        }
        setBranchCreatorOpen(false);
        if (res.branchId) {
          setSelectedBranchByPlaylist((prev) => ({
            ...prev,
            [pl.id]: res.branchId,
          }));
          setIsEditingBranch(false);
        }
      } finally {
        setBranchBusy(false);
      }
    };

    const handleRenameSubmit = async (e: React.FormEvent) => {
      e.preventDefault();
      if (!activeBranch || !renameValue.trim()) return;
      await updateBranch(pl.id, activeBranch.id, { name: renameValue.trim() });
      setRenamingBranch(false);
    };

    const handleDeleteActiveBranch = async () => {
      if (!activeBranch) return;
      const targetId = activeBranch.id;
      selectBranch(null);
      await deleteBranch(pl.id, targetId);
    };

    const editRows = isEditingBranch
      ? pl.tracks.filter((t) => {
          if (!branchEditFilter.trim()) return true;
          const q = branchEditFilter.toLowerCase();
          return (
            t.title.toLowerCase().includes(q) ||
            t.artist.toLowerCase().includes(q)
          );
        })
      : [];

    return (
      <div className="space-y-6">
        {/* Playlist Hero Header */}
        <div className="flex flex-col sm:flex-row sm:items-end gap-6 p-7 rounded-[24px] bg-gradient-to-br from-[#E11D48]/18 via-[#1A1A20]/80 to-[#0A0A0C]/80 ring-1 ring-white/[0.09]">
          <TiltCover
            src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
            alt={pl.name}
            className="w-36 h-36 sm:w-40 sm:h-40 rounded-[18px] shrink-0"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-2 flex-wrap">
              <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
                Playlist Editorial
              </p>
              {activeBranch && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-[#E11D48]/18 text-[#FB7185] ring-1 ring-[#E11D48]/40 text-[10.5px] font-semibold">
                  <GitBranch className="w-3 h-3" />
                  Ramificação: {activeBranch.name}
                </span>
              )}
            </div>

            <h1 className="text-3xl sm:text-4xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-1">
              {pl.name}
            </h1>

            {pl.description && (
              <p className="text-sm text-[#8A8A93] mt-1.5 max-w-xl">
                {pl.description}
              </p>
            )}

            <p className="text-xs text-[#8A8A93] mt-1.5">
              {activeBranch
                ? `${visibleTracks.length} de ${pl.tracks.length} faixas ativas na ramificação "${activeBranch.name}"`
                : `${pl.tracks.length} faixas${
                    branches.length > 0
                      ? ` • ${branches.length} ${
                          branches.length === 1 ? "ramificação" : "ramificações"
                        }`
                      : ""
                  }`}
            </p>

            {/* Primary Playback Controls: Reproduzir + Aleatório */}
            <div className="mt-4 flex flex-wrap items-center gap-2.5">
              <button
                type="button"
                disabled={visibleTracks.length === 0}
                onClick={() =>
                  playListSequential(visibleTracks, activeSourceName)
                }
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-40 text-xs font-semibold text-white shadow-[0_8px_24px_rgba(225,29,72,0.35)] transition-all active:scale-95 cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                Reproduzir ({visibleTracks.length})
              </button>

              <button
                type="button"
                disabled={visibleTracks.length === 0}
                onClick={() =>
                  playListShuffled(visibleTracks, activeSourceName)
                }
                title="Embaralhar todas as faixas na fila sem repetição"
                className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] disabled:opacity-40 ring-1 ring-white/[0.13] hover:ring-[#E11D48]/55 text-xs font-semibold text-[#F5F5F7] transition-all active:scale-95 cursor-pointer"
              >
                <Shuffle className="w-3.5 h-3.5 text-[#FB7185]" />
                Aleatório
              </button>
            </div>
          </div>
        </div>

        {/* Playlist Branching Selector Bar (Completa • 🌿 Ramificações • + Nova Ramificação) */}
        <div className="rounded-[20px] bg-[#1A1A20]/55 ring-1 ring-white/[0.08] p-3.5 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-[0.12em] font-semibold text-[#8A8A93] mr-1.5 flex items-center gap-1">
                <GitBranch className="w-3.5 h-3.5 text-[#E11D48]" />
                Recorte:
              </span>

              {/* Completa Pill */}
              <button
                type="button"
                onClick={() => selectBranch(null)}
                className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  !activeBranch
                    ? "bg-[#E11D48] text-white shadow-[0_4px_16px_rgba(225,29,72,0.35)]"
                    : "bg-white/[0.06] text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.1]"
                }`}
              >
                <span>Completa</span>
                <span
                  className={`text-[11px] px-1.5 py-0.2 rounded-full ${
                    !activeBranch ? "bg-black/25 text-white" : "text-[#8A8A93]"
                  }`}
                >
                  {pl.tracks.length}
                </span>
              </button>

              {/* Branch Pills */}
              {branches.map((br) => {
                const selected = activeBranch?.id === br.id;
                return (
                  <button
                    key={br.id}
                    type="button"
                    onClick={() => selectBranch(br.id)}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                      selected
                        ? "bg-[#E11D48] text-white shadow-[0_4px_16px_rgba(225,29,72,0.35)]"
                        : "bg-white/[0.06] text-[#F5F5F7]/85 hover:text-white hover:bg-white/[0.1] ring-1 ring-white/[0.08]"
                    }`}
                  >
                    <GitBranch
                      className={`w-3.5 h-3.5 ${
                        selected ? "text-white" : "text-[#FB7185]"
                      }`}
                    />
                    <span>{br.name}</span>
                    <span
                      className={`text-[11px] px-1.5 rounded-full ${
                        selected ? "bg-black/25 text-white" : "text-[#8A8A93]"
                      }`}
                    >
                      {br.trackIds.length}
                    </span>
                  </button>
                );
              })}

              {/* + Nova Ramificação */}
              <button
                type="button"
                onClick={() => {
                  setBranchCreatorOpen((v) => !v);
                  setBranchError(null);
                }}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                  branchCreatorOpen
                    ? "bg-white/[0.15] text-white ring-1 ring-white/25"
                    : "bg-transparent hover:bg-white/[0.07] text-[#FB7185] ring-1 ring-[#E11D48]/35"
                }`}
              >
                <Plus className="w-3.5 h-3.5" />
                Nova Ramificação
              </button>
            </div>

            {/* Active Branch Tools: Edit Mode, Rename, Delete */}
            {activeBranch && (
              <div className="flex items-center gap-1.5">
                {renamingBranch ? (
                  <form
                    onSubmit={handleRenameSubmit}
                    className="flex items-center gap-1.5"
                  >
                    <input
                      type="text"
                      autoFocus
                      value={renameValue}
                      onChange={(e) => setRenameValue(e.target.value)}
                      className="px-2.5 py-1 rounded-full bg-[#0A0A0C] ring-1 ring-[#E11D48] text-xs text-[#F5F5F7] focus:outline-none w-32"
                    />
                    <button
                      type="submit"
                      className="px-2.5 py-1 rounded-full bg-[#E11D48] text-[11px] font-semibold text-white cursor-pointer"
                    >
                      Salvar
                    </button>
                    <button
                      type="button"
                      onClick={() => setRenamingBranch(false)}
                      className="p-1 text-[#8A8A93] hover:text-white cursor-pointer"
                    >
                      <X className="w-3.5 h-3.5" />
                    </button>
                  </form>
                ) : (
                  <>
                    <button
                      type="button"
                      onClick={() => setIsEditingBranch((v) => !v)}
                      className={`inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-xs font-semibold transition-all cursor-pointer ${
                        isEditingBranch
                          ? "bg-emerald-500/20 text-emerald-300 ring-1 ring-emerald-500/40"
                          : "bg-white/[0.07] hover:bg-white/[0.12] text-[#F5F5F7] ring-1 ring-white/[0.1]"
                      }`}
                    >
                      {isEditingBranch ? (
                        <>
                          <Check className="w-3.5 h-3.5" />
                          Concluir Edição
                        </>
                      ) : (
                        <>
                          <SlidersHorizontal className="w-3.5 h-3.5 text-[#FB7185]" />
                          Editar Ramificação
                        </>
                      )}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        setRenameValue(activeBranch.name);
                        setRenamingBranch(true);
                      }}
                      title="Renomear ramificação"
                      className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3.5 h-3.5" />
                    </button>

                    <button
                      type="button"
                      onClick={handleDeleteActiveBranch}
                      title="Excluir ramificação (mantém todas as faixas na playlist principal)"
                      className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#E11D48] hover:bg-white/[0.08] transition-colors cursor-pointer"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </>
                )}
              </div>
            )}
          </div>

          {/* 1-Click Smart Overlap Suggestion (e.g. Absorbing "Play" into "Raps") */}
          {topAutoSuggestion && !branchCreatorOpen && (
            <div className="flex flex-wrap items-center justify-between gap-3 px-3.5 py-2.5 rounded-[14px] bg-[#0A0A0C]/70 ring-1 ring-[#E11D48]/30">
              <div className="flex items-center gap-2.5 text-xs text-[#F5F5F7]/90">
                <GitMerge className="w-4 h-4 text-[#FB7185] shrink-0" />
                <span>
                  A playlist{" "}
                  <strong className="text-white">
                    &ldquo;{topAutoSuggestion.playlist.name}&rdquo;
                  </strong>{" "}
                  ({topAutoSuggestion.playlist.tracks.length} faixas) compartilha{" "}
                  {Math.round(topAutoSuggestion.overlapRatio * 100)}% das músicas
                  com <strong className="text-white">{pl.name}</strong>.
                </span>
              </div>
              <button
                type="button"
                disabled={branchBusy}
                onClick={() =>
                  handleAbsorb(topAutoSuggestion.playlist.id, true)
                }
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-50 text-[11.5px] font-semibold text-white transition-all cursor-pointer shrink-0"
              >
                {branchBusy ? (
                  <Loader2 className="w-3.5 h-3.5 animate-spin" />
                ) : (
                  <GitMerge className="w-3.5 h-3.5" />
                )}
                Absorver &ldquo;{topAutoSuggestion.playlist.name}&rdquo; como
                ramificação
              </button>
            </div>
          )}

          {/* Expandable "+ Nova Ramificação" Creator / Playlist Merger */}
          <AnimatePresence>
            {branchCreatorOpen && (
              <motion.div
                initial={{ opacity: 0, y: -6 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                className="p-4 rounded-[16px] bg-[#0A0A0C]/85 ring-1 ring-white/[0.1] space-y-3.5"
              >
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-1.5 p-1 rounded-full bg-white/[0.05] ring-1 ring-white/[0.08]">
                    <button
                      type="button"
                      onClick={() => setBranchCreatorMode("create")}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        branchCreatorMode === "create"
                          ? "bg-[#E11D48] text-white"
                          : "text-[#8A8A93] hover:text-white"
                      }`}
                    >
                      Criar filtro interno
                    </button>
                    <button
                      type="button"
                      onClick={() => setBranchCreatorMode("absorb")}
                      className={`px-3 py-1 rounded-full text-xs font-semibold transition-colors cursor-pointer ${
                        branchCreatorMode === "absorb"
                          ? "bg-[#E11D48] text-white"
                          : "text-[#8A8A93] hover:text-white"
                      }`}
                    >
                      Absorver outra playlist
                    </button>
                  </div>

                  <button
                    type="button"
                    onClick={() => setBranchCreatorOpen(false)}
                    className="p-1 rounded-full text-[#8A8A93] hover:text-white cursor-pointer"
                  >
                    <X className="w-4 h-4" />
                  </button>
                </div>

                {branchError && (
                  <p className="text-xs text-[#FB7185] font-medium">
                    {branchError}
                  </p>
                )}

                {branchCreatorMode === "create" ? (
                  <form
                    onSubmit={handleCreateBranch}
                    className="flex flex-col sm:flex-row sm:items-center gap-2.5"
                  >
                    <input
                      type="text"
                      required
                      value={newBranchName}
                      onChange={(e) => setNewBranchName(e.target.value)}
                      placeholder="Nome da ramificação (ex: Play, Treino, Foco)..."
                      className="flex-1 px-3.5 py-2 rounded-[12px] bg-[#141418] ring-1 ring-white/[0.12] focus:ring-[#E11D48] text-xs text-[#F5F5F7] focus:outline-none"
                    />
                    <select
                      value={newBranchInitMode}
                      onChange={(e) =>
                        setNewBranchInitMode(e.target.value as "all" | "empty")
                      }
                      className="px-3 py-2 rounded-[12px] bg-[#141418] ring-1 ring-white/[0.12] text-xs font-medium text-[#F5F5F7] focus:outline-none"
                    >
                      <option value="all">
                        Iniciar com todas as {pl.tracks.length} faixas
                      </option>
                      <option value="empty">Iniciar vazia (escolher faixas)</option>
                    </select>
                    <button
                      type="submit"
                      disabled={branchBusy || !newBranchName.trim()}
                      className="px-4 py-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-45 text-xs font-semibold text-white inline-flex items-center justify-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {branchBusy && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                      Criar e Editar
                    </button>
                  </form>
                ) : (
                  <div className="space-y-2.5">
                    <label className="inline-flex items-center gap-2 text-xs text-[#8A8A93] cursor-pointer">
                      <input
                        type="checkbox"
                        checked={removeAbsorbedSource}
                        onChange={(e) =>
                          setRemoveAbsorbedSource(e.target.checked)
                        }
                        className="accent-[#E11D48] rounded"
                      />
                      <span>
                        Unificar na biblioteca (remover a playlist original da
                        barra lateral após absorver)
                      </span>
                    </label>

                    {absorbCandidates.length === 0 ? (
                      <p className="text-xs text-[#8A8A93] py-1">
                        Nenhuma outra playlist disponível para absorver.
                      </p>
                    ) : (
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {absorbCandidates.map((cand) => (
                          <div
                            key={cand.playlist.id}
                            className="flex items-center justify-between gap-2.5 p-2.5 rounded-[12px] bg-[#141418] ring-1 ring-white/[0.08]"
                          >
                            <div className="flex items-center gap-2.5 min-w-0">
                              <img
                                src={
                                  cand.playlist.coverUrl ||
                                  "/assets/logos/app-icon.jpg"
                                }
                                alt={cand.playlist.name}
                                className="w-9 h-9 rounded-[8px] object-cover shrink-0"
                              />
                              <div className="min-w-0">
                                <p className="text-xs font-bold text-[#F5F5F7] truncate">
                                  {cand.playlist.name}
                                </p>
                                <p className="text-[11px] text-[#8A8A93] truncate">
                                  {cand.playlist.tracks.length} faixas •{" "}
                                  {cand.sharedCount} já em {pl.name}
                                </p>
                              </div>
                            </div>
                            <button
                              type="button"
                              disabled={branchBusy}
                              onClick={() =>
                                handleAbsorb(
                                  cand.playlist.id,
                                  removeAbsorbedSource
                                )
                              }
                              className="px-3 py-1.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] disabled:opacity-45 text-[11px] font-semibold text-white cursor-pointer shrink-0"
                            >
                              Absorver
                            </button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </motion.div>
            )}
          </AnimatePresence>

          {/* Branch Edit Mode Toolbar */}
          {activeBranch && isEditingBranch && (
            <div className="flex flex-wrap items-center justify-between gap-2.5 pt-2 border-t border-white/[0.07]">
              <div className="flex items-center gap-2 flex-1 min-w-[200px]">
                <Search className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" />
                <input
                  type="text"
                  value={branchEditFilter}
                  onChange={(e) => setBranchEditFilter(e.target.value)}
                  placeholder={`Filtrar faixas de ${pl.name} para marcar/desmarcar...`}
                  className="w-full bg-transparent text-xs text-[#F5F5F7] placeholder:text-[#8A8A93] focus:outline-none"
                />
              </div>

              <div className="flex items-center gap-2 text-[11.5px]">
                <span className="text-[#8A8A93] font-medium">
                  {activeBranch.trackIds.length}/{pl.tracks.length} selecionadas
                </span>
                <button
                  type="button"
                  onClick={() =>
                    updateBranch(pl.id, activeBranch.id, {
                      trackIds: pl.tracks.map((t) => t.id),
                    })
                  }
                  className="px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-[#F5F5F7] font-semibold cursor-pointer"
                >
                  Marcar todas
                </button>
                <button
                  type="button"
                  onClick={() =>
                    updateBranch(pl.id, activeBranch.id, { trackIds: [] })
                  }
                  className="px-2.5 py-1 rounded-full bg-white/[0.07] hover:bg-white/[0.13] text-[#8A8A93] hover:text-white font-semibold cursor-pointer"
                >
                  Desmarcar todas
                </button>
              </div>
            </div>
          )}
        </div>

        {/* Track List (Branch Edit Mode vs Filtered Playback Mode) */}
        {activeBranch && isEditingBranch ? (
          <div className="divide-y divide-white/[0.04]">
            {editRows.map((t, i) => {
              const included = activeBranchSet.has(t.id);
              return renderTrackRow(t, pl.tracks, i, activeSourceName, {
                playlistId: pl.id,
                branchId: activeBranch.id,
                branchEdit: {
                  included,
                  onToggle: () =>
                    updateBranch(pl.id, activeBranch.id, {
                      toggleTrackId: t.id,
                      included: !included,
                    }),
                },
              });
            })}
          </div>
        ) : visibleTracks.length === 0 ? (
          <div className="p-8 rounded-[20px] bg-white/[0.03] ring-1 ring-white/[0.07] text-center space-y-3">
            <p className="text-sm font-semibold text-[#F5F5F7]">
              {activeBranch
                ? `Nenhuma faixa marcada na ramificação "${activeBranch.name}".`
                : "Esta playlist ainda não possui faixas."}
            </p>
            {activeBranch && (
              <button
                type="button"
                onClick={() => setIsEditingBranch(true)}
                className="inline-flex items-center gap-2 px-4 py-2 rounded-full bg-[#E11D48] text-xs font-semibold text-white cursor-pointer"
              >
                <SlidersHorizontal className="w-3.5 h-3.5" />
                Escolher faixas para &ldquo;{activeBranch.name}&rdquo;
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-white/[0.04]">
            {visibleTracks.map((t, i) =>
              renderTrackRow(t, visibleTracks, i, activeSourceName, {
                playlistId: pl.id,
                branchId: activeBranch?.id,
              })
            )}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="flex-1 flex flex-col min-w-0 bg-[#141418]/75 backdrop-blur-xl rounded-[24px] ring-1 ring-white/[0.08] overflow-hidden relative">
      {/* Frosted Header Bar */}
      <header className="px-3.5 sm:px-8 py-3 sm:py-4 flex items-center justify-between gap-2.5 sm:gap-4 border-b border-white/[0.06] bg-[#0A0A0C]/35 backdrop-blur-xl shrink-0 z-10">
        <button
          type="button"
          onClick={() => onNavigate({ type: "home" })}
          className="md:hidden shrink-0"
          aria-label="Início Soundtrack"
        >
          <SoundtrackLogo size={26} showWordmark={false} />
        </button>

        <form onSubmit={handleSearchSubmit} className="flex-1 max-w-md relative">
          <Search className="w-4 h-4 text-[#8A8A93] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Buscar músicas, raps de anime..."
            className="w-full pl-9 sm:pl-10 pr-3.5 py-2 rounded-full bg-white/[0.05] hover:bg-white/[0.07] focus:bg-[#0A0A0C] ring-1 ring-white/[0.09] focus:ring-[#E11D48]/70 text-[13px] sm:text-[13.5px] text-[#F5F5F7] placeholder:text-[#8A8A93] focus:outline-none transition-all"
          />
        </form>

        <div className="flex items-center gap-2 shrink-0">
          {connectedPeers.length > 0 ? (
            <div
              title={`Live Connection ativa com ${connectedPeers
                .map((p) => p.deviceName)
                .join(", ")}`}
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-emerald-500/14 ring-1 ring-emerald-400/35 text-[11px] font-semibold text-emerald-300"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse shrink-0" />
              {connectedPeers[0].platform === "mobile" ? (
                <Smartphone className="w-3.5 h-3.5 shrink-0 text-emerald-400 hidden xs:inline" />
              ) : (
                <Monitor className="w-3.5 h-3.5 shrink-0 text-emerald-400 hidden xs:inline" />
              )}
              <span className="truncate max-w-[92px] sm:max-w-[140px]">
                {connectedPeers[0].deviceName}
              </span>
            </div>
          ) : liveStatus === "connected" ? (
            <div
              title="Banco e sessão sincronizados na nuvem"
              className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-white/[0.05] ring-1 ring-white/[0.09] text-[11px] font-medium text-[#8A8A93]"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400/80 shrink-0" />
              <span className="hidden sm:inline">{greeting}</span>
              <span className="sm:hidden">Sync</span>
            </div>
          ) : (
            <div className="hidden sm:flex items-center gap-2 text-[12px] font-medium text-[#8A8A93]">
              <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48]" />
              <span>{greeting}</span>
            </div>
          )}
        </div>
      </header>

      {/* Main Content Scroll */}
      <div className="flex-1 overflow-y-auto px-3.5 sm:px-8 py-4 sm:py-7">
        {activeView.type === "library" ? (
          <div className="space-y-4 sm:space-y-6 pb-6">
            <div className="flex items-center justify-between gap-2.5">
              <div className="min-w-0">
                <p className="text-[10px] sm:text-[11px] uppercase tracking-[0.12em] font-semibold text-[#FB7185] flex items-center gap-1 whitespace-nowrap">
                  <Library className="w-3 h-3 sm:w-3.5 sm:h-3.5 shrink-0" />
                  <span className="sm:hidden">Nuvem</span>
                  <span className="hidden sm:inline">Sincronizada na Nuvem</span>
                </p>
                <h1 className="text-xl sm:text-3xl font-bold tracking-[-0.03em] text-[#F5F5F7] mt-0.5 truncate">
                  Sua Biblioteca
                </h1>
              </div>

              {onOpenNewPlaylist && (
                <button
                  type="button"
                  onClick={onOpenNewPlaylist}
                  className="inline-flex items-center gap-1 px-3 sm:px-3.5 py-1.5 sm:py-2 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-[11px] sm:text-xs font-semibold text-white shadow-[0_6px_18px_rgba(225,29,72,0.3)] active:scale-95 transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
                  Nova Playlist
                </button>
              )}
            </div>

            {/* Músicas Curtidas Featured Card */}
            <div
              onClick={() => onNavigate({ type: "liked" })}
              className="p-3 sm:p-5 rounded-[18px] sm:rounded-[22px] bg-gradient-to-br from-[#E11D48]/28 via-[#7F1D1D]/24 to-[#141418] ring-1 ring-[#E11D48]/30 flex items-center justify-between gap-3 cursor-pointer active:scale-[0.99] transition-transform"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="w-11 h-11 sm:w-14 sm:h-14 rounded-[12px] sm:rounded-[14px] bg-gradient-to-br from-[#E11D48] to-[#7F1D1D] flex items-center justify-center shrink-0 shadow-lg ring-1 ring-white/15">
                  <Heart className="w-5 h-5 sm:w-6 sm:h-6 text-white fill-white" />
                </div>
                <div className="min-w-0">
                  <p className="text-[14.5px] sm:text-base font-bold text-[#F5F5F7] truncate">
                    Músicas Curtidas
                  </p>
                  <p className="text-[11px] sm:text-xs text-[#F5F5F7]/70 mt-0.5 truncate">
                    {likedTracks.length} faixas · Desktop & Mobile
                  </p>
                </div>
              </div>

              {likedTracks.length > 0 && (
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    playListSequential(likedTracks, "Músicas Curtidas");
                  }}
                  aria-label="Reproduzir Músicas Curtidas"
                  className="w-9 h-9 sm:w-10 sm:h-10 rounded-full bg-[#E11D48] text-white flex items-center justify-center shadow-md shrink-0"
                >
                  <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current ml-0.5" />
                </button>
              )}
            </div>

            {/* Playlists List */}
            <div className="space-y-2">
              <p className="text-[11px] font-semibold uppercase tracking-[0.12em] text-[#8A8A93] px-1">
                Playlists ({playlists.length})
              </p>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {playlists.map((pl) => (
                  <div
                    key={pl.id}
                    onClick={() => onNavigate({ type: "playlist", id: pl.id })}
                    className="p-2.5 sm:p-3 rounded-[15px] sm:rounded-[18px] bg-white/[0.04] hover:bg-white/[0.07] ring-1 ring-white/[0.08] flex items-center justify-between gap-2.5 cursor-pointer active:scale-[0.99] transition-all"
                  >
                    <div className="flex items-center gap-2.5 sm:gap-3 min-w-0">
                      <img
                        src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                        alt={pl.name}
                        className="w-11 h-11 sm:w-13 sm:h-13 rounded-[10px] sm:rounded-[12px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.1]"
                      />
                      <div className="min-w-0">
                        <p className="text-[13.5px] sm:text-[14.5px] font-bold text-[#F5F5F7] truncate">
                          {pl.name}
                        </p>
                        <div className="flex items-center gap-1.5 mt-0.5 flex-wrap">
                          <span className="text-[11px] sm:text-xs text-[#8A8A93] whitespace-nowrap">
                            {pl.tracks.length} faixas
                          </span>
                          {pl.branches &&
                            pl.branches.map((br) => (
                              <span
                                key={br.id}
                                className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded-full bg-[#E11D48]/15 ring-1 ring-[#E11D48]/35 text-[9.5px] sm:text-[10px] font-semibold text-[#FB7185]"
                              >
                                <GitBranch className="w-2.5 h-2.5" />
                                {br.name}
                              </span>
                            ))}
                        </div>
                      </div>
                    </div>

                    {pl.tracks.length > 0 && (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          playListSequential(pl.tracks, pl.name);
                        }}
                        aria-label={`Reproduzir ${pl.name}`}
                        className="w-8 h-8 sm:w-9 sm:h-9 rounded-full bg-white/[0.08] hover:bg-[#E11D48] text-[#F5F5F7] flex items-center justify-center shrink-0 transition-colors"
                      >
                        <Play className="w-3.5 h-3.5 sm:w-4 sm:h-4 fill-current ml-0.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : activeView.type === "mental" ? (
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
                  <span className="text-sm">
                    Sincronizando faixas, videoclipes e capas 1:1...
                  </span>
                </div>
              ) : searchResults.length === 0 ? (
                <p className="text-sm text-[#8A8A93]">
                  Pesquise qualquer música, anime ou artista acima.
                </p>
              ) : (
                <div className="divide-y divide-white/[0.04]">
                  {searchResults.map((t, i) =>
                    renderTrackRow(t, searchResults, i, "Busca")
                  )}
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
                  {likedTracks.length} faixas com letra e videoclipe integrados
                </p>

                {likedTracks.length > 0 && (
                  <div className="mt-4 flex flex-wrap items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() =>
                        playListSequential(likedTracks, "Músicas Curtidas")
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-[#E11D48] hover:bg-[#BE123C] text-xs font-semibold text-white shadow-[0_8px_24px_rgba(225,29,72,0.35)] transition-all active:scale-95 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      Reproduzir ({likedTracks.length})
                    </button>
                    <button
                      type="button"
                      onClick={() =>
                        playListShuffled(likedTracks, "Músicas Curtidas")
                      }
                      className="inline-flex items-center gap-2 px-5 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] ring-1 ring-white/[0.13] hover:ring-[#E11D48]/55 text-xs font-semibold text-[#F5F5F7] transition-all active:scale-95 cursor-pointer"
                    >
                      <Shuffle className="w-3.5 h-3.5 text-[#FB7185]" />
                      Aleatório
                    </button>
                  </div>
                )}
              </div>
            </div>
            <div className="divide-y divide-white/[0.04]">
              {likedTracks.map((t, i) =>
                renderTrackRow(t, likedTracks, i, "Músicas Curtidas")
              )}
            </div>
          </div>
        ) : activeView.type === "playlist" ? (
          (() => {
            const pl = playlists.find((p) => p.id === activeView.id);
            if (!pl)
              return <p className="text-[#8A8A93]">Playlist não encontrada.</p>;
            return renderPlaylistView(pl);
          })()
        ) : (
          /* EDITORIAL HOME VIEW */
          <div className="space-y-11 pb-6">
            <motion.section
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
              onContextMenu={(e) => {
                if (spotlightTrack) {
                  openTrackContextMenu(e, spotlightTrack, {
                    list: tracks,
                    sourceName: "Catálogo",
                  });
                }
              }}
              className="relative rounded-[22px] sm:rounded-[26px] overflow-hidden ring-1 ring-white/[0.09] shadow-[0_24px_70px_rgba(0,0,0,0.65)] sm:min-h-[260px]"
            >
              <div className="absolute inset-0">
                <InteractiveWaveCanvas />
              </div>

              <div className="relative z-10 p-4 sm:p-8 lg:p-9 flex flex-col sm:flex-row sm:items-center gap-3.5 sm:gap-7">
                <div className="flex items-center gap-3.5 sm:contents">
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
                      className="w-20 h-20 sm:w-44 sm:h-44 rounded-[14px] sm:rounded-[18px] shrink-0 cursor-pointer"
                    />
                  )}

                  <div className="min-w-0 flex-1 space-y-1 sm:space-y-2.5">
                    <div className="inline-flex items-center gap-1.5 px-2 py-0.5 sm:px-2.5 sm:py-1 rounded-full bg-white/[0.07] backdrop-blur-md ring-1 ring-white/[0.1] text-[9.5px] sm:text-[11px] font-semibold uppercase tracking-[0.11em] text-[#FB7185] whitespace-nowrap">
                      <span>Spotlight • Em Sincronia</span>
                    </div>

                    <h1 className="text-lg sm:text-3xl lg:text-[34px] font-bold tracking-[-0.03em] text-[#F5F5F7] leading-[1.15] max-w-2xl line-clamp-2">
                      {spotlightTrack
                        ? spotlightTrack.title
                        : "Seu som em sincronia perfeita."}
                    </h1>

                    <p className="text-[12.5px] sm:text-[15px] font-medium text-[#F5F5F7]/70 truncate">
                      {spotlightTrack
                        ? `${spotlightTrack.artist}${
                            spotlightTrack.album ? ` — ${spotlightTrack.album}` : ""
                          }`
                        : "Música, letras completas e videoclipes no mesmo palco."}
                    </p>

                    {lyricsSnippet && (
                      <p className="hidden sm:block text-[13px] italic text-white/55 line-clamp-2 max-w-xl pt-0.5 leading-snug">
                        “{lyricsSnippet}”
                      </p>
                    )}

                    {spotlightTrack && (
                      <div className="hidden sm:flex pt-2 flex-wrap items-center gap-2.5">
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
                          onClick={() =>
                            openTrackInMode(spotlightTrack, tracks, "video")
                          }
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-xl ring-1 ring-white/[0.12] text-[13px] font-semibold text-[#F5F5F7] transition-all cursor-pointer"
                        >
                          <PlaySquare className="w-4 h-4 text-[#FB7185]" />
                          Videoclipe
                        </button>

                        <button
                          onClick={() =>
                            openTrackInMode(spotlightTrack, tracks, "lyrics")
                          }
                          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-full bg-white/[0.08] hover:bg-white/[0.14] backdrop-blur-xl ring-1 ring-white/[0.12] text-[13px] font-semibold text-[#F5F5F7] transition-all cursor-pointer"
                        >
                          <Mic2 className="w-4 h-4 text-[#FB7185]" />
                          Letra
                        </button>
                      </div>
                    )}
                  </div>
                </div>

                {/* Mobile-only wrapped lyric quote + compact single-row action buttons */}
                {lyricsSnippet && (
                  <p className="sm:hidden text-[11.5px] italic text-white/60 leading-snug line-clamp-2 break-words">
                    “{lyricsSnippet}”
                  </p>
                )}

                {spotlightTrack && (
                  <div className="flex sm:hidden items-center gap-2">
                    <button
                      onClick={() =>
                        currentTrack?.id === spotlightTrack.id
                          ? togglePlay()
                          : playTrack(spotlightTrack, tracks)
                      }
                      className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-full bg-[#E11D48] text-[12px] font-semibold text-white shadow-[0_6px_18px_rgba(225,29,72,0.35)] active:scale-95 whitespace-nowrap cursor-pointer"
                    >
                      {currentTrack?.id === spotlightTrack.id && isPlaying ? (
                        <>
                          <Pause className="w-3.5 h-3.5 fill-current" />
                          Pausar
                        </>
                      ) : (
                        <>
                          <Play className="w-3.5 h-3.5 fill-current" />
                          Ouvir
                        </>
                      )}
                    </button>

                    <button
                      onClick={() =>
                        openTrackInMode(spotlightTrack, tracks, "video")
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] ring-1 ring-white/[0.12] text-[11.5px] font-semibold text-[#F5F5F7] whitespace-nowrap cursor-pointer"
                    >
                      <PlaySquare className="w-3.5 h-3.5 text-[#FB7185]" />
                      Clipe
                    </button>

                    <button
                      onClick={() =>
                        openTrackInMode(spotlightTrack, tracks, "lyrics")
                      }
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/[0.08] ring-1 ring-white/[0.12] text-[11.5px] font-semibold text-[#F5F5F7] whitespace-nowrap cursor-pointer"
                    >
                      <Mic2 className="w-3.5 h-3.5 text-[#FB7185]" />
                      Letra
                    </button>
                  </div>
                )}
              </div>
            </motion.section>

            {/* Most-Played Shelf: 3D Album Art Tiles */}
            <section>
              <div className="flex items-baseline justify-between mb-4">
                <div>
                  <p className="text-[11px] uppercase tracking-[0.14em] font-semibold text-[#8A8A93]">
                    Mais Ouvidos por Você
                  </p>
                  <h2 className="text-[21px] font-bold tracking-[-0.025em] text-[#F5F5F7] mt-0.5">
                    Álbuns & Singles em Destaque
                  </h2>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
                {featuredTracks.map((t) => {
                  const active = currentTrack?.id === t.id;
                  return (
                    <div
                      key={t.id}
                      onClick={() => playTrack(t, featuredTracks)}
                      onContextMenu={(e) =>
                        openTrackContextMenu(e, t, {
                          list: featuredTracks,
                          sourceName: "Mais Ouvidos",
                        })
                      }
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
                        <p className="text-[12px] text-[#8A8A93] truncate mt-0.5">
                          {t.artist}
                        </p>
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
