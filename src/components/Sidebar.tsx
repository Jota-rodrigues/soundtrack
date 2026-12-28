"use client";

import React from "react";
import { BarChart3, Brain, GitBranch, Heart, Home, Library, Plus, Search } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import { SoundtrackLogo } from "./SoundtrackLogo";

export type AppView =
  | { type: "home" }
  | { type: "search" }
  | { type: "library" }
  | { type: "stats" }
  | { type: "mental" }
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

  const navItems: Array<{
    key: AppView["type"];
    label: string;
    icon: React.ComponentType<{ className?: string }>;
    view: AppView;
  }> = [
    { key: "home", label: "Início", icon: Home, view: { type: "home" } },
    { key: "search", label: "Buscar", icon: Search, view: { type: "search" } },
    { key: "stats", label: "Estatísticas", icon: BarChart3, view: { type: "stats" } },
    { key: "mental", label: "Espaço Mental", icon: Brain, view: { type: "mental" } },
  ];

  return (
    <aside className="hidden md:flex flex-col w-[248px] gap-2.5 shrink-0">
      {/* Brand & Primary Navigation */}
      <div className="bg-[#141418]/80 backdrop-blur-xl rounded-[24px] ring-1 ring-white/[0.08] p-3.5 space-y-1">
        <div className="px-2.5 pt-1.5 pb-3">
          <SoundtrackLogo size={29} />
        </div>

        {navItems.map((item) => {
          const Icon = item.icon;
          const active = activeView.type === item.key;
          return (
            <button
              key={item.key}
              onClick={() => go(item.view)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-[14px] text-[14px] font-semibold tracking-[-0.01em] transition-all cursor-pointer ${
                active
                  ? "bg-white/[0.08] text-[#F5F5F7] shadow-[inset_0_1px_0_0_rgba(255,255,255,0.08)]"
                  : "text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.04]"
              }`}
            >
              <Icon className={`w-[18px] h-[18px] ${active ? "text-[#E11D48]" : ""}`} />
              {item.label}
            </button>
          );
        })}
      </div>

      {/* Library & Playlists */}
      <div className="flex-1 bg-[#141418]/80 backdrop-blur-xl rounded-[24px] ring-1 ring-white/[0.08] p-3.5 flex flex-col min-h-0">
        <div className="flex items-center justify-between px-2.5 mb-3">
          <div className="flex items-center gap-2 text-[12px] uppercase tracking-[0.1em] font-semibold text-[#8A8A93]">
            <Library className="w-3.5 h-3.5" />
            Biblioteca
          </div>
          <button
            onClick={onOpenNewPlaylist}
            title="Criar ou importar playlist"
            className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-colors cursor-pointer"
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-1 pr-1">
          <button
            onClick={() => go({ type: "liked" })}
            className={`w-full flex items-center gap-3 p-2 rounded-[14px] text-left transition-all cursor-pointer ${
              activeView.type === "liked"
                ? "bg-white/[0.08] ring-1 ring-white/[0.07]"
                : "hover:bg-white/[0.04]"
            }`}
          >
            <div className="w-11 h-11 rounded-[10px] bg-gradient-to-br from-[#E11D48] to-[#7F1D1D] flex items-center justify-center shrink-0 shadow-sm">
              <Heart className="w-[18px] h-[18px] text-white fill-white" />
            </div>
            <div className="min-w-0">
              <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5F5F7] truncate">
                Músicas Curtidas
              </p>
              <p className="text-[12px] text-[#8A8A93]">{likedCount} faixas</p>
            </div>
          </button>

          {playlists.map((pl) => {
            const active = activeView.type === "playlist" && activeView.id === pl.id;
            return (
              <button
                key={pl.id}
                onClick={() => go({ type: "playlist", id: pl.id })}
                className={`w-full flex items-center gap-3 p-2 rounded-[14px] text-left transition-all cursor-pointer ${
                  active
                    ? "bg-white/[0.08] ring-1 ring-white/[0.07]"
                    : "hover:bg-white/[0.04]"
                }`}
              >
                <img
                  src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                  alt={pl.name}
                  className="w-11 h-11 rounded-[10px] object-cover aspect-square shrink-0 bg-[#0A0A0C] ring-1 ring-white/[0.08]"
                />
                <div className="min-w-0 flex-1">
                  <p className="text-[14px] font-semibold tracking-[-0.01em] text-[#F5F5F7] truncate">
                    {pl.name}
                  </p>
                  <p className="text-[12px] text-[#8A8A93] truncate flex items-center gap-1.5">
                    <span>{pl.tracks.length} faixas</span>
                    {pl.branches && pl.branches.length > 0 && (
                      <span className="inline-flex items-center gap-0.5 text-[11px] font-semibold text-[#FB7185]">
                        • <GitBranch className="w-3 h-3" /> {pl.branches.length}
                      </span>
                    )}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}
