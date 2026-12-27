"use client";

import React, { useState } from "react";
import { BarChart3, Home, Search } from "lucide-react";
import { PlayerProvider, usePlayer } from "@/context/PlayerContext";
import { MainWorkspace } from "@/components/MainWorkspace";
import { NewPlaylistModal } from "@/components/NewPlaylistModal";
import { NowPlayingStage } from "@/components/NowPlayingStage";
import { PlayerBar } from "@/components/PlayerBar";
import { QueuePanel } from "@/components/QueuePanel";
import { Sidebar, type AppView } from "@/components/Sidebar";

function SoundTrackShell() {
  const { setIsNowPlayingOpen } = usePlayer();
  const [activeView, setActiveView] = useState<AppView>({ type: "home" });
  const [newPlaylistOpen, setNewPlaylistOpen] = useState(false);

  const mobileNav = (view: AppView) => {
    setIsNowPlayingOpen(false);
    setActiveView(view);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0E1116] text-white overflow-hidden">
      {/* Main 3-Column Spotify Layout */}
      <div className="flex-1 flex gap-2 p-2 min-h-0 relative">
        <Sidebar
          activeView={activeView}
          onNavigate={setActiveView}
          onOpenNewPlaylist={() => setNewPlaylistOpen(true)}
        />

        <div className="flex-1 flex min-w-0 relative">
          <MainWorkspace activeView={activeView} onNavigate={setActiveView} />
          <NowPlayingStage />
        </div>

        <QueuePanel />
      </div>

      {/* Mobile bottom nav */}
      <nav className="flex md:hidden items-center justify-around py-2 bg-[#0E1116] border-t border-white/10 text-xs">
        <button
          onClick={() => mobileNav({ type: "home" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "home" ? "text-[#FF4D4D]" : "text-white/60"
          }`}
        >
          <Home className="w-5 h-5" />
          Início
        </button>
        <button
          onClick={() => mobileNav({ type: "search" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "search" ? "text-[#FF4D4D]" : "text-white/60"
          }`}
        >
          <Search className="w-5 h-5" />
          Buscar
        </button>
        <button
          onClick={() => mobileNav({ type: "stats" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "stats" ? "text-[#FF4D4D]" : "text-white/60"
          }`}
        >
          <BarChart3 className="w-5 h-5" />
          Stats
        </button>
      </nav>

      <PlayerBar />

      <NewPlaylistModal
        open={newPlaylistOpen}
        onClose={() => setNewPlaylistOpen(false)}
      />
    </div>
  );
}

export default function HomePage() {
  return (
    <PlayerProvider>
      <SoundTrackShell />
    </PlayerProvider>
  );
}
