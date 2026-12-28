"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import {
  Check,
  ChevronRight,
  FolderPlus,
  GitBranch,
  Heart,
  ListPlus,
  ListStart,
  Mic2,
  Play,
  PlaySquare,
  Plus,
  Trash2,
} from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";

export function TrackContextMenu() {
  const {
    tracks,
    playlists,
    currentTrack,
    contextMenuState,
    closeTrackContextMenu,
    playTrack,
    playNext,
    addToQueue,
    toggleLike,
    addTrackToPlaylist,
    removeTrackFromPlaylist,
    createQuickPlaylistWithTrack,
    updateBranch,
    removeFromQueue,
    setStageMode,
    setIsNowPlayingOpen,
    toastMessage,
  } = usePlayer();

  const menuRef = useRef<HTMLDivElement | null>(null);
  const [pos, setPos] = useState<{
    x: number;
    y: number;
    flipSubmenuLeft: boolean;
    isMobileSheet: boolean;
  }>({
    x: 0,
    y: 0,
    flipSubmenuLeft: false,
    isMobileSheet: false,
  });
  const [submenuOpen, setSubmenuOpen] = useState(false);
  const [creatingPlaylist, setCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState("");

  useEffect(() => {
    setSubmenuOpen(false);
    setCreatingPlaylist(false);
    setNewPlaylistName("");
  }, [contextMenuState?.track.id, contextMenuState?.x, contextMenuState?.y]);

  useLayoutEffect(() => {
    if (!contextMenuState) return;
    const menuWidth = 264;
    const submenuWidth = 240;
    const estimatedHeight = 360;
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    if (vw < 640) {
      setPos({ x: 12, y: 12, flipSubmenuLeft: false, isMobileSheet: true });
      return;
    }

    const actualHeight = menuRef.current?.offsetHeight || estimatedHeight;

    let x = contextMenuState.x;
    let y = contextMenuState.y;

    if (x + menuWidth + 12 > vw) {
      x = Math.max(12, vw - menuWidth - 12);
    }
    if (y + actualHeight + 16 > vh) {
      y = Math.max(12, vh - actualHeight - 16);
    }

    const flipSubmenuLeft = x + menuWidth + submenuWidth + 20 > vw;
    setPos({ x, y, flipSubmenuLeft, isMobileSheet: false });
  }, [contextMenuState]);

  useEffect(() => {
    if (!contextMenuState) return;

    const onPointerDown = (e: PointerEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        closeTrackContextMenu();
      }
    };
    const onResize = () => closeTrackContextMenu();
    const onScroll = (e: Event) => {
      if (menuRef.current && menuRef.current.contains(e.target as Node)) {
        return;
      }
      closeTrackContextMenu();
    };

    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);

    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
    };
  }, [contextMenuState, closeTrackContextMenu]);

  // Resolve freshest liked state from global tracks array
  const liveTrack = contextMenuState
    ? tracks.find((t) => t.id === contextMenuState.track.id) ??
      (currentTrack?.id === contextMenuState.track.id
        ? currentTrack
        : contextMenuState.track)
    : null;

  const meta = contextMenuState?.meta;

  const handleQuickCreatePlaylist = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!liveTrack || !newPlaylistName.trim()) return;
    await createQuickPlaylistWithTrack(newPlaylistName, liveTrack);
    closeTrackContextMenu();
  };

  return (
    <>
      {/* Global Context Menu (Desktop Popover / Mobile Touch Action Sheet) */}
      <AnimatePresence>
        {contextMenuState && liveTrack && (
          <>
            {pos.isMobileSheet && (
              <motion.div
                key="track-context-backdrop"
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                onClick={closeTrackContextMenu}
                className="fixed inset-0 z-[89] bg-black/60 backdrop-blur-[2px]"
              />
            )}
            <motion.div
              ref={menuRef}
              key="track-context-menu"
              initial={
                pos.isMobileSheet
                  ? { opacity: 0, y: 36 }
                  : { opacity: 0, scale: 0.95, y: -4 }
              }
              animate={
                pos.isMobileSheet
                  ? { opacity: 1, y: 0 }
                  : { opacity: 1, scale: 1, y: 0 }
              }
              exit={
                pos.isMobileSheet
                  ? { opacity: 0, y: 36 }
                  : { opacity: 0, scale: 0.96, y: -4 }
              }
              transition={{ duration: 0.16, ease: [0.22, 1, 0.36, 1] }}
              onContextMenu={(e) => e.preventDefault()}
              style={pos.isMobileSheet ? undefined : { left: pos.x, top: pos.y }}
              className={
                pos.isMobileSheet
                  ? "fixed z-[90] left-3 right-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] max-h-[80dvh] overflow-y-auto rounded-[22px] bg-[#16161C]/98 backdrop-blur-2xl ring-1 ring-white/[0.15] shadow-[0_24px_70px_rgba(0,0,0,0.92)] p-2 text-[#F5F5F7] select-none"
                  : "fixed z-[90] w-[264px] rounded-[18px] bg-[#141418]/96 backdrop-blur-2xl ring-1 ring-white/[0.13] shadow-[0_24px_70px_rgba(0,0,0,0.88)] p-1.5 text-[#F5F5F7] select-none"
              }
            >
            {/* Track Preview Header */}
            <div className="flex items-center gap-2.5 px-2.5 py-2 mb-1 border-b border-white/[0.07]">
              <img
                src={liveTrack.coverUrl}
                alt={liveTrack.title}
                className="w-9 h-9 rounded-[8px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.1]"
              />
              <div className="min-w-0 flex-1">
                <p className="text-[12.5px] font-bold text-[#F5F5F7] truncate leading-tight">
                  {liveTrack.title}
                </p>
                <p className="text-[11px] text-[#8A8A93] truncate mt-0.5">
                  {liveTrack.artist}
                </p>
              </div>
            </div>

            {/* 1. Adicionar a uma playlist (Submenu) */}
            <div
              className="relative"
              onMouseEnter={() => {
                if (!pos.isMobileSheet) setSubmenuOpen(true);
              }}
              onMouseLeave={() => {
                if (!pos.isMobileSheet && !creatingPlaylist) setSubmenuOpen(false);
              }}
            >
              <button
                type="button"
                onClick={() => setSubmenuOpen((v) => !v)}
                className={`w-full flex items-center justify-between gap-2.5 px-3 py-2 rounded-[11px] text-[13px] font-medium transition-colors cursor-pointer ${
                  submenuOpen
                    ? "bg-white/[0.09] text-white"
                    : "text-[#F5F5F7]/90 hover:bg-white/[0.07] hover:text-white"
                }`}
              >
                <span className="flex items-center gap-2.5 min-w-0">
                  <FolderPlus className="w-4 h-4 text-[#FB7185] shrink-0" />
                  <span className="truncate">Adicionar a uma playlist</span>
                </span>
                <ChevronRight className="w-3.5 h-3.5 text-[#8A8A93] shrink-0" />
              </button>

              <AnimatePresence>
                {submenuOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: pos.isMobileSheet ? -4 : 0 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    transition={{ duration: 0.12 }}
                    className={
                      pos.isMobileSheet
                        ? "mt-1 mb-1.5 w-full max-h-[220px] overflow-y-auto rounded-[14px] bg-[#0E0E12] ring-1 ring-white/[0.1] p-1.5"
                        : `absolute top-0 ${
                            pos.flipSubmenuLeft ? "right-full mr-1.5" : "left-full ml-1.5"
                          } w-[238px] max-h-[310px] overflow-y-auto rounded-[16px] bg-[#141418]/98 backdrop-blur-2xl ring-1 ring-white/[0.13] shadow-[0_24px_70px_rgba(0,0,0,0.9)] p-1.5 z-[95]`
                    }
                  >
                    {!creatingPlaylist ? (
                      <button
                        type="button"
                        onClick={() => setCreatingPlaylist(true)}
                        className="w-full flex items-center gap-2 px-2.5 py-2 rounded-[10px] text-[12px] font-semibold text-[#FB7185] hover:bg-[#E11D48]/15 transition-colors cursor-pointer mb-1 border-b border-white/[0.06]"
                      >
                        <Plus className="w-3.5 h-3.5 shrink-0" />
                        Nova playlist com esta faixa
                      </button>
                    ) : (
                      <form
                        onSubmit={handleQuickCreatePlaylist}
                        className="p-1.5 mb-1 border-b border-white/[0.07] space-y-1.5"
                      >
                        <input
                          type="text"
                          autoFocus
                          value={newPlaylistName}
                          onChange={(e) => setNewPlaylistName(e.target.value)}
                          placeholder="Nome da playlist..."
                          className="w-full px-2.5 py-1.5 rounded-[8px] bg-[#0A0A0C] ring-1 ring-white/[0.12] focus:ring-[#E11D48] text-xs text-[#F5F5F7] focus:outline-none"
                        />
                        <div className="flex justify-end gap-1">
                          <button
                            type="button"
                            onClick={() => setCreatingPlaylist(false)}
                            className="px-2 py-1 rounded text-[11px] text-[#8A8A93] hover:text-white cursor-pointer"
                          >
                            Cancelar
                          </button>
                          <button
                            type="submit"
                            className="px-2.5 py-1 rounded-[7px] text-[11px] font-semibold bg-[#E11D48] text-white cursor-pointer"
                          >
                            Criar
                          </button>
                        </div>
                      </form>
                    )}

                    {playlists.length === 0 ? (
                      <p className="text-[11.5px] text-[#8A8A93] px-2.5 py-2">
                        Nenhuma playlist criada.
                      </p>
                    ) : (
                      <div className="space-y-0.5">
                        {playlists.map((pl) => {
                          const alreadyInPlaylist = pl.tracks.some(
                            (t) => t.id === liveTrack.id
                          );
                          return (
                            <div key={pl.id}>
                              <button
                                type="button"
                                onClick={async () => {
                                  await addTrackToPlaylist(pl.id, liveTrack);
                                  closeTrackContextMenu();
                                }}
                                className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-[10px] text-[12.5px] font-medium text-[#F5F5F7] hover:bg-[#E11D48] hover:text-white transition-colors cursor-pointer"
                              >
                                <span className="flex items-center gap-2 min-w-0">
                                  <img
                                    src={pl.coverUrl || "/assets/logos/app-icon.jpg"}
                                    alt={pl.name}
                                    className="w-6 h-6 rounded-[6px] object-cover shrink-0 ring-1 ring-white/10"
                                  />
                                  <span className="truncate">{pl.name}</span>
                                </span>
                                {alreadyInPlaylist && (
                                  <Check className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                                )}
                              </button>

                              {/* Quick sub-items for branches of this playlist */}
                              {pl.branches && pl.branches.length > 0 && (
                                <div className="pl-5 pr-1 py-0.5 space-y-0.5">
                                  {pl.branches.map((br) => {
                                    const inBranch = br.trackIds.includes(liveTrack.id);
                                    return (
                                      <button
                                        key={br.id}
                                        type="button"
                                        onClick={async () => {
                                          await addTrackToPlaylist(pl.id, liveTrack, br.id);
                                          closeTrackContextMenu();
                                        }}
                                        className="w-full flex items-center justify-between gap-1.5 px-2 py-1 rounded-[8px] text-[11.5px] text-[#8A8A93] hover:text-white hover:bg-white/[0.09] transition-colors cursor-pointer"
                                      >
                                        <span className="flex items-center gap-1.5 min-w-0">
                                          <GitBranch className="w-3 h-3 text-[#FB7185] shrink-0" />
                                          <span className="truncate">{br.name}</span>
                                        </span>
                                        {inBranch && (
                                          <Check className="w-3 h-3 text-emerald-400 shrink-0" />
                                        )}
                                      </button>
                                    );
                                  })}
                                </div>
                              )}
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>

            {/* 2. Tocar a seguir */}
            <button
              type="button"
              onClick={() => {
                playNext(liveTrack);
                closeTrackContextMenu();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[13px] font-medium text-[#F5F5F7]/90 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <ListStart className="w-4 h-4 text-[#FB7185] shrink-0" />
              <span>Tocar a seguir</span>
            </button>

            {/* 3. Adicionar à fila */}
            <button
              type="button"
              onClick={() => {
                addToQueue(liveTrack);
                closeTrackContextMenu();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[13px] font-medium text-[#F5F5F7]/90 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <ListPlus className="w-4 h-4 text-[#8A8A93] shrink-0" />
              <span>Adicionar à fila</span>
            </button>

            {/* 4. Adicionar às Músicas Curtidas / Remover */}
            <button
              type="button"
              onClick={async () => {
                closeTrackContextMenu();
                await toggleLike(liveTrack.id);
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[13px] font-medium text-[#F5F5F7]/90 hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <Heart
                className={`w-4 h-4 shrink-0 ${
                  liveTrack.isLiked
                    ? "fill-[#E11D48] text-[#E11D48]"
                    : "text-[#8A8A93]"
                }`}
              />
              <span className="truncate">
                {liveTrack.isLiked
                  ? "Remover das Músicas Curtidas"
                  : "Adicionar às Músicas Curtidas"}
              </span>
            </button>

            <div className="my-1 border-t border-white/[0.07]" />

            {/* Helpful Stage / Playback actions */}
            <button
              type="button"
              onClick={() => {
                playTrack(liveTrack, meta?.list, false, meta?.sourceName);
                closeTrackContextMenu();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-[#8A8A93] hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5 fill-current shrink-0" />
              <span>Reproduzir agora</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentTrack?.id !== liveTrack.id) {
                  playTrack(liveTrack, meta?.list, true, meta?.sourceName);
                } else {
                  setIsNowPlayingOpen(true);
                }
                setStageMode("video");
                closeTrackContextMenu();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-[#8A8A93] hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <PlaySquare className="w-3.5 h-3.5 shrink-0" />
              <span>Abrir videoclipe no palco</span>
            </button>

            <button
              type="button"
              onClick={() => {
                if (currentTrack?.id !== liveTrack.id) {
                  playTrack(liveTrack, meta?.list, true, meta?.sourceName);
                } else {
                  setIsNowPlayingOpen(true);
                }
                setStageMode("lyrics");
                closeTrackContextMenu();
              }}
              className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-[#8A8A93] hover:bg-white/[0.07] hover:text-white transition-colors cursor-pointer"
            >
              <Mic2 className="w-3.5 h-3.5 shrink-0" />
              <span>Ver letra completa</span>
            </button>

            {/* Contextual removals (Branch / Playlist / Queue) */}
            {(meta?.branchId || meta?.playlistId || meta?.queueEntryUid) && (
              <>
                <div className="my-1 border-t border-white/[0.07]" />
                {meta.playlistId && meta.branchId && (
                  <button
                    type="button"
                    onClick={async () => {
                      const pid = meta.playlistId!;
                      const bid = meta.branchId!;
                      closeTrackContextMenu();
                      await updateBranch(pid, bid, {
                        toggleTrackId: liveTrack.id,
                        included: false,
                      });
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-amber-300/90 hover:bg-amber-500/15 hover:text-amber-200 transition-colors cursor-pointer"
                  >
                    <GitBranch className="w-3.5 h-3.5 shrink-0" />
                    <span>Ocultar desta ramificação</span>
                  </button>
                )}

                {meta.playlistId && (
                  <button
                    type="button"
                    onClick={async () => {
                      const pid = meta.playlistId!;
                      closeTrackContextMenu();
                      await removeTrackFromPlaylist(pid, liveTrack.id);
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-[#FB7185] hover:bg-[#E11D48]/15 hover:text-[#FB7185] transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Remover desta playlist</span>
                  </button>
                )}

                {meta.queueEntryUid && (
                  <button
                    type="button"
                    onClick={() => {
                      removeFromQueue(meta.queueEntryUid!);
                      closeTrackContextMenu();
                    }}
                    className="w-full flex items-center gap-2.5 px-3 py-2 rounded-[11px] text-[12.5px] font-medium text-[#FB7185] hover:bg-[#E11D48]/15 transition-colors cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5 shrink-0" />
                    <span>Remover da fila</span>
                  </button>
                )}
              </>
            )}
            </motion.div>
          </>
        )}
      </AnimatePresence>

      {/* Subtle Floating Action Toast */}
      <AnimatePresence>
        {toastMessage && (
          <motion.div
            key="st-action-toast"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.18 }}
            className="fixed bottom-[98px] left-1/2 -translate-x-1/2 z-[85] px-4 py-2 rounded-full bg-[#1A1A20]/95 backdrop-blur-2xl ring-1 ring-[#E11D48]/40 shadow-[0_12px_36px_rgba(0,0,0,0.75)] flex items-center gap-2 pointer-events-none"
          >
            <span className="w-1.5 h-1.5 rounded-full bg-[#E11D48] shrink-0" />
            <span className="text-xs font-semibold text-[#F5F5F7] truncate max-w-[80vw]">
              {toastMessage}
            </span>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
