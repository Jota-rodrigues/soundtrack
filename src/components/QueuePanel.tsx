"use client";

import React, { useState } from "react";
import { AnimatePresence, motion, Reorder, useDragControls } from "framer-motion";
import { ChevronDown, ChevronUp, GripVertical, Trash2, X } from "lucide-react";
import { usePlayer } from "@/context/PlayerContext";
import type { QueueEntry } from "@/lib/types";

function ReorderableQueueRow({
  entry,
  isFirst,
  isLast,
  onPlay,
  onMoveUp,
  onMoveDown,
  onRemove,
  onContextMenu,
}: {
  entry: QueueEntry;
  isFirst: boolean;
  isLast: boolean;
  onPlay: () => void;
  onMoveUp: () => void;
  onMoveDown: () => void;
  onRemove: () => void;
  onContextMenu: (e: React.MouseEvent) => void;
}) {
  const controls = useDragControls();

  return (
    <Reorder.Item
      value={entry}
      id={entry.uid}
      dragListener={false}
      dragControls={controls}
      onContextMenu={onContextMenu}
      className="flex items-center gap-2.5 p-2 rounded-[12px] bg-transparent hover:bg-white/[0.06] transition-colors group select-none"
    >
      {/* Drag Handle */}
      <button
        type="button"
        title="Arraste para reordenar"
        onPointerDown={(e) => controls.start(e)}
        className="p-1 text-[#8A8A93]/60 hover:text-[#F5F5F7] cursor-grab active:cursor-grabbing touch-none shrink-0"
      >
        <GripVertical className="w-4 h-4" />
      </button>

      {/* Cover & Metadata */}
      <button
        type="button"
        onClick={onPlay}
        className="flex items-center gap-3 min-w-0 flex-1 text-left cursor-pointer"
      >
        <img
          src={entry.track.coverUrl}
          alt={entry.track.title}
          draggable={false}
          className="w-10 h-10 rounded-[8px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.08]"
        />
        <div className="min-w-0 flex-1">
          <p className="text-[13px] font-semibold text-[#F5F5F7] truncate group-hover:text-white">
            {entry.track.title}
          </p>
          <p className="text-[11.5px] text-[#8A8A93] truncate">{entry.track.artist}</p>
        </div>
      </button>

      {/* Quick up/down/remove buttons on hover (always visible on mobile touch) */}
      <div className="flex items-center gap-0.5 opacity-100 md:opacity-0 md:group-hover:opacity-100 transition-opacity shrink-0">
        <button
          type="button"
          disabled={isFirst}
          onClick={onMoveUp}
          title="Subir na fila"
          className="p-1 rounded hover:bg-white/10 text-[#8A8A93] hover:text-white disabled:opacity-25 cursor-pointer"
        >
          <ChevronUp className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          disabled={isLast}
          onClick={onMoveDown}
          title="Descer na fila"
          className="p-1 rounded hover:bg-white/10 text-[#8A8A93] hover:text-white disabled:opacity-25 cursor-pointer"
        >
          <ChevronDown className="w-3.5 h-3.5" />
        </button>
        <button
          type="button"
          onClick={onRemove}
          title="Remover da fila"
          className="p-1 rounded hover:bg-white/10 text-[#8A8A93] hover:text-[#E11D48] cursor-pointer"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      </div>
    </Reorder.Item>
  );
}

