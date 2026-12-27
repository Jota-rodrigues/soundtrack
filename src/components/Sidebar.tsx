"use client";

import React from "react";
import { BarChart3, Heart, Home, Library, Plus, Search } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

export type AppView =
  | { type: "home" }
  | { type: "search" }
  | { type: "stats" }
  | { type: "liked" }
  | { type: "playlist"; id: string };

interface SidebarProps {
  activeView: AppView;
  onNavigate: (view: AppView) => void;
  onOpenNewPlaylist: () => void;
}

export function Sidebar({ activeView, onNavigate, onOpenNewPlaylist }: SidebarProps) {
  const { playlists, tracks, setIsNowPlayingOpen } = usePlayer();
  const likedCount = tracks.filter((t) => t.isLiked).length;

  const go = (view: AppView) => {
    setIsNowPlayingOpen(false);
    onNavigate(view);
  };

  return (
    <aside className="hidden md:flex flex-col w-[240px] gap-2 shrink-0">
      {/* Brand + Main Nav */}
      <div className="bg-[#1F1F24]/70 rounded-xl border border-white/5 p-3 space-y-1">
        <div className="flex items-center gap-2.5 px-2 py-2 mb-2">
          <img src="/assets/logos/logo-mark.svg" alt="SoundTrack" className="w-7 h-7" />
          <span className="text-lg font-bold tracking-tight text-white">Soundtrack</span>
        </div>

        <button
          onClick={() => go({ type: "home" })}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
            activeView.type === "home"
              ? "bg-[#FF4D4D]/15 text-[#FF4D4D]"
              : "text-white/70 hover:text-white hover:bg-white/5"
          }`}
        >
          <Home className="w-5 h-5" />
          Início
        </button>

        <button
          onClick={() => go({ type: "search" })}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
            activeView.type === "search"
              ? "bg-[#FF4D4D]/15 text-[#FF4D4D]"
              : "text-white/70 hover:text-white hover:bg-white/5"
          }`}
        >
          <Search className="w-5 h-5" />
          Buscar
        </button>

        <button
          onClick={() => go({ type: "stats" })}
          className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-sm font-semibold transition-colors ${
            activeView.type === "stats"
              ? "bg-[#FF4D4D]/15 text-[#FF4D4D]"
              : "text-white/70 hover:text-white hover:bg-white/5"
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          Estatísticas
        </button>
      </div>

      {/* Library & Playlists */}
      <div className="flex-1 bg-[#1F1F24]/70 rounded-xl border border-white/5 p-3 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-2 mb-3">
          <div className="flex items-center gap-2 text-sm font-semibold text-white/80">
            <Library className="w-4 h-4" />
            Sua Biblioteca
          </div>
          <button
            onClick={onOpenNewPlaylist}
            title="Criar ou importar playlist"
            className="p-1.5 rounded-full text-white/60 hover:text-white hover:bg-white/10 transition-colors"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          <button
            onClick={() => go({ type: "liked" })}
            className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${
              activeView.type === "liked" ? "bg-white/10" : "hover:bg-white/5"
            }`}
          >
            <div className="w-11 h-11 rounded-lg bg-gradient-to-br from-[#FF4D4D] to-[#D62828] flex items-center justify-center shrink-0">
              <Heart className="w-5 h-5 text-white fill-white" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-white truncate">Músicas Curtidas</p>
              <p className="text-xs text-[#6B7280]">{likedCount} faixas</p>
            </div>
          </button>

          {playlists.map((pl) => (
            <button
              key={pl.id}
              onClick={() => go({ type: "playlist", id: pl.id })}
              className={`w-full flex items-center gap-3 p-2 rounded-lg text-left transition-colors ${
                activeView.type === "playlist" && activeView.id === pl.id
                  ? "bg-white/10"
                  : "hover:bg-white/5"
              }`}
            >
              <img
                src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                alt={pl.name}
                className="w-11 h-11 rounded-lg object-cover shrink-0 bg-[#0E1116]"
              />
              <div className="min-w-0">
                <p className="text-sm font-semibold text-white truncate">{pl.name}</p>
                <p className="text-xs text-[#6B7280] truncate">
                  Playlist • {pl.tracks.length} faixas
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </aside>
  );
}
