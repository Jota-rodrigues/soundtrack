"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import type {
  LyricsData,
  PlaylistItem,
  QueueEntry,
  StageMode,
  TrackItem,
} from "@/lib/types";

declare global {
  interface Window {
    YT?: {
      Player: new (
        element: HTMLElement | string,
        options: {
          height?: string | number;
          width?: string | number;
          videoId?: string;
          playerVars?: Record<string, number | string>;
          events?: {
            onReady?: (e: { target: YTPlayer }) => void;
            onStateChange?: (e: { data: number; target: YTPlayer }) => void;
            onError?: (e: { data: number; target: YTPlayer }) => void;
          };
        }
      ) => YTPlayer;
      PlayerState?: {
        UNSTARTED: number;
        ENDED: number;
        PLAYING: number;
        PAUSED: number;
        BUFFERING: number;
        CUED: number;
      };
    };
    onYouTubeIframeAPIReady?: () => void;
  }
}

interface YTPlayer {
  loadVideoById: (
    videoIdOrObj: string | { videoId: string; startSeconds?: number }
  ) => void;
  cueVideoById: (
    videoIdOrObj: string | { videoId: string; startSeconds?: number }
  ) => void;
  playVideo: () => void;
  pauseVideo: () => void;
  seekTo: (seconds: number, allowSeekAhead: boolean) => void;
  setVolume: (volume: number) => void;
  mute: () => void;
  unMute: () => void;
  getCurrentTime: () => number;
  getDuration: () => number;
  getPlayerState?: () => number;
  destroy: () => void;
}

export function isValidYouTubeId(id?: string | null): id is string {
  return Boolean(id && /^[a-zA-Z0-9_-]{11}$/.test(id));
}

const RESUME_STORAGE_KEY = "st_playback_resume_v1";

interface SavedPlaybackState {
  track: TrackItem;
  currentTime: number;
  duration: number;
  queue: TrackItem[];
  queueSourceName: string;
  volume: number;
  isMuted: boolean;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  isQueueOpen?: boolean;
}

let uidCounter = 1;
function toQueueEntries(items: TrackItem[]): QueueEntry[] {
  return items.map((track) => ({
    uid: `qe-${track.id}-${uidCounter++}`,
    track,
  }));
}

interface PlayerContextValue {
  tracks: TrackItem[];
  playlists: PlaylistItem[];
  setTracks: React.Dispatch<React.SetStateAction<TrackItem[]>>;
  setPlaylists: React.Dispatch<React.SetStateAction<PlaylistItem[]>>;
  currentTrack: TrackItem | null;
  queue: TrackItem[];
  queueEntries: QueueEntry[];
  queueSourceName: string;
  history: TrackItem[];
  isPlaying: boolean;
  isBuffering: boolean;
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
  playTrack: (
    track: TrackItem,
    list?: TrackItem[],
    openStage?: boolean,
    sourceName?: string
  ) => void;
  playFromQueueEntry: (uid: string) => void;
  reorderQueue: (newEntries: QueueEntry[]) => void;
  moveQueueEntry: (uid: string, direction: "up" | "down") => void;
  removeFromQueue: (uid: string) => void;
  clearQueue: () => void;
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
  ytHostRef: React.RefObject<HTMLDivElement | null>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [playlists, setPlaylists] = useState<PlaylistItem[]>([]);
  const [currentTrack, setCurrentTrack] = useState<TrackItem | null>(null);
  const [queueEntries, setQueueEntries] = useState<QueueEntry[]>([]);
  const [queueSourceName, setQueueSourceName] = useState<string>("Catálogo");
  const [history, setHistory] = useState<TrackItem[]>([]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isBuffering, setIsBuffering] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(80);
  const [isMuted, setIsMuted] = useState(false);
  const [shuffle, setShuffle] = useState(false);
  const [repeat, setRepeat] = useState<"off" | "all" | "one">("off");
  const [stageMode, setStageMode] = useState<StageMode>("cover");
  const [isNowPlayingOpen, setIsNowPlayingOpen] = useState(false);
  const [isQueueOpen, setIsQueueOpen] = useState(false);
  const [lyrics, setLyrics] = useState<LyricsData | null>(null);
  const [lyricsLoading, setLyricsLoading] = useState(false);

  const queue = useMemo(() => queueEntries.map((e) => e.track), [queueEntries]);

