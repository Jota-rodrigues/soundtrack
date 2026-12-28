"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { BarChart3, Brain, Home, Library, Search } from "lucide-react";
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

function isSameView(a: AppView, b: AppView): boolean {
  if (a.type !== b.type) return false;
  if (a.type === "playlist" && b.type === "playlist") return a.id === b.id;
  return true;
}

function SoundTrackShell() {
  const {
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    isQueueOpen,
    setIsQueueOpen,
    contextMenuState,
    closeTrackContextMenu,
  } = usePlayer();
  const [activeView, setActiveView] = useState<AppView>({ type: "home" });
  const [newPlaylistOpen, setNewPlaylistOpen] = useState(false);
  const viewHistoryRef = useRef<AppView[]>([]);

  const navigate = useCallback((nextView: AppView) => {
    setActiveView((prev) => {
      if (!isSameView(prev, nextView)) {
        viewHistoryRef.current = [...viewHistoryRef.current.slice(-20), prev];
      }
      return nextView;
    });
  }, []);

  const mobileNav = useCallback(
    (view: AppView) => {
      setIsNowPlayingOpen(false);
      navigate(view);
    },
    [setIsNowPlayingOpen, navigate]
  );

  // Keep Android native back-button handler in sync with in-app overlays & view stack
  const canGoBackInApp =
    Boolean(contextMenuState) ||
    newPlaylistOpen ||
    isQueueOpen ||
    isNowPlayingOpen ||
    viewHistoryRef.current.length > 0 ||
    activeView.type !== "home";

  useEffect(() => {
    try {
      window.SoundtrackAndroidNative?.setCanGoBack?.(canGoBackInApp);
    } catch {
      // ignore
    }
  }, [canGoBackInApp]);

  useEffect(() => {
    const onAndroidBack = () => {
      if (contextMenuState) {
        closeTrackContextMenu();
        return;
      }
      if (newPlaylistOpen) {
        setNewPlaylistOpen(false);
        return;
      }
      if (isQueueOpen) {
        setIsQueueOpen(false);
        return;
      }
      if (isNowPlayingOpen) {
        setIsNowPlayingOpen(false);
        return;
      }
      if (viewHistoryRef.current.length > 0) {
        const previous = viewHistoryRef.current[viewHistoryRef.current.length - 1];
        viewHistoryRef.current = viewHistoryRef.current.slice(0, -1);
        setActiveView(previous);
        return;
      }
      if (activeView.type !== "home") {
        setActiveView({ type: "home" });
      }
    };

    window.addEventListener("st-android-back", onAndroidBack);
    return () => window.removeEventListener("st-android-back", onAndroidBack);
  }, [
    contextMenuState,
    closeTrackContextMenu,
    newPlaylistOpen,
    isQueueOpen,
    setIsQueueOpen,
    isNowPlayingOpen,
    setIsNowPlayingOpen,
    activeView,
  ]);

  const isLibraryActive =
    activeView.type === "library" ||
    activeView.type === "liked" ||
    activeView.type === "playlist";

  return (
    <div className="h-[100dvh] w-screen flex flex-col bg-[#0A0A0C] text-[#F5F5F7] overflow-hidden pt-[env(safe-area-inset-top,0px)]">
      <CustomCursor />
      <DesktopTitleBar />

      {/* Main 3-Column Spotify-familiar Layout with Apple squircle spacing */}
      <div className="flex-1 flex gap-2.5 px-2 sm:px-2.5 pt-2 sm:pt-2.5 pb-1.5 min-h-0 relative">
        <Sidebar
          activeView={activeView}
          onNavigate={navigate}
          onOpenNewPlaylist={() => setNewPlaylistOpen(true)}
        />

        <div className="flex-1 flex min-w-0 relative">
          <MainWorkspace
            activeView={activeView}
            onNavigate={navigate}
            onOpenNewPlaylist={() => setNewPlaylistOpen(true)}
          />
          <NowPlayingStage />
        </div>

        <QueuePanel />
      </div>

      {/* Desktop Full PlayerBar & Mobile Floating Mini-Player */}
      <PlayerBar />

      {/* Mobile Touch Navigation Bar (5 tabs including Biblioteca) */}
      <nav className="flex md:hidden items-center justify-around py-2 mx-2 mb-[max(0.35rem,env(safe-area-inset-bottom))] rounded-[18px] bg-[#141418]/92 backdrop-blur-2xl ring-1 ring-white/[0.09] text-[10.5px] font-semibold shrink-0 z-40">
        <button
          onClick={() => mobileNav({ type: "home" })}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            activeView.type === "home" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Home className="w-[19px] h-[19px]" />
          Início
        </button>
        <button
          onClick={() => mobileNav({ type: "search" })}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            activeView.type === "search" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Search className="w-[19px] h-[19px]" />
          Buscar
        </button>
        <button
          onClick={() => mobileNav({ type: "library" })}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            isLibraryActive ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Library className="w-[19px] h-[19px]" />
          Biblioteca
        </button>
        <button
          onClick={() => mobileNav({ type: "stats" })}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            activeView.type === "stats" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <BarChart3 className="w-[19px] h-[19px]" />
          Stats
        </button>
        <button
          onClick={() => mobileNav({ type: "mental" })}
          className={`flex flex-col items-center gap-0.5 px-2.5 py-1 rounded-xl transition-colors ${
            activeView.type === "mental" ? "text-[#E11D48]" : "text-[#8A8A93]"
          }`}
        >
          <Brain className="w-[19px] h-[19px]" />
          Ideias
        </button>
      </nav>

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