export function QueuePanel() {
  const {
    currentTrack,
    queueEntries,
    queueSourceName,
    history,
    isPlaying,
    isQueueOpen,
    setIsQueueOpen,
    isNowPlayingOpen,
    stageMode,
    playTrack,
    playFromQueueEntry,
    reorderQueue,
    moveQueueEntry,
    removeFromQueue,
    clearQueue,
    openTrackContextMenu,
  } = usePlayer();
  const [tab, setTab] = useState<"queue" | "history">("queue");

  const useOverlayDrawer = isNowPlayingOpen && stageMode === "split";

  const panelContent = (
    <>
      {/* Top Tabs matching Spotify screenshot: Fila | Tocado recentemente | X */}
      <div className="flex items-center justify-between mb-4 px-1 shrink-0">
        <div className="flex items-center gap-5 text-[13px] font-bold">
          <button
            onClick={() => setTab("queue")}
            className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === "queue"
                ? "border-[#E11D48] text-[#F5F5F7]"
                : "border-transparent text-[#8A8A93] hover:text-[#F5F5F7]"
            }`}
          >
            Fila
          </button>
          <button
            onClick={() => setTab("history")}
            className={`pb-1.5 border-b-2 transition-colors cursor-pointer ${
              tab === "history"
                ? "border-[#E11D48] text-[#F5F5F7]"
                : "border-transparent text-[#8A8A93] hover:text-[#F5F5F7]"
            }`}
          >
            Tocado recentemente
          </button>
        </div>
        <button
          onClick={() => setIsQueueOpen(false)}
          title="Fechar fila (Q)"
          className="p-1.5 rounded-full text-[#8A8A93] hover:text-[#F5F5F7] hover:bg-white/[0.08] transition-colors cursor-pointer"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto space-y-6 pr-1 min-h-0">
        {tab === "queue" ? (
          <>
            {currentTrack && (
              <div>
                <p className="text-[13px] font-bold text-[#F5F5F7] mb-2.5 px-1">
                  Tocando agora
                </p>
                <div
                  onContextMenu={(e) => openTrackContextMenu(e, currentTrack)}
                  className="flex items-center gap-3 p-2.5 rounded-[14px] bg-white/[0.05] ring-1 ring-white/[0.07]"
                >
                  <img
                    src={currentTrack.coverUrl}
                    alt={currentTrack.title}
                    className="w-12 h-12 rounded-[10px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.1]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13.5px] font-bold text-[#E11D48] truncate">
                      {currentTrack.title}
                    </p>
                    <p className="text-[12px] text-[#8A8A93] truncate">{currentTrack.artist}</p>
                  </div>
                  {isPlaying && (
                    <div className="flex items-end gap-[3px] h-3.5 shrink-0 pr-1">
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-1" />
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-2" />
                      <span className="w-[2.5px] h-full bg-[#E11D48] rounded-full animate-eq-3" />
                    </div>
                  )}
                </div>
              </div>
            )}

            <div>
              <div className="flex items-center justify-between mb-2 px-1">
                <p className="text-[13px] font-bold text-[#F5F5F7] truncate">
                  Próximas de: <span className="text-white/85">{queueSourceName}</span>
                </p>
                {queueEntries.length > 0 && (
                  <button
                    type="button"
                    onClick={clearQueue}
                    title="Limpar fila"
                    className="inline-flex items-center gap-1 text-[11px] text-[#8A8A93] hover:text-[#E11D48] cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3 h-3" />
                    Limpar
                  </button>
                )}
              </div>

              <p className="text-[11px] text-[#8A8A93] mb-2 px-1">
                Arraste pelo ícone lateral para trocar a ordem ({queueEntries.length} na fila)
              </p>

              {queueEntries.length === 0 ? (
                <p className="text-xs text-[#8A8A93]/70 py-6 px-1">
                  Sua fila está vazia. Adicione músicas pelo botão + ou toque uma playlist.
                </p>
              ) : (
                <Reorder.Group
                  axis="y"
                  values={queueEntries}
                  onReorder={reorderQueue}
                  className="space-y-0.5"
                >
                  {queueEntries.map((entry, idx) => (
                    <ReorderableQueueRow
                      key={entry.uid}
                      entry={entry}
                      isFirst={idx === 0}
                      isLast={idx === queueEntries.length - 1}
                      onPlay={() => playFromQueueEntry(entry.uid)}
                      onMoveUp={() => moveQueueEntry(entry.uid, "up")}
                      onMoveDown={() => moveQueueEntry(entry.uid, "down")}
                      onRemove={() => removeFromQueue(entry.uid)}
                      onContextMenu={(e) =>
                        openTrackContextMenu(e, entry.track, {
                          queueEntryUid: entry.uid,
                        })
                      }
                    />
                  ))}
                </Reorder.Group>
              )}
            </div>
          </>
        ) : (
          <div className="space-y-0.5">
            {history.length === 0 ? (
              <p className="text-xs text-[#8A8A93]/70 py-4 px-1">
                As músicas que você ouvir aparecerão aqui.
              </p>
            ) : (
              history.map((track, idx) => (
                <button
                  key={`${track.id}-hist-${idx}`}
                  onClick={() => playTrack(track)}
                  onContextMenu={(e) => openTrackContextMenu(e, track)}
                  className="w-full flex items-center gap-3 p-2 rounded-[12px] hover:bg-white/[0.05] transition-colors text-left cursor-pointer"
                >
                  <img
                    src={track.coverUrl}
                    alt={track.title}
                    className="w-10 h-10 rounded-[8px] object-cover aspect-square shrink-0 ring-1 ring-white/[0.08]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-[13px] font-semibold text-[#F5F5F7] truncate">
                      {track.title}
                    </p>
                    <p className="text-[11.5px] text-[#8A8A93] truncate">{track.artist}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </>
  );

  return (
    <AnimatePresence>
      {isQueueOpen && (
        <>
          {/* Docked sidebar on xl+ when not in Split mode */}
          {!useOverlayDrawer && (
            <motion.aside
              key="queue-docked"
              initial={{ opacity: 0, x: 24 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: 24 }}
              transition={{ type: "spring", stiffness: 320, damping: 30 }}
              className="hidden xl:flex flex-col w-[320px] bg-[#141418]/85 backdrop-blur-2xl rounded-[24px] ring-1 ring-white/[0.08] p-4 shrink-0 overflow-hidden"
            >
              {panelContent}
            </motion.aside>
          )}

          {/* Slide-over drawer on <xl screens OR whenever in Split mode so Queue ALWAYS appears */}
          <motion.aside
            key="queue-drawer"
            initial={{ opacity: 0, x: 40 }}
            animate={{ opacity: 1, x: 0 }}
            exit={{ opacity: 0, x: 40 }}
            transition={{ type: "spring", stiffness: 340, damping: 30 }}
            className={`${
              useOverlayDrawer ? "flex" : "flex xl:hidden"
            } fixed right-2.5 sm:right-3 top-[max(0.75rem,env(safe-area-inset-top))] bottom-[max(5.5rem,env(safe-area-inset-bottom))] w-[340px] max-w-[calc(100vw-20px)] z-[75] flex-col bg-[#141418]/97 backdrop-blur-2xl rounded-[24px] ring-1 ring-white/[0.14] shadow-[0_24px_80px_rgba(0,0,0,0.88)] p-4 overflow-hidden`}
          >
            {panelContent}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  );
}