  const ytHostRef = useRef<HTMLDivElement | null>(null);
  const playerRef = useRef<YTPlayer | null>(null);
  const playerReadyRef = useRef(false);
  const loadedVideoIdRef = useRef<string | null>(null);
  const pendingActionRef = useRef<{
    videoId: string;
    autoplay: boolean;
    startSeconds?: number;
  } | null>(null);
  const resumeSeekSecRef = useRef<number>(0);
  const restoredFromStorageRef = useRef(false);

  const currentTrackRef = useRef<TrackItem | null>(null);
  currentTrackRef.current = currentTrack;
  const currentTimeRef = useRef(0);
  currentTimeRef.current = currentTime;
  const durationRef = useRef(0);
  durationRef.current = duration;
  const queueRef = useRef<TrackItem[]>([]);
  queueRef.current = queue;
  const queueSourceRef = useRef(queueSourceName);
  queueSourceRef.current = queueSourceName;
  const volumeRef = useRef(volume);
  volumeRef.current = volume;
  const isMutedRef = useRef(isMuted);
  isMutedRef.current = isMuted;
  const shuffleRef = useRef(shuffle);
  shuffleRef.current = shuffle;
  const repeatRef = useRef(repeat);
  repeatRef.current = repeat;
  const isQueueOpenRef = useRef(isQueueOpen);
  isQueueOpenRef.current = isQueueOpen;

  const fallbackAttemptedRef = useRef<Set<string>>(new Set());

  // Telemetry refs
  const listenedAccRef = useRef(0);
  const lastTrackIdRef = useRef<string | null>(null);
  const stageModeRef = useRef<StageMode>(stageMode);
  stageModeRef.current = stageMode;

  const savePlaybackSnapshot = useCallback(() => {
    const tr = currentTrackRef.current;
    if (!tr) return;
    try {
      const payload: SavedPlaybackState = {
        track: tr,
        currentTime: currentTimeRef.current,
        duration: durationRef.current || tr.durationSec || 0,
        queue: queueRef.current.slice(0, 120),
        queueSourceName: queueSourceRef.current,
        volume: volumeRef.current,
        isMuted: isMutedRef.current,
        shuffle: shuffleRef.current,
        repeat: repeatRef.current,
        isQueueOpen: isQueueOpenRef.current,
      };
      localStorage.setItem(RESUME_STORAGE_KEY, JSON.stringify(payload));
    } catch {
      // ignore quota / private mode
    }
  }, []);

  // Restore saved playback state on mount BEFORE bootstrap finishes
  useEffect(() => {
    try {
      const raw = localStorage.getItem(RESUME_STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw) as SavedPlaybackState;
      if (!saved?.track || !isValidYouTubeId(saved.track.youtubeId)) return;

      restoredFromStorageRef.current = true;
      setCurrentTrack(saved.track);
      lastTrackIdRef.current = saved.track.id;

      const savedSec = Math.max(0, Number(saved.currentTime) || 0);
      setCurrentTime(savedSec);
      resumeSeekSecRef.current = savedSec;

      setDuration(saved.duration || saved.track.durationSec || 0);
      if (Array.isArray(saved.queue)) {
        setQueueEntries(toQueueEntries(saved.queue));
      }
      if (saved.queueSourceName) setQueueSourceName(saved.queueSourceName);
      if (typeof saved.volume === "number") setVolume(saved.volume);
      if (typeof saved.isMuted === "boolean") setIsMuted(saved.isMuted);
      if (typeof saved.shuffle === "boolean") setShuffle(saved.shuffle);
      if (saved.repeat) setRepeat(saved.repeat);
      if (typeof saved.isQueueOpen === "boolean") setIsQueueOpen(saved.isQueueOpen);

      if (playerRef.current && playerReadyRef.current) {
        loadedVideoIdRef.current = saved.track.youtubeId;
        playerRef.current.cueVideoById({
          videoId: saved.track.youtubeId,
          startSeconds: Math.floor(savedSec),
        });
      } else {
        pendingActionRef.current = {
          videoId: saved.track.youtubeId,
          autoplay: false,
          startSeconds: Math.floor(savedSec),
        };
      }
    } catch {
      // ignore malformed storage
    }
  }, []);

  // Save snapshot periodically and before page unload
  useEffect(() => {
    const interval = setInterval(() => {
      if (currentTrackRef.current) {
        savePlaybackSnapshot();
      }
    }, 1500);

    const onBeforeUnload = () => savePlaybackSnapshot();
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => {
      clearInterval(interval);
      window.removeEventListener("beforeunload", onBeforeUnload);
    };
  }, [savePlaybackSnapshot]);

