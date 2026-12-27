"use client";

import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from "react";
import type { LyricsData, PlaylistItem, StageMode, TrackItem } from "@/lib/types";

declare global {
  interface Window {
    YT?: {
      Player: new (
        elementId: string,
        options: {
          videoId?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState?: {
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayer {
  loadVideoById: (videoId: string) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  destroy: () => void;
}

interface PlayerContextValue {
  tracks: TrackItem[];
  playlists: PlaylistItem[];
  setTracks: React.Dispatch<React.SetStateAction<TrackItem[]>>;
  setPlaylists: React.Dispatch<React.SetStateAction<PlaylistItem[]>>;
  currentTrack: TrackItem | null;
  queue: TrackItem[];
  history: TrackItem[];
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  stageMode: StageMode;
  isNowPlayingOpen: boolean;
  isQueueOpen: boolean;
  lyrics: LyricsData | null;
  lyricsLoading: boolean;
  playTrack: (track: TrackItem, list?: TrackItem[], openStage?: boolean) => void;
  togglePlay: () => void;
  nextTrack: () => void;
  prevTrack: () => void;
  seekTo: (sec: number) => void;
  setVolumeLevel: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeat: () => void;
  setStageMode: (mode: StageMode) => void;
  toggleVideoMode: () => void;
  toggleLyricsMode: () => void;
  toggleSplitMode: () => void;
  setIsNowPlayingOpen: (open: boolean) => void;
  setIsQueueOpen: (open: boolean) => void;
  addToQueue: (track: TrackItem) => void;
  toggleLike: (trackId: string) => Promise<void>;
  refreshLyrics: (customUrl?: string, manualText?: string) => Promise<boolean>;
  ytContainerRef: React.RefObject<HTMLDivElement | null>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queue, setQueue] = useState<TrackItem[]>([]);
  const [history, setHistory] = useState<TrackItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [stageMode, setStageMode] = useState<StageMode>("cover");
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(true);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const playerRef = useRef<YTPlayer | null>(null);
  const playerReadyRef = useRef(false);
  const pendingVideoIdRef = useRef<string | null>(null);
  const ytContainerRef = useRef<HTMLDivElement | null>(null);

  // Telemetry refs
  const listenedAccRef = useRef(0);
  const lastTrackIdRef = useRef<string | null>(null);
  const stageModeRef = useRef<StageMode>(stageMode);
  stageModeRef.current = stageMode;

  const flushPlayEvent = useCallback(async (trackId: string | null, completed = false) => {
    const sec = Math.floor(listenedAccRef.current);
    listenedAccRef.current = 0;
    if (!trackId || sec < 3) return;
    const mode =
      stageModeRef.current === "video"
        ? "video"
        : stageModeRef.current === "split"
        ? "split"
        : "audio";
    try {
      await fetch("/api/stats", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId, listenedSec: sec, mode, completed }),
      });
    } catch {
      // ignore telemetry failure
    }
  }, []);

  // Bootstrap initial catalog
  useEffect(() => {
    fetch("/api/bootstrap")
      .then((r) => r.json())
      .then((data) => {
        if (Array.isArray(data.tracks)) {
          setTracks(data.tracks);
          if (data.tracks.length > 0 && !currentTrack) {
            setCurrentTrack(data.tracks[0]);
            setQueue(data.tracks.slice(1));
          }
        }
        if (Array.isArray(data.playlists)) {
          setPlaylists(data.playlists);
        }
      })
      .catch(console.error);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Load YouTube IFrame API once
  useEffect(() => {
    if (typeof window === "undefined") return;

    const initPlayer = () => {
      if (!window.YT?.Player || playerRef.current) return;
      const el = document.getElementById("st-youtube-player");
      if (!el) return;

      playerRef.current = new window.YT.Player("st-youtube-player", {
        videoId: pendingVideoIdRef.current ?? undefined,
        playerVars: {
          autoplay: 0,
          controls: 0,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
        },
        events: {
          onReady: (e) => {
            playerReadyRef.current = true;
            e.target.setVolume(volume);
            if (pendingVideoIdRef.current) {
              e.target.loadVideoById(pendingVideoIdRef.current);
              pendingVideoIdRef.current = null;
            }
          },
          onStateChange: (e) => {
            const YTState = window.YT?.PlayerState;
            if (!YTState) return;
            if (e.data === YTState.PLAYING) {
              setIsPlaying(true);
              const d = e.target.getDuration();
              if (d > 0) setDuration(d);
            } else if (e.data === YTState.PAUSED) {
              setIsPlaying(false);
            } else if (e.data === YTState.ENDED) {
              setIsPlaying(false);
              window.dispatchEvent(new CustomEvent("st-track-ended"));
            }
          },
        },
      });
    };

    if (window.YT?.Player) {
      initPlayer();
    } else {
      window.onYouTubeIframeAPIReady = initPlayer;
      const tag = document.createElement("script");
      tag.src = "https://www.youtube.com/iframe_api";
      document.body.appendChild(tag);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Poll playback time & accumulate listened seconds
  useEffect(() => {
    const interval = setInterval(() => {
      if (!playerRef.current || !playerReadyRef.current) return;
      try {
        const t = playerRef.current.getCurrentTime?.() ?? 0;
        const d = playerRef.current.getDuration?.() ?? 0;
        if (!Number.isNaN(t)) setCurrentTime(t);
        if (d > 0 && !Number.isNaN(d)) setDuration(d);
        if (isPlaying) {
          listenedAccRef.current += 0.5;
        }
      } catch {
        // ignore player not ready
      }
    }, 500);
    return () => clearInterval(interval);
  }, [isPlaying]);

  // Fetch lyrics whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }
    let cancelled = false;
    setLyricsLoading(true);
    fetch(`/api/lyrics?trackId=${encodeURIComponent(currentTrack.id)}`)
      .then((r) => r.json())
      .then((data) => {
        if (!cancelled) {
          setLyrics(data.lyrics ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) setLyrics(null);
      })
      .finally(() => {
        if (!cancelled) setLyricsLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [currentTrack?.id]);

  const playTrack = useCallback(
    (track: TrackItem, list?: TrackItem[], openStage = false) => {
      if (lastTrackIdRef.current && lastTrackIdRef.current !== track.id) {
        flushPlayEvent(lastTrackIdRef.current, false);
      }
      if (currentTrack && currentTrack.id !== track.id) {
        setHistory((prev) => [currentTrack, ...prev.filter((t) => t.id !== currentTrack.id)].slice(0, 25));
      }

      lastTrackIdRef.current = track.id;
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(track.durationSec || 0);

      if (list) {
        const idx = list.findIndex((t) => t.id === track.id);
        setQueue(idx >= 0 ? list.slice(idx + 1) : list.filter((t) => t.id !== track.id));
      }

      if (openStage) {
        setIsNowPlayingOpen(true);
      }

      if (playerRef.current && playerReadyRef.current && /^[a-zA-Z0-9_-]{11}$/.test(track.youtubeId)) {
        try {
          playerRef.current.loadVideoById(track.youtubeId);
          playerRef.current.playVideo();
        } catch {
          // ignore transient YT widget error
        }
      } else {
        pendingVideoIdRef.current = track.youtubeId;
      }
      setIsPlaying(true);
    },
    [currentTrack, flushPlayEvent]
  );

  const togglePlay = useCallback(() => {
    if (!currentTrack) return;
    if (!playerRef.current || !playerReadyRef.current) {
      pendingVideoIdRef.current = currentTrack.youtubeId;
      return;
    }
    if (isPlaying) {
      playerRef.current.pauseVideo();
      setIsPlaying(false);
      flushPlayEvent(currentTrack.id, false);
    } else {
      playerRef.current.playVideo();
      setIsPlaying(true);
    }
  }, [currentTrack, isPlaying, flushPlayEvent]);

  const nextTrack = useCallback(() => {
    if (!currentTrack) return;
    flushPlayEvent(currentTrack.id, true);

    if (repeat === "one") {
      playerRef.current?.seekTo(0, true);
      playerRef.current?.playVideo();
      setIsPlaying(true);
      return;
    }

    if (queue.length > 0) {
      const nextIdx = shuffle ? Math.floor(Math.random() * queue.length) : 0;
      const next = queue[nextIdx];
      const remaining = queue.filter((_, i) => i !== nextIdx);
      setHistory((prev) => [currentTrack, ...prev].slice(0, 25));
      setCurrentTrack(next);
      lastTrackIdRef.current = next.id;
      setQueue(remaining);
      setCurrentTime(0);
      setDuration(next.durationSec || 0);
      playerRef.current?.loadVideoById(next.youtubeId);
      playerRef.current?.playVideo();
      setIsPlaying(true);
    } else if (repeat === "all" && tracks.length > 0) {
      playTrack(tracks[0], tracks);
    } else {
      setIsPlaying(false);
    }
  }, [currentTrack, queue, shuffle, repeat, tracks, playTrack, flushPlayEvent]);

  useEffect(() => {
    const handler = () => nextTrack();
    window.addEventListener("st-track-ended", handler);
    return () => window.removeEventListener("st-track-ended", handler);
  }, [nextTrack]);

  const prevTrack = useCallback(() => {
    if (currentTime > 3) {
      playerRef.current?.seekTo(0, true);
      setCurrentTime(0);
      return;
    }
    if (history.length > 0) {
      const [prev, ...rest] = history;
      if (currentTrack) {
        setQueue((q) => [currentTrack, ...q]);
      }
      setHistory(rest);
      setCurrentTrack(prev);
      lastTrackIdRef.current = prev.id;
      setCurrentTime(0);
      setDuration(prev.durationSec || 0);
      playerRef.current?.loadVideoById(prev.youtubeId);
      playerRef.current?.playVideo();
      setIsPlaying(true);
    }
  }, [currentTime, history, currentTrack]);

  const seekTo = useCallback((sec: number) => {
    setCurrentTime(sec);
    playerRef.current?.seekTo(sec, true);
  }, []);

  const setVolumeLevel = useCallback((vol: number) => {
    setVolume(vol);
    setIsMuted(vol === 0);
    playerRef.current?.setVolume(vol);
    if (vol > 0) playerRef.current?.unMute();
  }, []);

  const toggleMute = useCallback(() => {
    if (isMuted) {
      playerRef.current?.unMute();
      playerRef.current?.setVolume(volume || 80);
      setIsMuted(false);
    } else {
      playerRef.current?.mute();
      setIsMuted(true);
    }
  }, [isMuted, volume]);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    []
  );

  // Smart mode toggles for Unified Canvas (Cover <-> Video <-> Lyrics <-> Split)
  const toggleVideoMode = useCallback(() => {
    setIsNowPlayingOpen(true);
    setStageMode((prev) => {
      if (prev === "video") return "cover";
      if (prev === "lyrics") return "split";
      if (prev === "split") return "lyrics";
      return "video";
    });
  }, []);

  const toggleLyricsMode = useCallback(() => {
    setIsNowPlayingOpen(true);
    setStageMode((prev) => {
      if (prev === "lyrics") return "cover";
      if (prev === "video") return "split";
      if (prev === "split") return "video";
      return "lyrics";
    });
  }, []);

  const toggleSplitMode = useCallback(() => {
    setIsNowPlayingOpen(true);
    setStageMode((prev) => (prev === "split" ? "video" : "split"));
  }, []);

  const addToQueue = useCallback((track: TrackItem) => {
    setQueue((prev) => [...prev, track]);
  }, []);

  const toggleLike = useCallback(
    async (trackId: string) => {
      const res = await fetch(`/api/tracks/${trackId}/like`, { method: "POST" });
      if (!res.ok) return;
      const data = await res.json();
      const updated = data.track as TrackItem;
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      if (currentTrack?.id === trackId) setCurrentTrack(updated);
      setPlaylists((prev) =>
        prev.map((p) => ({
          ...p,
          tracks: p.tracks.map((t) => (t.id === trackId ? updated : t)),
        }))
      );
    },
    [currentTrack]
  );

  const refreshLyrics = useCallback(
    async (customUrl?: string, manualText?: string): Promise<boolean> => {
      if (!currentTrack) return false;
      setLyricsLoading(true);
      try {
        if (customUrl || manualText) {
          const res = await fetch("/api/lyrics", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({
              trackId: currentTrack.id,
              letrasUrl: customUrl,
              plainLyrics: manualText,
            }),
          });
          if (!res.ok) return false;
          const data = await res.json();
          setLyrics(data.lyrics ?? null);
          return true;
        } else {
          const res = await fetch(`/api/lyrics?trackId=${encodeURIComponent(currentTrack.id)}&refresh=1`);
          const data = await res.json();
          setLyrics(data.lyrics ?? null);
          return Boolean(data.lyrics);
        }
      } finally {
        setLyricsLoading(false);
      }
    },
    [currentTrack]
  );

  // Global keyboard shortcuts (Space, V, L, S, Arrows)
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === "v") {
        toggleVideoMode();
      } else if (e.key.toLowerCase() === "l") {
        toggleLyricsMode();
      } else if (e.key.toLowerCase() === "s") {
        toggleSplitMode();
      } else if (e.key === "ArrowRight") {
        seekTo(Math.min(duration, currentTime + 5));
      } else if (e.key === "ArrowLeft") {
        seekTo(Math.max(0, currentTime - 5));
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [togglePlay, toggleVideoMode, toggleLyricsMode, toggleSplitMode, seekTo, duration, currentTime]);

  return (
    <PlayerContext.Provider
      value={{
        tracks,
        playlists,
        setTracks,
        setPlaylists,
        currentTrack,
        queue,
        history,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        shuffle,
        repeat,
        stageMode,
        isNowPlayingOpen,
        isQueueOpen,
        lyrics,
        lyricsLoading,
        playTrack,
        togglePlay,
        nextTrack,
        prevTrack,
        seekTo,
        setVolumeLevel,
        toggleMute,
        toggleShuffle,
        cycleRepeat,
        setStageMode,
        toggleVideoMode,
        toggleLyricsMode,
        toggleSplitMode,
        setIsNowPlayingOpen,
        setIsQueueOpen,
        addToQueue,
        toggleLike,
        refreshLyrics,
        ytContainerRef,
      }}
    >
      {children}
    </PlayerContext.Provider>
  );
}

export function usePlayer() {
  const ctx = useContext(PlayerContext);
  if (!ctx) throw new Error("usePlayer must be used inside PlayerProvider");
  return ctx;
}
