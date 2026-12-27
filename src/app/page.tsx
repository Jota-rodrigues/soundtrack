"use client";

import React, { useState } from "react";
import { BarChart3, Brain, Home, Search } from "lucide-react";
import { CustomCursor } from "@/components/CustomCursor";
import { DesktopTitleBar } from "@/components/DesktopTitleBar";
import { MainWorkspace } from "@/components/MainWorkspace";
import { NewPlaylistModal } from "@/components/NewPlaylistModal";
import { NowPlayingStage } from "@/components/NowPlayingStage";
import { PlayerBar } from "@/components/PlayerBar";
import { QueuePanel } from "@/components/QueuePanel";
import { Sidebar, type AppView } from "@/components/Sidebar";
import { TrackContextMenu } from "@/components/TrackContextMenu";
import { PlayerProvider, usePlayer } from "@/context/PlayerContext";

function SoundTrackShell() {
  const { setIsNowPlayingOpen } = usePlayer();
  const [activeView, setActiveView] = useState<AppView>({ type: "home" });
  const [newPlaylistOpen, setNewPlaylistOpen] = useState(false);

  const mobileNav = (view: AppView) => {
    setIsNowPlayingOpen(false);
    setActiveView(view);
  };

  return (
    <div className="h-screen w-screen flex flex-col bg-[#0A0A0C] text-[#F5F5F7] overflow-hidden">
      <CustomCursor />
      <DesktopTitleBar />

      {/* Main 3-Column Spotify-familiar Layout with Apple squircle spacing */}
      <div className="flex-1 flex gap-2.5 px-2.5 pt-2.5 pb-1.5 min-h-0 relative">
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

      {/* Mobile navigation bar */}
      <nav className="flex md:hidden items-center justify-around py-2 mx-2.5 mb-1 rounded-[16px] bg-[#141418]/85 backdrop-blur-xl ring-1 ring-white/[0.08] text-[11px] font-medium">
        <button
          onClick={() => mobileNav({ type: "home" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "home" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Home className="w-[18px] h-[18px]" />
          Início
        </button>
        <button
          onClick={() => mobileNav({ type: "search" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "search" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Search className="w-[18px] h-[18px]" />
          Buscar
        </button>
        <button
          onClick={() => mobileNav({ type: "stats" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "stats" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <BarChart3 className="w-[18px] h-[18px]" />
          Stats
        </button>
        <button
          onClick={() => mobileNav({ type: "mental" })}
          className={`flex flex-col items-center gap-0.5 ${
            activeView.type === "mental" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Brain className="w-[18px] h-[18px]" />
          Ideias
        </button>
      </nav>

      <PlayerBar />

      <NewPlaylistModal
        open={newPlaylistOpen}
        onClose={() => setNewPlaylistOpen(false)}
      />

      <TrackContextMenu />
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