  // Also persist immediately when queue/settings change
  useEffect(() => {
    if (currentTrack) {
      savePlaybackSnapshot();
    }
  }, [currentTrack, queueEntries, queueSourceName, volume, isMuted, shuffle, repeat, isQueueOpen, savePlaybackSnapshot]);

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
    let active = true;
    fetch("/api/bootstrap")
      .then((r) => r.json())
      .then((data) => {
        if (!active) return;
        if (Array.isArray(data.tracks)) {
          setTracks(data.tracks);

          if (restoredFromStorageRef.current && currentTrackRef.current) {
            // Sync fresh DB fields (id, coverUrl, isLiked) for the restored track
            const fresh = (data.tracks as TrackItem[]).find(
              (t) =>
                t.id === currentTrackRef.current?.id ||
                t.youtubeId === currentTrackRef.current?.youtubeId
            );
            if (fresh) {
              setCurrentTrack(fresh);
              lastTrackIdRef.current = fresh.id;
            }
          } else if (data.tracks.length > 0 && !currentTrackRef.current) {
            const first = data.tracks[0] as TrackItem;
            setCurrentTrack(first);
            setDuration(first.durationSec || 0);
            setQueueEntries(toQueueEntries(data.tracks.slice(1, 40)));
            setQueueSourceName("Catálogo");

            if (isValidYouTubeId(first.youtubeId)) {
              if (playerRef.current && playerReadyRef.current) {
                try {
                  loadedVideoIdRef.current = first.youtubeId;
                  playerRef.current.cueVideoById(first.youtubeId);
                } catch {
                  // ignore cue error
                }
              } else if (!pendingActionRef.current) {
                pendingActionRef.current = { videoId: first.youtubeId, autoplay: false };
              }
            }
          }
        }
        if (Array.isArray(data.playlists)) {
          setPlaylists(data.playlists);
        }
      })
      .catch(console.error);
    return () => {
      active = false;
    };
  }, []);

  // Initialize YouTube IFrame Player safely
  useEffect(() => {
    if (typeof window === "undefined") return;
    let disposed = false;

    const handleEmbedFallback = async (failedCode: number) => {
      if (![100, 101, 150].includes(failedCode)) {
        setIsBuffering(false);
        setIsPlaying(false);
        return;
      }
      const activeTrack = currentTrackRef.current;
      if (!activeTrack || fallbackAttemptedRef.current.has(activeTrack.id)) {
        setIsBuffering(false);
        setIsPlaying(false);
        return;
      }
      fallbackAttemptedRef.current.add(activeTrack.id);
      try {
        const res = await fetch(`/api/tracks/${activeTrack.id}/fallback`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ failedYoutubeId: activeTrack.youtubeId }),
        });
        if (!res.ok) {
          setIsBuffering(false);
          setIsPlaying(false);
          return;
        }
        const data = await res.json();
        const replacement = data.track as TrackItem;
        if (replacement && isValidYouTubeId(replacement.youtubeId)) {
          setCurrentTrack(replacement);
          setTracks((prev) => prev.map((t) => (t.id === activeTrack.id ? replacement : t)));
          loadedVideoIdRef.current = replacement.youtubeId;
          playerRef.current?.loadVideoById(replacement.youtubeId);
          playerRef.current?.playVideo();
        }
      } catch {
        setIsBuffering(false);
        setIsPlaying(false);
      }
    };

    const createInstance = () => {
      if (disposed || !window.YT?.Player || !ytHostRef.current || playerRef.current) return;

      const mountNode = document.createElement("div");
      mountNode.style.width = "100%";
      mountNode.style.height = "100%";
      ytHostRef.current.innerHTML = "";
      ytHostRef.current.appendChild(mountNode);

      playerRef.current = new window.YT.Player(mountNode, {
        width: "100%",
        height: "100%",
        playerVars: {
          autoplay: 0,
          controls: 1,
          disablekb: 1,
          modestbranding: 1,
          rel: 0,
          playsinline: 1,
          iv_load_policy: 3,
          hl: "pt-BR",
          cc_lang_pref: "pt",
          origin: window.location.origin,
        },
        events: {
          onReady: (e) => {
            if (disposed) return;
            playerReadyRef.current = true;
            try {
              e.target.setVolume(volumeRef.current);
              if (isMutedRef.current) e.target.mute();
            } catch {
              // ignore
            }
            const pending = pendingActionRef.current;
            if (pending && isValidYouTubeId(pending.videoId)) {
              pendingActionRef.current = null;
              loadedVideoIdRef.current = pending.videoId;
              const startSec = pending.startSeconds ?? 0;
              if (pending.autoplay) {
                e.target.loadVideoById({
                  videoId: pending.videoId,
                  startSeconds: startSec,
                });
                e.target.playVideo();
              } else {
                e.target.cueVideoById({
                  videoId: pending.videoId,
                  startSeconds: startSec,
                });
              }
            } else if (
              currentTrackRef.current &&
              isValidYouTubeId(currentTrackRef.current.youtubeId)
            ) {
              loadedVideoIdRef.current = currentTrackRef.current.youtubeId;
              e.target.cueVideoById({
                videoId: currentTrackRef.current.youtubeId,
                startSeconds: Math.floor(resumeSeekSecRef.current || 0),
              });
            }
          },
          onStateChange: (e) => {
            if (disposed) return;
            const YTState = window.YT?.PlayerState;
            if (!YTState) return;
            if (e.data === YTState.PLAYING) {
              setIsPlaying(true);
              setIsBuffering(false);
              const d = e.target.getDuration?.() ?? 0;
              if (d > 0) setDuration(d);

              // Ensure exact saved resume timestamp is honored on first play after reload
              if (resumeSeekSecRef.current > 1) {
                const targetSec = resumeSeekSecRef.current;
                resumeSeekSecRef.current = 0;
                const actual = e.target.getCurrentTime?.() ?? 0;
                if (Math.abs(actual - targetSec) > 2) {
                  try {
                    e.target.seekTo(targetSec, true);
                    setCurrentTime(targetSec);
                  } catch {
                    // ignore
                  }
                }
              }
            } else if (e.data === YTState.BUFFERING) {
              setIsBuffering(true);
            } else if (e.data === YTState.PAUSED) {
              setIsPlaying(false);
              setIsBuffering(false);
              savePlaybackSnapshot();
            } else if (e.data === YTState.CUED) {
              setIsBuffering(false);
            } else if (e.data === YTState.ENDED) {
              setIsPlaying(false);
              setIsBuffering(false);
              window.dispatchEvent(new CustomEvent("st-track-ended"));
            }
          },
          onError: (e) => {
            if (disposed) return;
            handleEmbedFallback(e.data);
          },
        },
      });
    };

    if (window.YT?.Player) {
      createInstance();
    } else {
      const prevCallback = window.onYouTubeIframeAPIReady;
      window.onYouTubeIframeAPIReady = () => {
        prevCallback?.();
        createInstance();
      };
      if (!document.querySelector('script[src="https://www.youtube.com/iframe_api"]')) {
        const tag = document.createElement("script");
        tag.src = "https://www.youtube.com/iframe_api";
        tag.async = true;
        document.body.appendChild(tag);
      }
    }

    return () => {
      disposed = true;
      playerReadyRef.current = false;
      if (playerRef.current) {
        try {
          playerRef.current.destroy();
        } catch {
          // ignore
        }
        playerRef.current = null;
      }
    };
  }, [savePlaybackSnapshot]);

  // Poll playback time at 100ms while playing (and preserve restored timestamp while paused!)
  useEffect(() => {
    const interval = setInterval(
      () => {
        if (!playerRef.current || !playerReadyRef.current) return;
        try {
          const t = playerRef.current.getCurrentTime?.() ?? 0;
          const d = playerRef.current.getDuration?.() ?? 0;
          if (d > 0 && !Number.isNaN(d)) setDuration(d);

          // Do not overwrite restored saved timestamp with 0 while video is still cued/paused
          if (!isPlaying && resumeSeekSecRef.current > 0 && t < 1) {
            return;
          }

          if (!Number.isNaN(t) && t >= 0 && (isPlaying || t > 0)) {
            setCurrentTime(t);
          }
          if (isPlaying) {
            listenedAccRef.current += 0.1;
          }
        } catch {
          // ignore player not ready
        }
      },
      isPlaying ? 100 : 500
    );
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

  const loadAndPlayVideo = useCallback((youtubeId: string, startSeconds = 0) => {
    if (!isValidYouTubeId(youtubeId)) return;
    setIsBuffering(true);
    if (playerRef.current && playerReadyRef.current) {
      try {
        loadedVideoIdRef.current = youtubeId;
        if (startSeconds > 0) {
          playerRef.current.loadVideoById({ videoId: youtubeId, startSeconds });
        } else {
          playerRef.current.loadVideoById(youtubeId);
        }
        playerRef.current.playVideo();
      } catch {
        setIsBuffering(false);
      }
    } else {
      pendingActionRef.current = { videoId: youtubeId, autoplay: true, startSeconds };
    }
  }, []);

  const playTrack = useCallback(
    (track: TrackItem, list?: TrackItem[], openStage = false, sourceName?: string) => {
      if (lastTrackIdRef.current && lastTrackIdRef.current !== track.id) {
        flushPlayEvent(lastTrackIdRef.current, false);
      }
      if (currentTrack && currentTrack.id !== track.id) {
        setHistory((prev) =>
          [currentTrack, ...prev.filter((t) => t.id !== currentTrack.id)].slice(0, 25)
        );
      }

      resumeSeekSecRef.current = 0;
      lastTrackIdRef.current = track.id;
      setCurrentTrack(track);
      setCurrentTime(0);
      setDuration(track.durationSec || 0);

      if (sourceName) {
        setQueueSourceName(sourceName);
      }

      if (list) {
        const idx = list.findIndex((t) => t.id === track.id);
        const upcoming = idx >= 0 ? list.slice(idx + 1) : list.filter((t) => t.id !== track.id);
        setQueueEntries(toQueueEntries(upcoming));
      }

      if (openStage) {
        setIsNowPlayingOpen(true);
      }

      loadAndPlayVideo(track.youtubeId, 0);
    },
    [currentTrack, flushPlayEvent, loadAndPlayVideo]
  );

  const playFromQueueEntry = useCallback(
    (uid: string) => {
      const idx = queueEntries.findIndex((e) => e.uid === uid);
      if (idx < 0) return;
      const chosen = queueEntries[idx].track;
      const remaining = queueEntries.slice(idx + 1);

      if (currentTrack) {
        flushPlayEvent(currentTrack.id, false);
        setHistory((prev) => [currentTrack, ...prev.filter((t) => t.id !== currentTrack.id)].slice(0, 25));
      }

      resumeSeekSecRef.current = 0;
      lastTrackIdRef.current = chosen.id;
      setCurrentTrack(chosen);
      setQueueEntries(remaining);
      setCurrentTime(0);
      setDuration(chosen.durationSec || 0);
      loadAndPlayVideo(chosen.youtubeId, 0);
    },
    [queueEntries, currentTrack, flushPlayEvent, loadAndPlayVideo]
  );

  const reorderQueue = useCallback((newEntries: QueueEntry[]) => {
    setQueueEntries(newEntries);
  }, []);

  const moveQueueEntry = useCallback((uid: string, direction: "up" | "down") => {
    setQueueEntries((prev) => {
      const idx = prev.findIndex((e) => e.uid === uid);
      if (idx < 0) return prev;
      const targetIdx = direction === "up" ? idx - 1 : idx + 1;
      if (targetIdx < 0 || targetIdx >= prev.length) return prev;
      const copy = [...prev];
      const [item] = copy.splice(idx, 1);
      copy.splice(targetIdx, 0, item);
      return copy;
    });
  }, []);

  const removeFromQueue = useCallback((uid: string) => {
    setQueueEntries((prev) => prev.filter((e) => e.uid !== uid));
  }, []);

  const clearQueue = useCallback(() => {
    setQueueEntries([]);
  }, []);

  const togglePlay = useCallback(() => {
    if (!currentTrack || !isValidYouTubeId(currentTrack.youtubeId)) return;

    const resumeAt = Math.floor(resumeSeekSecRef.current || 0);

    if (!playerRef.current || !playerReadyRef.current) {
      pendingActionRef.current = {
        videoId: currentTrack.youtubeId,
        autoplay: true,
        startSeconds: resumeAt,
      };
      setIsBuffering(true);
      return;
    }

    if (loadedVideoIdRef.current !== currentTrack.youtubeId) {
      loadAndPlayVideo(currentTrack.youtubeId, resumeAt);
      return;
    }

    if (isPlaying) {
      try {
        playerRef.current.pauseVideo();
      } catch {
        // ignore
      }
      setIsPlaying(false);
      setIsBuffering(false);
      savePlaybackSnapshot();
      flushPlayEvent(currentTrack.id, false);
    } else {
      try {
        setIsBuffering(true);
        if (resumeAt > 0) {
          playerRef.current.seekTo(resumeAt, true);
        }
        playerRef.current.playVideo();
      } catch {
        loadAndPlayVideo(currentTrack.youtubeId, resumeAt);
      }
    }
  }, [currentTrack, isPlaying, flushPlayEvent, loadAndPlayVideo, savePlaybackSnapshot]);

  const nextTrack = useCallback(() => {
    if (!currentTrack) return;
    flushPlayEvent(currentTrack.id, true);
    resumeSeekSecRef.current = 0;

    if (repeat === "one") {
      playerRef.current?.seekTo(0, true);
      playerRef.current?.playVideo();
      return;
    }

    if (queueEntries.length > 0) {
      const nextIdx = shuffle ? Math.floor(Math.random() * queueEntries.length) : 0;
      const next = queueEntries[nextIdx].track;
      const remaining = queueEntries.filter((_, i) => i !== nextIdx);
      setHistory((prev) => [currentTrack, ...prev].slice(0, 25));
      setCurrentTrack(next);
      lastTrackIdRef.current = next.id;
      setQueueEntries(remaining);
      setCurrentTime(0);
      setDuration(next.durationSec || 0);
      loadAndPlayVideo(next.youtubeId, 0);
    } else if (repeat === "all" && tracks.length > 0) {
      playTrack(tracks[0], tracks);
    } else {
      setIsPlaying(false);
      setIsBuffering(false);
    }
  }, [
    currentTrack,
    queueEntries,
    shuffle,
    repeat,
    tracks,
    playTrack,
    flushPlayEvent,
    loadAndPlayVideo,
  ]);

  useEffect(() => {
    const handler = () => nextTrack();
    window.addEventListener("st-track-ended", handler);
    return () => window.removeEventListener("st-track-ended", handler);
  }, [nextTrack]);

  const prevTrack = useCallback(() => {
    resumeSeekSecRef.current = 0;
    if (currentTime > 3) {
      playerRef.current?.seekTo(0, true);
      setCurrentTime(0);
      return;
    }
    if (history.length > 0) {
      const [prev, ...rest] = history;
      if (currentTrack) {
        setQueueEntries((q) => [...toQueueEntries([currentTrack]), ...q]);
      }
      setHistory(rest);
      setCurrentTrack(prev);
      lastTrackIdRef.current = prev.id;
      setCurrentTime(0);
      setDuration(prev.durationSec || 0);
      loadAndPlayVideo(prev.youtubeId, 0);
    }
  }, [currentTime, history, currentTrack, loadAndPlayVideo]);

  const seekTo = useCallback(
    (sec: number) => {
      setCurrentTime(sec);
      currentTimeRef.current = sec;
      if (!isPlaying) {
        resumeSeekSecRef.current = sec;
      }
      try {
        playerRef.current?.seekTo(sec, true);
      } catch {
        // ignore
      }
      savePlaybackSnapshot();
    },
    [isPlaying, savePlaybackSnapshot]
  );

  const setVolumeLevel = useCallback((vol: number) => {
    setVolume(vol);
    setIsMuted(vol === 0);
    try {
      playerRef.current?.setVolume(vol);
      if (vol > 0) playerRef.current?.unMute();
    } catch {
      // ignore
    }
  }, []);

  const toggleMute = useCallback(() => {
    try {
      if (isMuted) {
        playerRef.current?.unMute();
        playerRef.current?.setVolume(volume || 80);
        setIsMuted(false);
      } else {
        playerRef.current?.mute();
        setIsMuted(true);
      }
    } catch {
      // ignore
    }
  }, [isMuted, volume]);

  const toggleShuffle = useCallback(() => setShuffle((s) => !s), []);
  const cycleRepeat = useCallback(
    () => setRepeat((r) => (r === "off" ? "all" : r === "all" ? "one" : "off")),
    []
  );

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
    setQueueEntries((prev) => [...prev, ...toQueueEntries([track])]);
    setIsQueueOpen(true);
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
          const res = await fetch(
            `/api/lyrics?trackId=${encodeURIComponent(currentTrack.id)}&refresh=1`
          );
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

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT") return;

      if (e.code === "Space") {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === "v") {
        toggleVideoMode();
      } else if (e.key.toLowerCase() === "l") {
        toggleLyricsMode();
      } else if (e.key.toLowerCase() === "s") {
        toggleSplitMode();
      } else if (e.key.toLowerCase() === "q") {
        setIsQueueOpen((v) => !v);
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
        queueEntries,
        queueSourceName,
        history,
        isPlaying,
        isBuffering,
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
        playFromQueueEntry,
        reorderQueue,
        moveQueueEntry,
        removeFromQueue,
        clearQueue,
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
        ytHostRef,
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
