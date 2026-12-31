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
  ConnectDeviceInfo,
  LivePeerDevice,
  LyricsData,
  PlaylistItem,
  QueueEntry,
  StageMode,
  TrackItem,
} from "@/lib/types";
import {
  createLiveConnection,
  getLocalDeviceIdentity,
  type LiveCatalogPayload,
  type LiveConnectionHandle,
  type LivePlaybackPayload,
  type LiveSyncReason,
} from "@/lib/supabase-realtime";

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

export function fisherYatesShuffle<T>(items: T[]): T[] {
  const copy = [...items];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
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

export interface TrackContextMeta {
  list?: TrackItem[];
  sourceName?: string;
  playlistId?: string;
  branchId?: string;
  queueEntryUid?: string;
}

export interface TrackContextMenuState {
  x: number;
  y: number;
  track: TrackItem;
  meta?: TrackContextMeta;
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
  featuredTracks: TrackItem[];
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
  toastMessage: string | null;
  showToast: (msg: string) => void;
  contextMenuState: TrackContextMenuState | null;
  openTrackContextMenu: (
    e: React.MouseEvent,
    track: TrackItem,
    meta?: TrackContextMeta
  ) => void;
  closeTrackContextMenu: () => void;
  playTrack: (
    track: TrackItem,
    list?: TrackItem[],
    openStage?: boolean,
    sourceName?: string
  ) => void;
  playListSequential: (list: TrackItem[], sourceName: string) => void;
  playListShuffled: (list: TrackItem[], sourceName: string) => void;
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
  playNext: (track: TrackItem) => void;
  addToQueue: (track: TrackItem, options?: { openDrawer?: boolean }) => void;
  toggleLike: (trackId: string) => Promise<void>;
  addTrackToPlaylist: (
    playlistId: string,
    track: TrackItem,
    branchId?: string
  ) => Promise<void>;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => Promise<void>;
  createQuickPlaylistWithTrack: (
    name: string,
    track: TrackItem
  ) => Promise<PlaylistItem | null>;
  createBranch: (
    playlistId: string,
    payload: {
      name: string;
      description?: string;
      initialMode?: "all" | "empty";
      trackIds?: string[];
    }
  ) => Promise<{ branchId: string | null; error?: string }>;
  absorbPlaylistAsBranch: (
    targetPlaylistId: string,
    sourcePlaylistId: string,
    removeSource?: boolean
  ) => Promise<{ branchId: string | null; removedPlaylistId: string | null; error?: string }>;
  updateBranch: (
    playlistId: string,
    branchId: string,
    payload: {
      name?: string;
      description?: string | null;
      toggleTrackId?: string;
      included?: boolean;
      trackIds?: string[];
    }
  ) => Promise<void>;
  deleteBranch: (playlistId: string, branchId: string) => Promise<void>;
  refreshLyrics: (customUrl?: string, manualText?: string) => Promise<boolean>;
  liveStatus: "connecting" | "connected" | "offline";
  connectedPeers: LivePeerDevice[];
  activeDeviceName: string | null;
  localDeviceId: string;
  localDeviceName: string;
  localPlatform: "desktop" | "mobile" | "web";
  audioOutputDeviceId: string | null;
  audioOutputDeviceName: string | null;
  audioOutputPlatform: "desktop" | "mobile" | "web" | null;
  isRemoteControlling: boolean;
  availableDevices: ConnectDeviceInfo[];
  transferPlaybackToDevice: (targetDeviceId: string) => void;
  ytHostRef: React.RefObject<HTMLDivElement | null>;
}

const PlayerContext = createContext<PlayerContextValue | null>(null);

export function PlayerProvider({ children }: { children: React.ReactNode }) {
  const [tracks, setTracks] = useState<TrackItem[]>([]);
  const [featuredTrackIds, setFeaturedTrackIds] = useState<string[]>([]);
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
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [contextMenuState, setContextMenuState] =
    useState<TrackContextMenuState | null>(null);
  const [liveStatus, setLiveStatus] = useState<"connecting" | "connected" | "offline">(
    "connecting"
  );
  const [connectedPeers, setConnectedPeers] = useState<LivePeerDevice[]>([]);
  const [activeDeviceName, setActiveDeviceName] = useState<string | null>(null);
  const [localDeviceId, setLocalDeviceId] = useState<string>("");
  const [localDeviceName, setLocalDeviceName] = useState<string>("Soundtrack");
  const [localPlatform, setLocalPlatform] = useState<"desktop" | "mobile" | "web">("web");
  const [audioOutputDeviceId, setAudioOutputDeviceId] = useState<string | null>(null);
  const [audioOutputDeviceName, setAudioOutputDeviceName] = useState<string | null>(null);
  const [audioOutputPlatform, setAudioOutputPlatform] = useState<
    "desktop" | "mobile" | "web" | null
  >(null);

  const toastTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const sourceListRef = useRef<TrackItem[]>([]);
  const liveHandleRef = useRef<LiveConnectionHandle | null>(null);
  const syncSeqRef = useRef<number>(1);
  const suppressBroadcastUntilRef = useRef<number>(0);
  const activeLeaderIdRef = useRef<string | null>(null);
  const audioOutputDeviceIdRef = useRef<string | null>(null);
  audioOutputDeviceIdRef.current = audioOutputDeviceId;
  const audioOutputDeviceNameRef = useRef<string | null>(null);
  audioOutputDeviceNameRef.current = audioOutputDeviceName;
  const audioOutputPlatformRef = useRef<"desktop" | "mobile" | "web" | null>(null);
  audioOutputPlatformRef.current = audioOutputPlatform;
  const connectedPeersRef = useRef<LivePeerDevice[]>([]);
  connectedPeersRef.current = connectedPeers;
  const tracksRef = useRef<TrackItem[]>([]);
  tracksRef.current = tracks;
  const peerDisconnectTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const audioOutputChangedAtRef = useRef<number>(0);
  const audioOutputLockUntilRef = useRef<number>(0);
  const lastTransferSeqByDeviceRef = useRef<Map<string, number>>(new Map());
  const liveSyncReceivedRef = useRef<boolean>(false);
  const lastRemoteSeqByDeviceRef = useRef<Map<string, number>>(new Map());
  const cloudPersistTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const hydratedFromCloudRef = useRef<boolean>(false);
  const historyRef = useRef<TrackItem[]>([]);
  historyRef.current = history;
  const isSwitchingVideoRef = useRef<boolean>(false);
  const switchingVideoStartedAtRef = useRef<number>(0);
  const mediaClockAnchorRef = useRef<{
    mediaTime: number;
    perfNow: number;
    lastYtRaw: number;
  }>({ mediaTime: 0, perfNow: 0, lastYtRaw: -1 });

  // Smooth fade-out on pause (0.4s) & micro fade-in on resume (0.18s)
  const volumeFadeRafRef = useRef<number | null>(null);
  const isFadingOutRef = useRef<boolean>(false);
  // Tracks whether a pause was explicitly requested by the user/remote vs Android background auto-pause
  const intentionalPauseRef = useRef<boolean>(false);

  // Stay in Remote Control mode whenever audioOutputDeviceId belongs to another device,
  // even while Presence is still syncing or briefly hiccups (prevents ping-pong takeovers).
  const isRemoteControlling = useMemo(() => {
    if (!audioOutputDeviceId || !localDeviceId) return false;
    return audioOutputDeviceId !== localDeviceId;
  }, [audioOutputDeviceId, localDeviceId]);

  const isRemoteControllingRef = useRef<boolean>(false);
  isRemoteControllingRef.current = isRemoteControlling;

  // Native Android ExoPlayer (Media3) engine when running inside the APK and not in Video/Split mode
  const hasNativeAudio =
    typeof window !== "undefined" &&
    Boolean(window.SoundtrackAndroidNative?.hasNativeAudio?.());
  const isVideoStageActive =
    isNowPlayingOpen && (stageMode === "video" || stageMode === "split");
  const useNativeAudio = hasNativeAudio && !isRemoteControlling && !isVideoStageActive;
  const useNativeAudioRef = useRef<boolean>(useNativeAudio);
  useNativeAudioRef.current = useNativeAudio;
  const nativeLoadedYoutubeIdRef = useRef<string | null>(null);
  const lastNativeEndedGenRef = useRef<number>(-1);
  const prevUseNativeAudioRef = useRef<boolean>(useNativeAudio);

  const availableDevices = useMemo<ConnectDeviceInfo[]>(() => {
    const selfId = localDeviceId || "local";
    const selfActive = !isRemoteControlling;
    const list: ConnectDeviceInfo[] = [
      {
        deviceId: selfId,
        deviceName: localDeviceName,
        platform: localPlatform,
        isSelf: true,
        isActiveAudio: selfActive,
      },
    ];
    for (const peer of connectedPeers) {
      list.push({
        deviceId: peer.deviceId,
        deviceName: peer.deviceName,
        platform: peer.platform,
        isSelf: false,
        isActiveAudio: !selfActive && audioOutputDeviceId === peer.deviceId,
      });
    }
    if (
      !selfActive &&
      audioOutputDeviceId &&
      !list.some((d) => d.deviceId === audioOutputDeviceId)
    ) {
      list.push({
        deviceId: audioOutputDeviceId,
        deviceName: audioOutputDeviceName || "Dispositivo ativo",
        platform: audioOutputPlatform || "web",
        isSelf: false,
        isActiveAudio: true,
      });
    }
    return list;
  }, [
    localDeviceId,
    localDeviceName,
    localPlatform,
    connectedPeers,
    isRemoteControlling,
    audioOutputDeviceId,
    audioOutputDeviceName,
    audioOutputPlatform,
  ]);

  const featuredTracks = useMemo<TrackItem[]>(() => {
    if (tracks.length === 0) return [];
    const byId = new Map(tracks.map((t) => [t.id, t]));
    const picked: TrackItem[] = [];
    const seen = new Set<string>();
    for (const id of featuredTrackIds) {
      const t = byId.get(id);
      if (t && !seen.has(t.id)) {
        seen.add(t.id);
        picked.push(t);
      }
      if (picked.length >= 6) break;
    }
    for (const t of tracks) {
      if (picked.length >= 6) break;
      if (!seen.has(t.id)) {
        seen.add(t.id);
        picked.push(t);
      }
    }
    return picked;
  }, [tracks, featuredTrackIds]);

  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    toastTimerRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 2600);
  }, []);

  const openTrackContextMenu = useCallback(
    (e: React.MouseEvent, track: TrackItem, meta?: TrackContextMeta) => {
      e.preventDefault();
      e.stopPropagation();
      setContextMenuState({
        x: e.clientX,
        y: e.clientY,
        track,
        meta,
      });
    },
    []
  );

  const closeTrackContextMenu = useCallback(() => {
    setContextMenuState(null);
  }, []);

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
        queue: queueRef.current.slice(0, 200),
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
        sourceListRef.current = [saved.track, ...saved.queue];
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
  }, [
    currentTrack,
    queueEntries,
    queueSourceName,
    volume,
    isMuted,
    shuffle,
    repeat,
    isQueueOpen,
    savePlaybackSnapshot,
  ]);

  const cancelVolumeFade = useCallback(() => {
    if (volumeFadeRafRef.current !== null) {
      cancelAnimationFrame(volumeFadeRafRef.current);
      volumeFadeRafRef.current = null;
    }
    if (isFadingOutRef.current) {
      isFadingOutRef.current = false;
      try {
        if (playerRef.current && playerReadyRef.current) {
          playerRef.current.setVolume(isMutedRef.current ? 0 : volumeRef.current);
        }
      } catch {
        // ignore
      }
    }
  }, []);

  const fadeOutAndPause = useCallback(
    (onComplete?: () => void) => {
      cancelVolumeFade();
      const player = playerRef.current;
      const ready = playerReadyRef.current;
      const startVol = isMutedRef.current ? 0 : volumeRef.current;

      if (!player || !ready || startVol <= 0) {
        intentionalPauseRef.current = true;
        try {
          player?.pauseVideo();
        } catch {
          // ignore
        }
        onComplete?.();
        return;
      }

      const DURATION_MS = 400;
      const startTime = performance.now();
      isFadingOutRef.current = true;

      const step = (now: number) => {
        if (!isFadingOutRef.current) return;
        const elapsed = now - startTime;
        const progress = Math.min(1, elapsed / DURATION_MS);
        // Smooth ease-out curve for natural audio fade
        const eased = Math.pow(1 - progress, 1.45);
        const nextVol = Math.max(0, Math.round(startVol * eased));
        try {
          player.setVolume(nextVol);
        } catch {
          // ignore
        }

        if (progress < 1) {
          volumeFadeRafRef.current = requestAnimationFrame(step);
        } else {
          volumeFadeRafRef.current = null;
          isFadingOutRef.current = false;
          intentionalPauseRef.current = true;
          try {
            player.pauseVideo();
            // Restore configured volume right after pausing so future plays are never silent
            player.setVolume(volumeRef.current);
          } catch {
            // ignore
          }
          onComplete?.();
        }
      };

      volumeFadeRafRef.current = requestAnimationFrame(step);
    },
    [cancelVolumeFade]
  );

  const fadeInOnResume = useCallback(() => {
    cancelVolumeFade();
    const player = playerRef.current;
    const ready = playerReadyRef.current;
    const targetVol = isMutedRef.current ? 0 : volumeRef.current;
    if (!player || !ready || targetVol <= 0) return;

    const DURATION_MS = 180;
    const startVol = Math.min(targetVol, Math.max(6, Math.round(targetVol * 0.15)));
    const startTime = performance.now();
    try {
      player.setVolume(startVol);
    } catch {
      return;
    }

    const step = (now: number) => {
      if (isFadingOutRef.current) return;
      const progress = Math.min(1, (now - startTime) / DURATION_MS);
      const nextVol = Math.round(startVol + (targetVol - startVol) * progress);
      try {
        player.setVolume(nextVol);
      } catch {
        // ignore
      }
      if (progress < 1) {
        volumeFadeRafRef.current = requestAnimationFrame(step);
      } else {
        volumeFadeRafRef.current = null;
      }
    };

    volumeFadeRafRef.current = requestAnimationFrame(step);
  }, [cancelVolumeFade]);

  useEffect(() => {
    return () => {
      if (volumeFadeRafRef.current !== null) {
        cancelAnimationFrame(volumeFadeRafRef.current);
      }
    };
  }, []);

  const flushPlayEvent = useCallback(async (trackId: string | null, completed = false) => {
    const sec = Math.floor(listenedAccRef.current);
    listenedAccRef.current = 0;
    if (!trackId || sec < 3) return;

    // Avoid double-counting listening stats when acting as remote control
    if (isRemoteControllingRef.current) {
      return;
    }
    const localId = getLocalDeviceIdentity().deviceId;
    if (
      connectedPeersRef.current.length > 0 &&
      activeLeaderIdRef.current &&
      activeLeaderIdRef.current !== localId
    ) {
      return;
    }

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
      window.dispatchEvent(new CustomEvent("st-stats-updated"));
      liveHandleRef.current?.broadcastCatalog({ kind: "stats_updated" });
    } catch {
      // ignore telemetry failure
    }
  }, []);

  const persistCloudPlaybackState = useCallback(
    (
      overrides?: Partial<{
        currentTrack: TrackItem | null;
        queue: TrackItem[];
        history: TrackItem[];
        queueSourceName: string;
        isPlaying: boolean;
        positionSec: number;
        durationSec: number;
        shuffle: boolean;
        repeat: "off" | "all" | "one";
        audioOutputDeviceId: string | null;
        audioOutputDeviceName: string | null;
        audioOutputPlatform: "desktop" | "mobile" | "web" | null;
        seq: number;
        reason: LiveSyncReason;
      }>,
      immediate = false
    ) => {
      const identity = getLocalDeviceIdentity();
      const track =
        overrides?.currentTrack !== undefined
          ? overrides.currentTrack
          : currentTrackRef.current;
      if (!track) return;

      const resolvedOutputId =
        overrides?.audioOutputDeviceId !== undefined
          ? overrides.audioOutputDeviceId
          : audioOutputDeviceIdRef.current ?? identity.deviceId;
      const resolvedOutputName =
        overrides?.audioOutputDeviceName !== undefined
          ? overrides.audioOutputDeviceName
          : audioOutputDeviceNameRef.current ?? identity.deviceName;
      const resolvedOutputPlatform =
        overrides?.audioOutputPlatform !== undefined
          ? overrides.audioOutputPlatform
          : audioOutputPlatformRef.current ?? identity.platform;

      const body = {
        currentTrack: track,
        queue: (overrides?.queue ?? queueRef.current).slice(0, 140),
        history: (overrides?.history ?? historyRef.current).slice(0, 25),
        queueSourceName: overrides?.queueSourceName ?? queueSourceRef.current,
        isPlaying:
          overrides?.isPlaying !== undefined
            ? overrides.isPlaying
            : isPlayingRef.current,
        positionSec:
          overrides?.positionSec !== undefined
            ? overrides.positionSec
            : currentTimeRef.current,
        durationSec:
          overrides?.durationSec !== undefined
            ? overrides.durationSec
            : durationRef.current || track.durationSec || 0,
        shuffle:
          overrides?.shuffle !== undefined ? overrides.shuffle : shuffleRef.current,
        repeat: overrides?.repeat ?? repeatRef.current,
        deviceId: resolvedOutputId ?? identity.deviceId,
        deviceName: resolvedOutputName ?? identity.deviceName,
        platform: resolvedOutputPlatform ?? identity.platform,
        seq: overrides?.seq ?? syncSeqRef.current,
        reason: overrides?.reason,
      };

      const sendNow = () => {
        fetch("/api/playback-state", {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(body),
          keepalive: true,
        }).catch(() => {});
      };

      if (cloudPersistTimerRef.current) {
        clearTimeout(cloudPersistTimerRef.current);
        cloudPersistTimerRef.current = null;
      }

      if (immediate) {
        sendNow();
      } else {
        cloudPersistTimerRef.current = setTimeout(sendNow, 350);
      }
    },
    []
  );

  const emitLiveSync = useCallback(
    (
      reason: LiveSyncReason,
      overrides?: Partial<{
        currentTrack: TrackItem | null;
        queue: TrackItem[];
        history: TrackItem[];
        queueSourceName: string;
        isPlaying: boolean;
        positionSec: number;
        durationSec: number;
        shuffle: boolean;
        repeat: "off" | "all" | "one";
        volume: number;
        isMuted: boolean;
        audioOutputDeviceId: string | null;
        audioOutputDeviceName: string | null;
        audioOutputPlatform: "desktop" | "mobile" | "web" | null;
      }>,
      persistToCloud = true
    ) => {
      if (
        Date.now() < suppressBroadcastUntilRef.current &&
        reason !== "peer_welcome" &&
        reason !== "device_transfer"
      ) {
        return;
      }
      const track =
        overrides?.currentTrack !== undefined
          ? overrides.currentTrack
          : currentTrackRef.current;
      if (!track) return;

      const identity = getLocalDeviceIdentity();
      const resolvedOutputId =
        overrides?.audioOutputDeviceId !== undefined
          ? overrides.audioOutputDeviceId
          : audioOutputDeviceIdRef.current ?? identity.deviceId;
      const resolvedOutputName =
        overrides?.audioOutputDeviceName !== undefined
          ? overrides.audioOutputDeviceName
          : audioOutputDeviceNameRef.current ?? identity.deviceName;
      const resolvedOutputPlatform =
        overrides?.audioOutputPlatform !== undefined
          ? overrides.audioOutputPlatform
          : audioOutputPlatformRef.current ?? identity.platform;

      if (reason !== "heartbeat" && reason !== "peer_welcome") {
        activeLeaderIdRef.current = resolvedOutputId ?? identity.deviceId;
        setActiveDeviceName(resolvedOutputName ?? identity.deviceName);
      }

      const seq = ++syncSeqRef.current;
      const includeFullQueue =
        reason === "track_change" ||
        reason === "queue_change" ||
        reason === "settings_change" ||
        reason === "device_transfer" ||
        reason === "peer_welcome";

      const resolvedPlaying =
        overrides?.isPlaying !== undefined ? overrides.isPlaying : isPlayingRef.current;
      const resolvedPosition =
        overrides?.positionSec !== undefined
          ? overrides.positionSec
          : isRemoteControllingRef.current || useNativeAudioRef.current
          ? currentTimeRef.current
          : playerRef.current?.getCurrentTime?.() ?? currentTimeRef.current;
      const resolvedDuration =
        overrides?.durationSec !== undefined
          ? overrides.durationSec
          : durationRef.current || track.durationSec || 0;
      const resolvedQueue = overrides?.queue ?? queueRef.current;
      const resolvedHistory = overrides?.history ?? historyRef.current;
      const resolvedSource = overrides?.queueSourceName ?? queueSourceRef.current;
      const resolvedShuffle =
        overrides?.shuffle !== undefined ? overrides.shuffle : shuffleRef.current;
      const resolvedRepeat = overrides?.repeat ?? repeatRef.current;
      const resolvedVolume =
        overrides?.volume !== undefined ? overrides.volume : volumeRef.current;
      const resolvedMuted =
        overrides?.isMuted !== undefined ? overrides.isMuted : isMutedRef.current;

      liveHandleRef.current?.broadcastPlayback({
        reason,
        seq,
        audioOutputDeviceId: resolvedOutputId,
        audioOutputDeviceName: resolvedOutputName,
        audioOutputPlatform: resolvedOutputPlatform,
        currentTrack: track,
        ...(includeFullQueue
          ? {
              queue: resolvedQueue.slice(0, 120),
              history: resolvedHistory.slice(0, 20),
            }
          : {}),
        queueSourceName: resolvedSource,
        isPlaying: resolvedPlaying,
        positionSec: Math.max(0, resolvedPosition),
        durationSec: resolvedDuration,
        shuffle: resolvedShuffle,
        repeat: resolvedRepeat,
        volume: resolvedVolume,
        isMuted: resolvedMuted,
      });

      if (persistToCloud) {
        persistCloudPlaybackState(
          {
            currentTrack: track,
            queue: resolvedQueue,
            history: resolvedHistory,
            queueSourceName: resolvedSource,
            isPlaying: resolvedPlaying,
            positionSec: Math.max(0, resolvedPosition),
            durationSec: resolvedDuration,
            shuffle: resolvedShuffle,
            repeat: resolvedRepeat,
            audioOutputDeviceId: resolvedOutputId,
            audioOutputDeviceName: resolvedOutputName,
            audioOutputPlatform: resolvedOutputPlatform,
            seq,
            reason,
          },
          reason === "track_change" ||
            reason === "play_pause" ||
            reason === "seek" ||
            reason === "device_transfer"
        );
      }
    },
    [persistCloudPlaybackState]
  );

  // Bootstrap initial catalog + hydrate cloud PlaybackSession for cross-device continuity
  useEffect(() => {
    let active = true;
    const identity = getLocalDeviceIdentity();
    setLocalDeviceId(identity.deviceId);
    setLocalDeviceName(identity.deviceName);
    setLocalPlatform(identity.platform);
    setAudioOutputDeviceId((prev) => prev ?? identity.deviceId);
    setAudioOutputDeviceName((prev) => prev ?? identity.deviceName);
    setAudioOutputPlatform((prev) => prev ?? identity.platform);

    Promise.all([
      fetch("/api/bootstrap").then((r) => r.json()),
      fetch(`/api/playback-state?t=${Date.now()}`)
        .then((r) => (r.ok ? r.json() : { session: null }))
        .catch(() => ({ session: null })),
    ])
      .then(([data, cloudData]) => {
        if (!active) return;
        const catalogTracks: TrackItem[] = Array.isArray(data.tracks) ? data.tracks : [];
        if (catalogTracks.length > 0) {
          setTracks(catalogTracks);
        }
        if (Array.isArray(data.featuredTrackIds)) {
          setFeaturedTrackIds(data.featuredTrackIds as string[]);
        }

        const cloudSession = cloudData?.session;
        if (
          cloudSession?.currentTrack &&
          isValidYouTubeId(cloudSession.currentTrack.youtubeId) &&
          !hydratedFromCloudRef.current &&
          !liveSyncReceivedRef.current
        ) {
          hydratedFromCloudRef.current = true;
          restoredFromStorageRef.current = true;
          suppressBroadcastUntilRef.current = Date.now() + 1200;

          const freshTrack =
            catalogTracks.find(
              (t) =>
                t.id === cloudSession.currentTrack.id ||
                t.youtubeId === cloudSession.currentTrack.youtubeId
            ) ?? (cloudSession.currentTrack as TrackItem);

          setCurrentTrack(freshTrack);
          lastTrackIdRef.current = freshTrack.id;

          if (typeof cloudSession.seq === "number" && cloudSession.seq > syncSeqRef.current) {
            syncSeqRef.current = cloudSession.seq;
          }
          if (cloudSession.activeDeviceId) {
            activeLeaderIdRef.current = cloudSession.activeDeviceId;
          }
          if (cloudSession.activeDeviceName) {
            setActiveDeviceName(cloudSession.activeDeviceName);
          }

          // Use serverNowMs consistently to eliminate PC <-> Android <-> Server clock skew
          const refNowMs =
            typeof cloudData.serverNowMs === "number" ? cloudData.serverNowMs : Date.now();
          const sessionAgeMs =
            typeof cloudSession.updatedAtMs === "number"
              ? Math.max(0, refNowMs - cloudSession.updatedAtMs)
              : Number.POSITIVE_INFINITY;

          // If another peer is online OR was actively playing in the last 60s, enter Remote Control mode
          // without hijacking audio output locally. If that peer actually closed, Presence sync + grace timer
          // will cleanly return local control in paused state.
          const isRecentCloudOwner =
            Boolean(cloudSession.isPlaying) && sessionAgeMs < 60_000;
          const peerOwnsCloudSession =
            Boolean(cloudSession.activeDeviceId) &&
            cloudSession.activeDeviceId !== identity.deviceId &&
            (connectedPeersRef.current.some(
              (p) => p.deviceId === cloudSession.activeDeviceId
            ) ||
              isRecentCloudOwner);

          if (peerOwnsCloudSession) {
            const ownerPeer = connectedPeersRef.current.find(
              (p) => p.deviceId === cloudSession.activeDeviceId
            );
            setAudioOutputDeviceId(cloudSession.activeDeviceId);
            setAudioOutputDeviceName(
              ownerPeer?.deviceName || cloudSession.activeDeviceName || "Dispositivo"
            );
            setAudioOutputPlatform(
              ownerPeer?.platform || cloudSession.activePlatform || "web"
            );
            audioOutputDeviceIdRef.current = cloudSession.activeDeviceId;
            audioOutputDeviceNameRef.current =
              ownerPeer?.deviceName || cloudSession.activeDeviceName || "Dispositivo";
            audioOutputPlatformRef.current =
              ownerPeer?.platform || cloudSession.activePlatform || "web";
            isRemoteControllingRef.current = true;
            audioOutputChangedAtRef.current = Date.now();
          }

          const cloudPos = Math.max(0, Number(cloudSession.positionSec) || 0);
          setCurrentTime(cloudPos);
          currentTimeRef.current = cloudPos;
          mediaClockAnchorRef.current = {
            mediaTime: cloudPos,
            perfNow: typeof performance !== "undefined" ? performance.now() : 0,
            lastYtRaw: -1,
          };
          resumeSeekSecRef.current = cloudPos;
          setDuration(cloudSession.durationSec || freshTrack.durationSec || 0);

          if (Array.isArray(cloudSession.queue)) {
            setQueueEntries(toQueueEntries(cloudSession.queue));
            sourceListRef.current = [freshTrack, ...cloudSession.queue];
          }
          if (Array.isArray(cloudSession.history)) {
            setHistory(cloudSession.history);
          }
          if (cloudSession.queueSourceName) {
            setQueueSourceName(cloudSession.queueSourceName);
          }
          if (typeof cloudSession.shuffle === "boolean") {
            setShuffle(cloudSession.shuffle);
            shuffleRef.current = cloudSession.shuffle;
          }
          if (cloudSession.repeat) {
            setRepeat(cloudSession.repeat);
            repeatRef.current = cloudSession.repeat;
          }

          // Only auto-play locally on boot if THIS same device owned the session recently, or no other peer owned it
          const recentlyActive =
            Boolean(cloudSession.isPlaying) &&
            sessionAgeMs < 180_000 &&
            (!cloudSession.activeDeviceId ||
              cloudSession.activeDeviceId === identity.deviceId ||
              peerOwnsCloudSession);

          if (peerOwnsCloudSession) {
            setIsPlaying(recentlyActive);
            if (playerRef.current && playerReadyRef.current) {
              loadedVideoIdRef.current = freshTrack.youtubeId;
              playerRef.current.cueVideoById({
                videoId: freshTrack.youtubeId,
                startSeconds: Math.floor(cloudPos),
              });
            } else {
              pendingActionRef.current = {
                videoId: freshTrack.youtubeId,
                autoplay: false,
                startSeconds: Math.floor(cloudPos),
              };
            }
          } else if (useNativeAudioRef.current) {
            nativeLoadedYoutubeIdRef.current = freshTrack.youtubeId;
            setIsPlaying(recentlyActive);
            window.SoundtrackAndroidNative?.nativeLoadTrack?.(
              freshTrack.youtubeId,
              freshTrack.title,
              freshTrack.artist,
              freshTrack.coverUrl,
              cloudPos,
              recentlyActive,
              volumeRef.current,
              isMutedRef.current
            );
          } else if (playerRef.current && playerReadyRef.current) {
            loadedVideoIdRef.current = freshTrack.youtubeId;
            if (recentlyActive) {
              playerRef.current.loadVideoById({
                videoId: freshTrack.youtubeId,
                startSeconds: Math.floor(cloudPos),
              });
              playerRef.current.playVideo();
            } else {
              playerRef.current.cueVideoById({
                videoId: freshTrack.youtubeId,
                startSeconds: Math.floor(cloudPos),
              });
            }
          } else {
            pendingActionRef.current = {
              videoId: freshTrack.youtubeId,
              autoplay: recentlyActive,
              startSeconds: Math.floor(cloudPos),
            };
          }
        } else if (catalogTracks.length > 0) {
          if (restoredFromStorageRef.current && currentTrackRef.current) {
            const fresh = catalogTracks.find(
              (t) =>
                t.id === currentTrackRef.current?.id ||
                t.youtubeId === currentTrackRef.current?.youtubeId
            );
            if (fresh) {
              setCurrentTrack(fresh);
              lastTrackIdRef.current = fresh.id;
            }
          } else if (!currentTrackRef.current) {
            const first = catalogTracks[0];
            sourceListRef.current = catalogTracks;
            setCurrentTrack(first);
            setDuration(first.durationSec || 0);
            setQueueEntries(toQueueEntries(catalogTracks.slice(1, 40)));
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
          setPlaylists(
            (data.playlists as PlaylistItem[]).map((p) => ({
              ...p,
              branches: Array.isArray(p.branches) ? p.branches : [],
            }))
          );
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
      isSwitchingVideoRef.current = false;
      if (![100, 101, 150, 152, 153].includes(failedCode)) {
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
            const iframeEl = ytHostRef.current?.querySelector("iframe");
            if (iframeEl) {
              iframeEl.setAttribute(
                "allow",
                "autoplay; encrypted-media; fullscreen; picture-in-picture"
              );
              iframeEl.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
            }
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
              if (pending.autoplay && !useNativeAudioRef.current && !isRemoteControllingRef.current) {
                isSwitchingVideoRef.current = true;
                switchingVideoStartedAtRef.current = performance.now();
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
            // If acting as remote control or using native ExoPlayer, never let YouTube iframe play audio
            if (isRemoteControllingRef.current || useNativeAudioRef.current) {
              isSwitchingVideoRef.current = false;
              if (e.data === YTState.PLAYING) {
                try {
                  e.target.pauseVideo();
                } catch {
                  // ignore
                }
              }
              return;
            }
            if (e.data === YTState.PLAYING) {
              // Ignore PLAYING events fired while smoothly fading out to pause
              if (isFadingOutRef.current) return;
              isSwitchingVideoRef.current = false;
              intentionalPauseRef.current = false;
              setIsPlaying(true);
              setIsBuffering(false);
              const d = e.target.getDuration?.() ?? 0;
              if (d > 0) {
                setDuration(d);
                durationRef.current = d;
              }

              let actual = e.target.getCurrentTime?.() ?? 0;
              if (resumeSeekSecRef.current > 1) {
                const targetSec = resumeSeekSecRef.current;
                resumeSeekSecRef.current = 0;
                if (Math.abs(actual - targetSec) > 2) {
                  try {
                    e.target.seekTo(targetSec, true);
                    actual = targetSec;
                    setCurrentTime(targetSec);
                    currentTimeRef.current = targetSec;
                  } catch {
                    // ignore
                  }
                }
              }
              mediaClockAnchorRef.current = {
                mediaTime: Math.max(0, actual),
                perfNow: performance.now(),
                lastYtRaw: actual,
              };
            } else if (e.data === YTState.BUFFERING) {
              if (!isFadingOutRef.current) setIsBuffering(true);
            } else if (e.data === YTState.PAUSED) {
              isSwitchingVideoRef.current = false;
              // On Android APK, YouTube's iframe pauses when the app goes to background.
              // If the user did not intentionally pause, immediately resume playback!
              if (
                typeof window !== "undefined" &&
                Boolean(window.SoundtrackAndroidNative) &&
                !intentionalPauseRef.current &&
                isPlayingRef.current &&
                !isRemoteControllingRef.current
              ) {
                try {
                  e.target.playVideo();
                } catch {
                  // ignore
                }
                return;
              }
              const pausedT = e.target.getCurrentTime?.();
              if (typeof pausedT === "number" && !Number.isNaN(pausedT) && pausedT >= 0) {
                mediaClockAnchorRef.current = {
                  mediaTime: pausedT,
                  perfNow: performance.now(),
                  lastYtRaw: pausedT,
                };
              }
              setIsPlaying(false);
              setIsBuffering(false);
              savePlaybackSnapshot();
            } else if (e.data === YTState.CUED) {
              isSwitchingVideoRef.current = false;
              setIsBuffering(false);
            } else if (e.data === YTState.ENDED) {
              isSwitchingVideoRef.current = false;
              intentionalPauseRef.current = true;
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

      const createdIframe = ytHostRef.current?.querySelector("iframe");
      if (createdIframe) {
        createdIframe.setAttribute(
          "allow",
          "autoplay; encrypted-media; fullscreen; picture-in-picture"
        );
        createdIframe.setAttribute("referrerpolicy", "strict-origin-when-cross-origin");
      }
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

  // High-precision monotonic playback clock (immune to timer jitter, track-switch bleed, and OOPIF postMessage cadence)
  useEffect(() => {
    let lastTickPerf = performance.now();

    const interval = setInterval(
      () => {
        const nowPerf = performance.now();
        const dtSec = Math.min(0.5, Math.max(0, (nowPerf - lastTickPerf) / 1000));
        lastTickPerf = nowPerf;

        if (isRemoteControllingRef.current) {
          if (isPlaying && !isBuffering) {
            setCurrentTime((prev) => {
              const maxDur = durationRef.current || 0;
              const next = prev + dtSec;
              const resolved = maxDur > 0 ? Math.min(maxDur, next) : next;
              currentTimeRef.current = resolved;
              return resolved;
            });
          }
          return;
        }

        if (useNativeAudioRef.current) {
          if (isPlaying && !isBuffering) {
            listenedAccRef.current += dtSec;
          }
          return;
        }

        if (!playerRef.current || !playerReadyRef.current) return;

        // While loadVideoById is switching videos, never read the previous track's stale time or duration
        if (isSwitchingVideoRef.current) {
          if (nowPerf - switchingVideoStartedAtRef.current < 4000) {
            return;
          }
          isSwitchingVideoRef.current = false;
        }

        try {
          const rawT = playerRef.current.getCurrentTime?.() ?? 0;
          const d = playerRef.current.getDuration?.() ?? 0;
          if (d > 0 && !Number.isNaN(d)) {
            setDuration(d);
            durationRef.current = d;
          }

          if (!isPlaying && resumeSeekSecRef.current > 0 && rawT < 1) {
            return;
          }

          if (!Number.isNaN(rawT) && rawT >= 0) {
            const anchor = mediaClockAnchorRef.current;
            const ytAdvanced = Math.abs(rawT - anchor.lastYtRaw) > 0.005;

            if (ytAdvanced || !isPlaying || isBuffering) {
              mediaClockAnchorRef.current = {
                mediaTime: rawT,
                perfNow: nowPerf,
                lastYtRaw: rawT,
              };
              if (isPlaying || rawT > 0) {
                setCurrentTime(rawT);
                currentTimeRef.current = rawT;
              }
            } else if (isPlaying && !isBuffering) {
              const interp =
                anchor.mediaTime +
                Math.min(1.2, Math.max(0, (nowPerf - anchor.perfNow) / 1000));
              const maxDur = d > 0 ? d : durationRef.current || 0;
              const nextT = maxDur > 0 ? Math.min(maxDur, interp) : interp;
              setCurrentTime(nextT);
              currentTimeRef.current = nextT;
            }
          }

          if (isPlaying && !isBuffering) {
            listenedAccRef.current += dtSec;
          }
        } catch {
          // ignore player not ready
        }
      },
      isPlaying ? 80 : 400
    );
    return () => clearInterval(interval);
  }, [isPlaying, isBuffering]);

  // Fetch lyrics whenever currentTrack changes
  useEffect(() => {
    if (!currentTrack) {
      setLyrics(null);
      return;
    }
    let cancelled = false;
    setLyrics(null);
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

  // Listen to native ExoPlayer (Media3) state & progress events from Android MediaPlaybackService
  useEffect(() => {
    if (!hasNativeAudio) return;

    const onNativeState = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          youtubeId?: string;
          state?: "playing" | "paused" | "buffering" | "ended" | "idle" | "error";
          isPlaying?: boolean;
          isBuffering?: boolean;
          positionSec?: number;
          durationSec?: number;
          generation?: number;
        }>
      ).detail;
      if (!detail || !useNativeAudioRef.current) return;

      const activeTrack = currentTrackRef.current;
      if (detail.youtubeId && activeTrack && detail.youtubeId !== activeTrack.youtubeId) {
        return;
      }

      if (typeof detail.durationSec === "number" && detail.durationSec > 0) {
        setDuration(detail.durationSec);
        durationRef.current = detail.durationSec;
      }

      if (typeof detail.positionSec === "number" && !Number.isNaN(detail.positionSec)) {
        if (detail.state === "playing" || detail.state === "paused") {
          setCurrentTime(detail.positionSec);
          currentTimeRef.current = detail.positionSec;
        }
      }

      if (detail.state === "playing") {
        intentionalPauseRef.current = false;
        setIsPlaying(true);
        setIsBuffering(false);
      } else if (detail.state === "buffering") {
        setIsBuffering(true);
      } else if (detail.state === "paused") {
        setIsPlaying(false);
        setIsBuffering(false);
        savePlaybackSnapshot();
      } else if (detail.state === "ended") {
        const gen = typeof detail.generation === "number" ? detail.generation : -1;
        if (gen !== -1 && lastNativeEndedGenRef.current === gen) {
          return;
        }
        lastNativeEndedGenRef.current = gen;
        intentionalPauseRef.current = true;
        setIsPlaying(false);
        setIsBuffering(false);
        window.dispatchEvent(new CustomEvent("st-track-ended"));
      } else if (detail.state === "error") {
        setIsBuffering(false);
        setIsPlaying(false);
        // Fallback to YouTube IFrame immediately so the track always plays even if native stream is blocked
        if (activeTrack && isValidYouTubeId(activeTrack.youtubeId) && playerRef.current && playerReadyRef.current) {
          try {
            useNativeAudioRef.current = false;
            loadedVideoIdRef.current = activeTrack.youtubeId;
            playerRef.current.setVolume(isMutedRef.current ? 0 : volumeRef.current);
            playerRef.current.loadVideoById({
              videoId: activeTrack.youtubeId,
              startSeconds: Math.floor(currentTimeRef.current || 0),
            });
            playerRef.current.playVideo();
          } catch {
            // ignore
          }
        }
      }
    };

    window.addEventListener("st-native-player-state", onNativeState);
    return () => window.removeEventListener("st-native-player-state", onNativeState);
  }, [hasNativeAudio, savePlaybackSnapshot]);

  // Seamless handoff between Native ExoPlayer and YouTube IFrame (Video / Split stage)
  useEffect(() => {
    const prev = prevUseNativeAudioRef.current;
    prevUseNativeAudioRef.current = useNativeAudio;
    if (!hasNativeAudio || prev === useNativeAudio) return;

    const track = currentTrackRef.current;
    if (!track || !isValidYouTubeId(track.youtubeId)) return;

    if (!useNativeAudio) {
      // Transitioning OUT of native audio (entering Video/Split mode OR transferring to remote peer)
      window.SoundtrackAndroidNative?.nativeStopAudio?.();
      if (isRemoteControllingRef.current) return;

      const pos = Math.max(0, currentTimeRef.current);
      const wasPlaying = isPlayingRef.current;
      resumeSeekSecRef.current = pos > 1 ? pos : 0;

      if (playerRef.current && playerReadyRef.current) {
        try {
          loadedVideoIdRef.current = track.youtubeId;
          if (wasPlaying) {
            setIsBuffering(true);
            playerRef.current.setVolume(isMutedRef.current ? 0 : volumeRef.current);
            playerRef.current.loadVideoById({
              videoId: track.youtubeId,
              startSeconds: Math.floor(pos),
            });
            playerRef.current.playVideo();
          } else {
            playerRef.current.cueVideoById({
              videoId: track.youtubeId,
              startSeconds: Math.floor(pos),
            });
          }
        } catch {
          // ignore
        }
      } else {
        pendingActionRef.current = {
          videoId: track.youtubeId,
          autoplay: wasPlaying,
          startSeconds: Math.floor(pos),
        };
      }
    } else {
      // Transitioning INTO native audio (leaving Video/Split mode OR returning from remote control)
      const ytPos =
        playerRef.current && playerReadyRef.current
          ? playerRef.current.getCurrentTime?.() ?? currentTimeRef.current
          : currentTimeRef.current;
      const pos = Math.max(0, ytPos);
      const wasPlaying = isPlayingRef.current;

      intentionalPauseRef.current = true;
      try {
        playerRef.current?.pauseVideo();
      } catch {
        // ignore
      }

      setCurrentTime(pos);
      currentTimeRef.current = pos;
      nativeLoadedYoutubeIdRef.current = track.youtubeId;
      window.SoundtrackAndroidNative?.nativeLoadTrack?.(
        track.youtubeId,
        track.title,
        track.artist,
        track.coverUrl,
        pos,
        wasPlaying,
        volumeRef.current,
        isMutedRef.current
      );
    }
  }, [hasNativeAudio, useNativeAudio]);

  const loadAndPlayVideo = useCallback(
    (youtubeId: string, startSeconds = 0, trackMeta?: TrackItem) => {
      if (!isValidYouTubeId(youtubeId)) return;
      cancelVolumeFade();
      // In Remote Control mode, never start local audio — just cue silently and mirror UI state
      if (isRemoteControllingRef.current) {
        setIsPlaying(true);
        setIsBuffering(false);
        if (playerRef.current && playerReadyRef.current) {
          try {
            loadedVideoIdRef.current = youtubeId;
            playerRef.current.cueVideoById({
              videoId: youtubeId,
              startSeconds: Math.floor(startSeconds),
            });
          } catch {
            // ignore
          }
        } else {
          pendingActionRef.current = {
            videoId: youtubeId,
            autoplay: false,
            startSeconds: Math.floor(startSeconds),
          };
        }
        return;
      }

      // On Android APK (outside Video/Split stage), use native Media3 ExoPlayer for true background audio
      if (useNativeAudioRef.current) {
        intentionalPauseRef.current = false;
        setIsBuffering(true);
        try {
          playerRef.current?.pauseVideo();
        } catch {
          // ignore
        }
        const meta =
          trackMeta ??
          (currentTrackRef.current?.youtubeId === youtubeId
            ? currentTrackRef.current
            : tracksRef.current.find((t) => t.youtubeId === youtubeId));
        nativeLoadedYoutubeIdRef.current = youtubeId;
        window.SoundtrackAndroidNative?.nativeLoadTrack?.(
          youtubeId,
          meta?.title ?? "Soundtrack",
          meta?.artist ?? "",
          meta?.coverUrl ?? "",
          startSeconds,
          true,
          volumeRef.current,
          isMutedRef.current
        );
        return;
      }

      isSwitchingVideoRef.current = true;
      switchingVideoStartedAtRef.current = performance.now();
      mediaClockAnchorRef.current = {
        mediaTime: Math.max(0, startSeconds),
        perfNow: performance.now(),
        lastYtRaw: -1,
      };
      setIsBuffering(true);
      intentionalPauseRef.current = false;
      if (playerRef.current && playerReadyRef.current) {
        try {
          playerRef.current.setVolume(isMutedRef.current ? 0 : volumeRef.current);
          loadedVideoIdRef.current = youtubeId;
          if (startSeconds > 0) {
            playerRef.current.loadVideoById({ videoId: youtubeId, startSeconds });
          } else {
            playerRef.current.loadVideoById(youtubeId);
          }
          playerRef.current.playVideo();
        } catch {
          isSwitchingVideoRef.current = false;
          setIsBuffering(false);
        }
      } else {
        pendingActionRef.current = { videoId: youtubeId, autoplay: true, startSeconds };
      }
    },
    [cancelVolumeFade]
  );

  const startTrackAndQueue = useCallback(
    (
      firstTrack: TrackItem,
      upcomingTracks: TrackItem[],
      sourceName?: string,
      openStage = false
    ) => {
      if (lastTrackIdRef.current && lastTrackIdRef.current !== firstTrack.id) {
        flushPlayEvent(lastTrackIdRef.current, false);
        setLyrics(null);
      }
      if (currentTrackRef.current && currentTrackRef.current.id !== firstTrack.id) {
        const prevCurr = currentTrackRef.current;
        setHistory((prev) =>
          [prevCurr, ...prev.filter((t) => t.id !== prevCurr.id)].slice(0, 25)
        );
      }

      resumeSeekSecRef.current = 0;
      lastTrackIdRef.current = firstTrack.id;
      setCurrentTrack(firstTrack);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(firstTrack.durationSec || 0);
      durationRef.current = firstTrack.durationSec || 0;

      if (sourceName) {
        setQueueSourceName(sourceName);
      }

      setQueueEntries(toQueueEntries(upcomingTracks));

      if (openStage) {
        setIsNowPlayingOpen(true);
      }

      loadAndPlayVideo(firstTrack.youtubeId, 0);
      emitLiveSync("track_change", {
        currentTrack: firstTrack,
        queue: upcomingTracks,
        queueSourceName: sourceName ?? queueSourceRef.current,
        isPlaying: true,
        positionSec: 0,
        durationSec: firstTrack.durationSec || 0,
      });
    },
    [flushPlayEvent, loadAndPlayVideo, emitLiveSync]
  );

  const playTrack = useCallback(
    (track: TrackItem, list?: TrackItem[], openStage = false, sourceName?: string) => {
      let upcoming: TrackItem[] | null = null;
      if (list) {
        sourceListRef.current = list;
        if (shuffleRef.current) {
          upcoming = fisherYatesShuffle(list.filter((t) => t.id !== track.id));
        } else {
          const idx = list.findIndex((t) => t.id === track.id);
          upcoming = idx >= 0 ? list.slice(idx + 1) : list.filter((t) => t.id !== track.id);
        }
      }

      if (lastTrackIdRef.current && lastTrackIdRef.current !== track.id) {
        flushPlayEvent(lastTrackIdRef.current, false);
        setLyrics(null);
      }
      if (currentTrackRef.current && currentTrackRef.current.id !== track.id) {
        const prevCurr = currentTrackRef.current;
        setHistory((prev) =>
          [prevCurr, ...prev.filter((t) => t.id !== prevCurr.id)].slice(0, 25)
        );
      }

      resumeSeekSecRef.current = 0;
      lastTrackIdRef.current = track.id;
      setCurrentTrack(track);
      setTracks((prev) => (prev.some((t) => t.id === track.id) ? prev : [track, ...prev]));
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(track.durationSec || 0);
      durationRef.current = track.durationSec || 0;

      if (sourceName) {
        setQueueSourceName(sourceName);
      }
      if (upcoming !== null) {
        setQueueEntries(toQueueEntries(upcoming));
      }
      if (openStage) {
        setIsNowPlayingOpen(true);
      }
      loadAndPlayVideo(track.youtubeId, 0);
      emitLiveSync("track_change", {
        currentTrack: track,
        queue: upcoming ?? queueRef.current,
        queueSourceName: sourceName ?? queueSourceRef.current,
        isPlaying: true,
        positionSec: 0,
        durationSec: track.durationSec || 0,
      });
    },
    [flushPlayEvent, loadAndPlayVideo, emitLiveSync]
  );

  const playListSequential = useCallback(
    (list: TrackItem[], sourceName: string) => {
      if (list.length === 0) return;
      sourceListRef.current = list;
      setShuffle(false);
      shuffleRef.current = false;
      startTrackAndQueue(list[0], list.slice(1), sourceName, false);
    },
    [startTrackAndQueue]
  );

  const playListShuffled = useCallback(
    (list: TrackItem[], sourceName: string) => {
      if (list.length === 0) return;
      sourceListRef.current = list;
      setShuffle(true);
      shuffleRef.current = true;
      const shuffled = fisherYatesShuffle(list);
      startTrackAndQueue(shuffled[0], shuffled.slice(1), sourceName, false);
      showToast(`Tocando ${sourceName} em ordem aleatória (${shuffled.length} faixas)`);
    },
    [startTrackAndQueue, showToast]
  );

  const playFromQueueEntry = useCallback(
    (uid: string) => {
      const idx = queueEntries.findIndex((e) => e.uid === uid);
      if (idx < 0) return;
      const chosen = queueEntries[idx].track;
      const remaining = queueEntries.slice(idx + 1);

      if (currentTrack) {
        flushPlayEvent(currentTrack.id, false);
        if (currentTrack.id !== chosen.id) {
          setLyrics(null);
        }
        setHistory((prev) =>
          [currentTrack, ...prev.filter((t) => t.id !== currentTrack.id)].slice(0, 25)
        );
      }

      resumeSeekSecRef.current = 0;
      lastTrackIdRef.current = chosen.id;
      setCurrentTrack(chosen);
      setQueueEntries(remaining);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(chosen.durationSec || 0);
      durationRef.current = chosen.durationSec || 0;
      loadAndPlayVideo(chosen.youtubeId, 0);
      emitLiveSync("track_change", {
        currentTrack: chosen,
        queue: remaining.map((e) => e.track),
        isPlaying: true,
        positionSec: 0,
        durationSec: chosen.durationSec || 0,
      });
    },
    [queueEntries, currentTrack, flushPlayEvent, loadAndPlayVideo, emitLiveSync]
  );

  const reorderQueue = useCallback(
    (newEntries: QueueEntry[]) => {
      setQueueEntries(newEntries);
      emitLiveSync("queue_change", {
        queue: newEntries.map((e) => e.track),
      });
    },
    [emitLiveSync]
  );

  const moveQueueEntry = useCallback(
    (uid: string, direction: "up" | "down") => {
      setQueueEntries((prev) => {
        const idx = prev.findIndex((e) => e.uid === uid);
        if (idx < 0) return prev;
        const targetIdx = direction === "up" ? idx - 1 : idx + 1;
        if (targetIdx < 0 || targetIdx >= prev.length) return prev;
        const copy = [...prev];
        const [item] = copy.splice(idx, 1);
        copy.splice(targetIdx, 0, item);
        emitLiveSync("queue_change", {
          queue: copy.map((e) => e.track),
        });
        return copy;
      });
    },
    [emitLiveSync]
  );

  const removeFromQueue = useCallback(
    (uid: string) => {
      setQueueEntries((prev) => {
        const next = prev.filter((e) => e.uid !== uid);
        emitLiveSync("queue_change", {
          queue: next.map((e) => e.track),
        });
        return next;
      });
    },
    [emitLiveSync]
  );

  const clearQueue = useCallback(() => {
    setQueueEntries([]);
    emitLiveSync("queue_change", { queue: [] });
  }, [emitLiveSync]);

  const togglePlay = useCallback(() => {
    if (!currentTrack || !isValidYouTubeId(currentTrack.youtubeId)) return;

    const resumeAt = Math.floor(resumeSeekSecRef.current || currentTimeRef.current || 0);

    // Remote Control mode: toggle playback on the active audio device without touching local audio
    if (isRemoteControllingRef.current) {
      const nextPlaying = !isPlaying;
      setIsPlaying(nextPlaying);
      setIsBuffering(false);
      emitLiveSync("play_pause", {
        isPlaying: nextPlaying,
        positionSec: currentTimeRef.current,
      });
      return;
    }

    // Native ExoPlayer mode (Android APK outside Video/Split stage)
    if (useNativeAudioRef.current) {
      if (nativeLoadedYoutubeIdRef.current !== currentTrack.youtubeId) {
        loadAndPlayVideo(currentTrack.youtubeId, resumeAt, currentTrack);
        emitLiveSync("play_pause", { isPlaying: true, positionSec: resumeAt });
        return;
      }

      if (isPlaying) {
        const pausedAt = currentTimeRef.current;
        intentionalPauseRef.current = true;
        setIsPlaying(false);
        setIsBuffering(false);
        savePlaybackSnapshot();
        flushPlayEvent(currentTrack.id, false);
        window.SoundtrackAndroidNative?.nativePause?.(true);
        emitLiveSync("play_pause", { isPlaying: false, positionSec: pausedAt });
      } else {
        intentionalPauseRef.current = false;
        setIsPlaying(true);
        window.SoundtrackAndroidNative?.nativePlay?.();
        emitLiveSync("play_pause", { isPlaying: true, positionSec: currentTimeRef.current });
      }
      return;
    }

    if (!playerRef.current || !playerReadyRef.current) {
      pendingActionRef.current = {
        videoId: currentTrack.youtubeId,
        autoplay: true,
        startSeconds: resumeAt,
      };
      setIsBuffering(true);
      emitLiveSync("play_pause", { isPlaying: true, positionSec: resumeAt });
      return;
    }

    if (loadedVideoIdRef.current !== currentTrack.youtubeId) {
      loadAndPlayVideo(currentTrack.youtubeId, resumeAt);
      emitLiveSync("play_pause", { isPlaying: true, positionSec: resumeAt });
      return;
    }

    if (isPlaying) {
      const pausedAt = playerRef.current.getCurrentTime?.() ?? currentTimeRef.current;
      intentionalPauseRef.current = true;
      setIsPlaying(false);
      setIsBuffering(false);
      savePlaybackSnapshot();
      flushPlayEvent(currentTrack.id, false);
      emitLiveSync("play_pause", { isPlaying: false, positionSec: pausedAt });
      fadeOutAndPause();
    } else {
      cancelVolumeFade();
      intentionalPauseRef.current = false;
      try {
        setIsBuffering(true);
        if (resumeSeekSecRef.current > 0) {
          playerRef.current.seekTo(resumeAt, true);
        }
        playerRef.current.playVideo();
        fadeInOnResume();
      } catch {
        loadAndPlayVideo(currentTrack.youtubeId, resumeAt);
      }
      emitLiveSync("play_pause", {
        isPlaying: true,
        positionSec: playerRef.current.getCurrentTime?.() ?? resumeAt,
      });
    }
  }, [
    currentTrack,
    isPlaying,
    flushPlayEvent,
    loadAndPlayVideo,
    savePlaybackSnapshot,
    emitLiveSync,
    fadeOutAndPause,
    fadeInOnResume,
    cancelVolumeFade,
  ]);

  const nextTrack = useCallback(() => {
    if (!currentTrack) return;
    flushPlayEvent(currentTrack.id, true);
    resumeSeekSecRef.current = 0;

    if (repeat === "one") {
      setCurrentTime(0);
      currentTimeRef.current = 0;
      mediaClockAnchorRef.current = {
        mediaTime: 0,
        perfNow: performance.now(),
        lastYtRaw: 0,
      };
      if (useNativeAudioRef.current) {
        window.SoundtrackAndroidNative?.nativeSeekTo?.(0);
        window.SoundtrackAndroidNative?.nativePlay?.();
      } else if (!isRemoteControllingRef.current) {
        playerRef.current?.seekTo(0, true);
        playerRef.current?.playVideo();
      }
      emitLiveSync("seek", { positionSec: 0, isPlaying: true });
      return;
    }

    if (queueEntries.length > 0) {
      const next = queueEntries[0].track;
      const remaining = queueEntries.slice(1);
      if (currentTrack.id !== next.id) {
        setLyrics(null);
      }
      const nextHist = [
        currentTrack,
        ...historyRef.current.filter((t) => t.id !== currentTrack.id),
      ].slice(0, 25);
      setHistory(nextHist);
      setCurrentTrack(next);
      lastTrackIdRef.current = next.id;
      setQueueEntries(remaining);
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(next.durationSec || 0);
      durationRef.current = next.durationSec || 0;
      loadAndPlayVideo(next.youtubeId, 0);
      emitLiveSync("track_change", {
        currentTrack: next,
        queue: remaining.map((e) => e.track),
        history: nextHist,
        isPlaying: true,
        positionSec: 0,
        durationSec: next.durationSec || 0,
      });
    } else if (repeat === "all") {
      const baseList =
        sourceListRef.current.length > 0 ? sourceListRef.current : tracks;
      if (baseList.length > 0) {
        const cycleList = shuffle ? fisherYatesShuffle(baseList) : baseList;
        startTrackAndQueue(cycleList[0], cycleList.slice(1));
      }
    } else {
      setIsPlaying(false);
      setIsBuffering(false);
      emitLiveSync("play_pause", { isPlaying: false, positionSec: 0 });
    }
  }, [
    currentTrack,
    queueEntries,
    shuffle,
    repeat,
    tracks,
    startTrackAndQueue,
    flushPlayEvent,
    loadAndPlayVideo,
    emitLiveSync,
  ]);

  useEffect(() => {
    let fallbackTimer: ReturnType<typeof setTimeout> | null = null;
    const handler = () => {
      if (isRemoteControllingRef.current) return;
      const localId = getLocalDeviceIdentity().deviceId;
      const isLeaderOrSolo =
        connectedPeersRef.current.length === 0 ||
        !activeLeaderIdRef.current ||
        activeLeaderIdRef.current === localId;
      if (isLeaderOrSolo) {
        nextTrack();
      } else {
        const endedTrackId = currentTrackRef.current?.id;
        fallbackTimer = setTimeout(() => {
          if (currentTrackRef.current?.id === endedTrackId && !isRemoteControllingRef.current) {
            nextTrack();
          }
        }, 1600);
      }
    };
    window.addEventListener("st-track-ended", handler);
    return () => {
      if (fallbackTimer) clearTimeout(fallbackTimer);
      window.removeEventListener("st-track-ended", handler);
    };
  }, [nextTrack]);

  const prevTrack = useCallback(() => {
    resumeSeekSecRef.current = 0;
    if (currentTime > 3) {
      if (useNativeAudioRef.current) {
        window.SoundtrackAndroidNative?.nativeSeekTo?.(0);
      } else if (!isRemoteControllingRef.current) {
        playerRef.current?.seekTo(0, true);
      }
      setCurrentTime(0);
      currentTimeRef.current = 0;
      mediaClockAnchorRef.current = {
        mediaTime: 0,
        perfNow: performance.now(),
        lastYtRaw: 0,
      };
      emitLiveSync("seek", { positionSec: 0 });
      return;
    }
    if (history.length > 0) {
      const [prev, ...rest] = history;
      if (currentTrack && currentTrack.id !== prev.id) {
        setLyrics(null);
      }
      const nextQueue = currentTrack
        ? [currentTrack, ...queueRef.current]
        : queueRef.current;
      if (currentTrack) {
        setQueueEntries((q) => [...toQueueEntries([currentTrack]), ...q]);
      }
      setHistory(rest);
      setCurrentTrack(prev);
      lastTrackIdRef.current = prev.id;
      setCurrentTime(0);
      currentTimeRef.current = 0;
      setDuration(prev.durationSec || 0);
      durationRef.current = prev.durationSec || 0;
      loadAndPlayVideo(prev.youtubeId, 0);
      emitLiveSync("track_change", {
        currentTrack: prev,
        queue: nextQueue,
        history: rest,
        isPlaying: true,
        positionSec: 0,
        durationSec: prev.durationSec || 0,
      });
    }
  }, [currentTime, history, currentTrack, loadAndPlayVideo, emitLiveSync]);

  const seekTo = useCallback(
    (sec: number) => {
      setCurrentTime(sec);
      currentTimeRef.current = sec;
      mediaClockAnchorRef.current = {
        mediaTime: Math.max(0, sec),
        perfNow: performance.now(),
        lastYtRaw: sec,
      };
      if (!isPlaying) {
        resumeSeekSecRef.current = sec;
      }
      if (useNativeAudioRef.current) {
        window.SoundtrackAndroidNative?.nativeSeekTo?.(sec);
      } else if (!isRemoteControllingRef.current) {
        try {
          playerRef.current?.seekTo(sec, true);
        } catch {
          // ignore
        }
      }
      savePlaybackSnapshot();
      emitLiveSync("seek", { positionSec: sec });
    },
    [isPlaying, savePlaybackSnapshot, emitLiveSync]
  );

  const setVolumeLevel = useCallback(
    (vol: number) => {
      cancelVolumeFade();
      const clamped = Math.max(0, Math.min(100, Math.round(vol)));
      setVolume(clamped);
      volumeRef.current = clamped;
      const muted = clamped === 0;
      setIsMuted(muted);
      isMutedRef.current = muted;
      if (useNativeAudioRef.current) {
        window.SoundtrackAndroidNative?.nativeSetVolume?.(clamped, muted);
      } else if (!isRemoteControllingRef.current) {
        try {
          playerRef.current?.setVolume(clamped);
          if (clamped > 0) playerRef.current?.unMute();
        } catch {
          // ignore
        }
      } else {
        emitLiveSync("volume_change", { volume: clamped, isMuted: muted }, false);
      }
    },
    [cancelVolumeFade, emitLiveSync]
  );

  const toggleMute = useCallback(() => {
    cancelVolumeFade();
    const nextMuted = !isMuted;
    setIsMuted(nextMuted);
    isMutedRef.current = nextMuted;
    if (useNativeAudioRef.current) {
      window.SoundtrackAndroidNative?.nativeSetVolume?.(volumeRef.current, nextMuted);
    } else if (!isRemoteControllingRef.current) {
      try {
        if (!nextMuted) {
          playerRef.current?.unMute();
          playerRef.current?.setVolume(volume || 80);
        } else {
          playerRef.current?.mute();
        }
      } catch {
        // ignore
      }
    } else {
      emitLiveSync(
        "volume_change",
        { volume: volumeRef.current, isMuted: nextMuted },
        false
      );
    }
  }, [isMuted, volume, cancelVolumeFade, emitLiveSync]);

  const transferPlaybackToDevice = useCallback(
    (targetDeviceId: string) => {
      const identity = getLocalDeviceIdentity();
      const currentOutputId = audioOutputDeviceIdRef.current ?? identity.deviceId;
      if (targetDeviceId === currentOutputId) return;

      const track = currentTrackRef.current;
      const wasPlaying = isPlayingRef.current;

      if (peerDisconnectTimerRef.current) {
        clearTimeout(peerDisconnectTimerRef.current);
        peerDisconnectTimerRef.current = null;
      }
      const nowMs = Date.now();
      audioOutputChangedAtRef.current = nowMs;
      audioOutputLockUntilRef.current = nowMs + 5000;

      if (targetDeviceId === identity.deviceId) {
        // Pull audio output TO this device
        const pos = Math.max(0, currentTimeRef.current);
        setAudioOutputDeviceId(identity.deviceId);
        setAudioOutputDeviceName(identity.deviceName);
        setAudioOutputPlatform(identity.platform);
        audioOutputDeviceIdRef.current = identity.deviceId;
        audioOutputDeviceNameRef.current = identity.deviceName;
        audioOutputPlatformRef.current = identity.platform;
        isRemoteControllingRef.current = false;
        activeLeaderIdRef.current = identity.deviceId;
        setActiveDeviceName(identity.deviceName);

        if (track && isValidYouTubeId(track.youtubeId)) {
          if (hasNativeAudio && !(isNowPlayingOpen && (stageMode === "video" || stageMode === "split"))) {
            nativeLoadedYoutubeIdRef.current = track.youtubeId;
            window.SoundtrackAndroidNative?.nativeLoadTrack?.(
              track.youtubeId,
              track.title,
              track.artist,
              track.coverUrl,
              pos,
              wasPlaying,
              volumeRef.current,
              isMutedRef.current
            );
          } else if (wasPlaying) {
            resumeSeekSecRef.current = pos > 1 ? pos : 0;
            const player = playerRef.current;
            const ready = playerReadyRef.current;
            const state = player?.getPlayerState?.();
            if (
              player &&
              ready &&
              loadedVideoIdRef.current === track.youtubeId &&
              state !== undefined &&
              state !== -1
            ) {
              try {
                cancelVolumeFade();
                intentionalPauseRef.current = false;
                setIsBuffering(true);
                player.setVolume(isMutedRef.current ? 0 : volumeRef.current);
                if (isMutedRef.current) player.mute();
                else player.unMute();
                player.seekTo(Math.floor(pos), true);
                player.playVideo();
              } catch {
                loadAndPlayVideo(track.youtubeId, Math.floor(pos));
              }
            } else {
              loadAndPlayVideo(track.youtubeId, Math.floor(pos));
            }
          } else {
            resumeSeekSecRef.current = pos;
            if (playerRef.current && playerReadyRef.current) {
              try {
                loadedVideoIdRef.current = track.youtubeId;
                playerRef.current.cueVideoById({
                  videoId: track.youtubeId,
                  startSeconds: Math.floor(pos),
                });
              } catch {
                // ignore
              }
            }
          }
        }

        emitLiveSync(
          "device_transfer",
          {
            audioOutputDeviceId: identity.deviceId,
            audioOutputDeviceName: identity.deviceName,
            audioOutputPlatform: identity.platform,
            isPlaying: wasPlaying,
            positionSec: pos,
          },
          true
        );
        showToast(`Saída de áudio transferida para ${identity.deviceName}`);
        return;
      }

      // Push audio output TO another connected peer
      const targetPeer = connectedPeersRef.current.find(
        (p) => p.deviceId === targetDeviceId
      );
      if (!targetPeer) {
        showToast("Dispositivo não está mais online");
        return;
      }

      const exactPos =
        !isRemoteControllingRef.current &&
        !useNativeAudioRef.current &&
        playerRef.current &&
        playerReadyRef.current
          ? playerRef.current.getCurrentTime?.() ?? currentTimeRef.current
          : currentTimeRef.current;

      // Immediately silence local player (both YT iframe and native ExoPlayer) so there is zero audio overlap/echo
      cancelVolumeFade();
      intentionalPauseRef.current = true;
      window.SoundtrackAndroidNative?.nativeStopAudio?.();
      try {
        playerRef.current?.pauseVideo();
      } catch {
        // ignore
      }

      setAudioOutputDeviceId(targetPeer.deviceId);
      setAudioOutputDeviceName(targetPeer.deviceName);
      setAudioOutputPlatform(targetPeer.platform);
      audioOutputDeviceIdRef.current = targetPeer.deviceId;
      audioOutputDeviceNameRef.current = targetPeer.deviceName;
      audioOutputPlatformRef.current = targetPeer.platform;
      isRemoteControllingRef.current = true;
      activeLeaderIdRef.current = targetPeer.deviceId;
      setActiveDeviceName(targetPeer.deviceName);
      setCurrentTime(exactPos);
      setIsBuffering(false);

      emitLiveSync(
        "device_transfer",
        {
          audioOutputDeviceId: targetPeer.deviceId,
          audioOutputDeviceName: targetPeer.deviceName,
          audioOutputPlatform: targetPeer.platform,
          isPlaying: wasPlaying,
          positionSec: exactPos,
        },
        true
      );
      showToast(`Tocando agora em ${targetPeer.deviceName} · Modo controle remoto`);
    },
    [cancelVolumeFade, loadAndPlayVideo, emitLiveSync, showToast, hasNativeAudio, isNowPlayingOpen, stageMode]
  );

  const toggleShuffle = useCallback(() => {
    setShuffle((prevShuffle) => {
      const nextShuffle = !prevShuffle;
      shuffleRef.current = nextShuffle;

      setQueueEntries((currEntries) => {
        if (currEntries.length <= 1) {
          emitLiveSync("settings_change", {
            shuffle: nextShuffle,
            queue: currEntries.map((e) => e.track),
          });
          return currEntries;
        }
        if (nextShuffle) {
          const shuffled = fisherYatesShuffle(currEntries);
          emitLiveSync("settings_change", {
            shuffle: nextShuffle,
            queue: shuffled.map((e) => e.track),
          });
          return shuffled;
        }
        // Restore natural order from sourceListRef when turning shuffle off
        const base = sourceListRef.current;
        if (base.length === 0) {
          emitLiveSync("settings_change", {
            shuffle: nextShuffle,
            queue: currEntries.map((e) => e.track),
          });
          return currEntries;
        }
        const posMap = new Map<string, number>();
        base.forEach((t, idx) => posMap.set(t.id, idx));
        const currPos = currentTrackRef.current
          ? posMap.get(currentTrackRef.current.id) ?? -1
          : -1;

        const reordered = [...currEntries].sort((a, b) => {
          const pa = posMap.get(a.track.id);
          const pb = posMap.get(b.track.id);
          if (pa === undefined && pb === undefined) return 0;
          if (pa === undefined) return -1;
          if (pb === undefined) return 1;
          const ra = pa > currPos ? pa - currPos : pa + base.length - currPos;
          const rb = pb > currPos ? pb - currPos : pb + base.length - currPos;
          return ra - rb;
        });
        emitLiveSync("settings_change", {
          shuffle: nextShuffle,
          queue: reordered.map((e) => e.track),
        });
        return reordered;
      });

      return nextShuffle;
    });
  }, [emitLiveSync]);

  const cycleRepeat = useCallback(() => {
    setRepeat((r) => {
      const next = r === "off" ? "all" : r === "all" ? "one" : "off";
      repeatRef.current = next;
      emitLiveSync("settings_change", { repeat: next });
      return next;
    });
  }, [emitLiveSync]);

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

  const playNext = useCallback(
    (track: TrackItem) => {
      if (!currentTrackRef.current) {
        playTrack(track);
        showToast(`Tocando agora: ${track.title}`);
        return;
      }
      setQueueEntries((prev) => {
        const next = [...toQueueEntries([track]), ...prev];
        emitLiveSync("queue_change", { queue: next.map((e) => e.track) });
        return next;
      });
      showToast(`Tocar a seguir: ${track.title}`);
    },
    [playTrack, showToast, emitLiveSync]
  );

  const addToQueue = useCallback(
    (track: TrackItem, options?: { openDrawer?: boolean }) => {
      if (!currentTrackRef.current) {
        playTrack(track);
        showToast(`Tocando agora: ${track.title}`);
        return;
      }
      setQueueEntries((prev) => {
        const next = [...prev, ...toQueueEntries([track])];
        emitLiveSync("queue_change", { queue: next.map((e) => e.track) });
        return next;
      });
      if (options?.openDrawer) {
        setIsQueueOpen(true);
      }
      showToast(`Adicionada à fila: ${track.title}`);
    },
    [playTrack, showToast, emitLiveSync]
  );

  const toggleLike = useCallback(
    async (trackId: string) => {
      const res = await fetch(`/api/tracks/${trackId}/like`, { method: "POST" });
      if (!res.ok) return;
      const data = await res.json();
      const updated = data.track as TrackItem;
      setTracks((prev) => prev.map((t) => (t.id === trackId ? updated : t)));
      if (currentTrack?.id === trackId) setCurrentTrack(updated);
      setQueueEntries((prev) =>
        prev.map((e) => (e.track.id === trackId ? { ...e, track: updated } : e))
      );
      setPlaylists((prev) =>
        prev.map((p) => ({
          ...p,
          tracks: p.tracks.map((t) => (t.id === trackId ? updated : t)),
        }))
      );
      liveHandleRef.current?.broadcastCatalog({
        kind: "track_liked",
        track: updated,
      });
      showToast(
        updated.isLiked
          ? `Adicionada às Músicas Curtidas`
          : `Removida das Músicas Curtidas`
      );
    },
    [currentTrack, showToast]
  );

  const replacePlaylistState = useCallback((updated: PlaylistItem | null | undefined) => {
    if (!updated) return;
    const normalized: PlaylistItem = {
      ...updated,
      branches: Array.isArray(updated.branches) ? updated.branches : [],
    };
    setPlaylists((prev) =>
      prev.some((pl) => pl.id === normalized.id)
        ? prev.map((pl) => (pl.id === normalized.id ? normalized : pl))
        : [...prev, normalized]
    );
    liveHandleRef.current?.broadcastCatalog({
      kind: "playlist_updated",
      playlist: normalized,
    });
  }, []);

  const addTrackToPlaylist = useCallback(
    async (playlistId: string, track: TrackItem, branchId?: string) => {
      const targetPl = playlists.find((p) => p.id === playlistId);
      const res = await fetch(`/api/playlists/${playlistId}/tracks`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ trackId: track.id, branchId }),
      });
      if (!res.ok) return;
      const data = await res.json();
      if (data.playlist) {
        replacePlaylistState(data.playlist);
      } else {
        setPlaylists((prev) =>
          prev.map((pl) => {
            if (pl.id !== playlistId) return pl;
            const hasTrack = pl.tracks.some((t) => t.id === track.id);
            return {
              ...pl,
              tracks: hasTrack ? pl.tracks : [...pl.tracks, track],
            };
          })
        );
      }
      if (branchId && targetPl) {
        const br = targetPl.branches.find((b) => b.id === branchId);
        showToast(
          `Adicionada em ${targetPl.name}${br ? ` • ${br.name}` : ""}`
        );
      } else if (targetPl) {
        showToast(`Adicionada à playlist "${targetPl.name}"`);
      }
    },
    [playlists, replacePlaylistState, showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    async (playlistId: string, trackId: string) => {
      const targetPl = playlists.find((p) => p.id === playlistId);
      const res = await fetch(
        `/api/playlists/${playlistId}/tracks?trackId=${encodeURIComponent(trackId)}`,
        { method: "DELETE" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.playlist) {
        replacePlaylistState(data.playlist);
      }
      if (targetPl) {
        showToast(`Removida de "${targetPl.name}"`);
      }
    },
    [playlists, replacePlaylistState, showToast]
  );

  const createQuickPlaylistWithTrack = useCallback(
    async (name: string, track: TrackItem): Promise<PlaylistItem | null> => {
      const trimmed = name.trim();
      if (!trimmed) return null;
      const res = await fetch("/api/playlists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: trimmed,
          initialTrackIds: [track.id],
        }),
      });
      if (!res.ok) return null;
      const data = await res.json();
      if (data.playlist) {
        const created: PlaylistItem = {
          ...data.playlist,
          branches: Array.isArray(data.playlist.branches) ? data.playlist.branches : [],
        };
        setPlaylists((prev) => [...prev, created]);
        liveHandleRef.current?.broadcastCatalog({
          kind: "playlist_created",
          playlist: created,
        });
        showToast(`Playlist "${created.name}" criada com "${track.title}"`);
        return created;
      }
      return null;
    },
    [showToast]
  );

  const createBranch = useCallback(
    async (
      playlistId: string,
      payload: {
        name: string;
        description?: string;
        initialMode?: "all" | "empty";
        trackIds?: string[];
      }
    ): Promise<{ branchId: string | null; error?: string }> => {
      const res = await fetch(`/api/playlists/${playlistId}/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      const data = await res.json();
      if (!res.ok) {
        return { branchId: null, error: data.error || "Erro ao criar ramificação" };
      }
      if (data.playlist) {
        replacePlaylistState(data.playlist);
      }
      showToast(`Ramificação "${payload.name}" criada`);
      return { branchId: data.branchId ?? null };
    },
    [replacePlaylistState, showToast]
  );

  const absorbPlaylistAsBranch = useCallback(
    async (
      targetPlaylistId: string,
      sourcePlaylistId: string,
      removeSource = true
    ): Promise<{
      branchId: string | null;
      removedPlaylistId: string | null;
      error?: string;
    }> => {
      const sourcePl = playlists.find((p) => p.id === sourcePlaylistId);
      const targetPl = playlists.find((p) => p.id === targetPlaylistId);
      const res = await fetch(`/api/playlists/${targetPlaylistId}/branches`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          absorbPlaylistId: sourcePlaylistId,
          removeSource,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        return {
          branchId: null,
          removedPlaylistId: null,
          error: data.error || "Erro ao absorver playlist",
        };
      }
      setPlaylists((prev) => {
        const filtered = data.removedPlaylistId
          ? prev.filter((p) => p.id !== data.removedPlaylistId)
          : prev;
        if (!data.playlist) return filtered;
        return filtered.map((p) =>
          p.id === data.playlist.id
            ? {
                ...data.playlist,
                branches: Array.isArray(data.playlist.branches)
                  ? data.playlist.branches
                  : [],
              }
            : p
        );
      });
      if (data.playlist) {
        liveHandleRef.current?.broadcastCatalog({
          kind: "playlist_absorbed",
          playlist: {
            ...data.playlist,
            branches: Array.isArray(data.playlist.branches)
              ? data.playlist.branches
              : [],
          },
          removedPlaylistId: data.removedPlaylistId ?? undefined,
        });
      }
      showToast(
        `"${sourcePl?.name ?? "Playlist"}" absorvida como ramificação de "${
          targetPl?.name ?? "Playlist"
        }"`
      );
      return {
        branchId: data.branchId ?? null,
        removedPlaylistId: data.removedPlaylistId ?? null,
      };
    },
    [playlists, showToast]
  );

  const updateBranch = useCallback(
    async (
      playlistId: string,
      branchId: string,
      payload: {
        name?: string;
        description?: string | null;
        toggleTrackId?: string;
        included?: boolean;
        trackIds?: string[];
      }
    ) => {
      // Optimistic update for instant checkbox toggling in branch edit mode
      if (payload.toggleTrackId !== undefined && payload.included !== undefined) {
        const tid = payload.toggleTrackId;
        const inc = payload.included;
        setPlaylists((prev) =>
          prev.map((pl) => {
            if (pl.id !== playlistId) return pl;
            return {
              ...pl,
              branches: pl.branches.map((br) => {
                if (br.id !== branchId) return br;
                const nextIds = inc
                  ? Array.from(new Set([...br.trackIds, tid]))
                  : br.trackIds.filter((id) => id !== tid);
                return { ...br, trackIds: nextIds };
              }),
            };
          })
        );
      } else if (Array.isArray(payload.trackIds)) {
        const nextIds = payload.trackIds;
        setPlaylists((prev) =>
          prev.map((pl) => {
            if (pl.id !== playlistId) return pl;
            return {
              ...pl,
              branches: pl.branches.map((br) =>
                br.id === branchId ? { ...br, trackIds: nextIds } : br
              ),
            };
          })
        );
      }

      const res = await fetch(
        `/api/playlists/${playlistId}/branches/${branchId}`,
        {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
        }
      );
      if (res.ok) {
        const data = await res.json();
        if (data.playlist) {
          replacePlaylistState(data.playlist);
        }
      }
    },
    [replacePlaylistState]
  );

  const deleteBranch = useCallback(
    async (playlistId: string, branchId: string) => {
      const targetPl = playlists.find((p) => p.id === playlistId);
      const br = targetPl?.branches.find((b) => b.id === branchId);
      const res = await fetch(
        `/api/playlists/${playlistId}/branches/${branchId}`,
        { method: "DELETE" }
      );
      if (!res.ok) return;
      const data = await res.json();
      if (data.playlist) {
        replacePlaylistState(data.playlist);
      }
      showToast(`Ramificação "${br?.name ?? ""}" removida`);
    },
    [playlists, replacePlaylistState, showToast]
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
          liveHandleRef.current?.broadcastCatalog({
            kind: "lyrics_updated",
            trackId: currentTrack.id,
          });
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

  const lastMediaActionAtRef = useRef(0);
  const isPlayingRef = useRef(isPlaying);
  const silentAudioRef = useRef<HTMLAudioElement | null>(null);

  // Silent <audio> anchor ONLY on Desktop Electron so Chromium promotes this frame's MediaSession to Windows SMTC
  // (Never run on Mobile Android/iOS, where a secondary <audio> element competes with WebView/OS audio focus)
  useEffect(() => {
    if (
      typeof window === "undefined" ||
      typeof Audio === "undefined" ||
      !window.soundtrackDesktop?.isDesktop
    ) {
      return;
    }

    const sampleRate = 8000;
    const numSamples = sampleRate;
    const buffer = new ArrayBuffer(44 + numSamples);
    const view = new DataView(buffer);
    const writeStr = (offset: number, str: string) => {
      for (let i = 0; i < str.length; i++) {
        view.setUint8(offset + i, str.charCodeAt(i));
      }
    };
    writeStr(0, "RIFF");
    view.setUint32(4, 36 + numSamples, true);
    writeStr(8, "WAVE");
    writeStr(12, "fmt ");
    view.setUint32(16, 16, true);
    view.setUint16(20, 1, true);
    view.setUint16(22, 1, true);
    view.setUint32(24, sampleRate, true);
    view.setUint32(28, sampleRate, true);
    view.setUint16(32, 1, true);
    view.setUint16(34, 8, true);
    writeStr(36, "data");
    view.setUint32(40, numSamples, true);
    new Uint8Array(buffer, 44).fill(128);

    const blob = new Blob([buffer], { type: "audio/wav" });
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    audio.loop = true;
    // Non-zero, unmuted volume is required for Chromium to register the MediaSession with OS SMTC
    audio.volume = 0.01;
    silentAudioRef.current = audio;

    return () => {
      audio.pause();
      audio.src = "";
      URL.revokeObjectURL(url);
      silentAudioRef.current = null;
    };
  }, []);

  const applyRemotePlaybackRef = useRef<(payload: LivePlaybackPayload) => void>(() => {});
  const applyRemoteCatalogRef = useRef<(payload: LiveCatalogPayload) => void>(() => {});
  const emitLiveSyncRef = useRef(emitLiveSync);

  useEffect(() => {
    emitLiveSyncRef.current = emitLiveSync;
  }, [emitLiveSync]);

  useEffect(() => {
    applyRemotePlaybackRef.current = (payload: LivePlaybackPayload) => {
    if (!payload.currentTrack || !isValidYouTubeId(payload.currentTrack.youtubeId)) {
      return;
    }

    const localIdentity = getLocalDeviceIdentity();
    const prevSeq = lastRemoteSeqByDeviceRef.current.get(payload.deviceId) ?? -1;
    if (
      payload.reason !== "peer_welcome" &&
      payload.reason !== "device_transfer" &&
      payload.seq <= prevSeq
    ) {
      return;
    }
    lastRemoteSeqByDeviceRef.current.set(payload.deviceId, payload.seq);

    const rawTargetOutputId = payload.audioOutputDeviceId ?? payload.deviceId;
    const rawTargetOutputName = payload.audioOutputDeviceName ?? payload.deviceName;
    const rawTargetOutputPlatform = payload.audioOutputPlatform ?? payload.platform;
    const currentOutputId = audioOutputDeviceIdRef.current ?? localIdentity.deviceId;
    const nowMs = Date.now();
    const isLocked = nowMs < audioOutputLockUntilRef.current;

    let targetOutputId = rawTargetOutputId;
    let targetOutputName = rawTargetOutputName;
    let targetOutputPlatform = rawTargetOutputPlatform;

    if (payload.reason === "device_transfer") {
      const prevTransferSeq =
        lastTransferSeqByDeviceRef.current.get(payload.deviceId) ?? -1;
      if (payload.seq <= prevTransferSeq) {
        return;
      }
      lastTransferSeqByDeviceRef.current.set(payload.deviceId, payload.seq);
      audioOutputChangedAtRef.current = nowMs;
      audioOutputLockUntilRef.current = nowMs + 5000;
    } else if (rawTargetOutputId !== currentOutputId) {
      // Never allow passive messages or in-flight commands to override an explicit recent device transfer lock
      if (isLocked) {
        if (payload.reason === "heartbeat" || payload.reason === "peer_welcome") {
          return;
        }
        targetOutputId = currentOutputId;
        targetOutputName = audioOutputDeviceNameRef.current ?? localIdentity.deviceName;
        targetOutputPlatform = audioOutputPlatformRef.current ?? localIdentity.platform;
      } else if (payload.reason === "heartbeat") {
        // Paused heartbeats never take audio ownership
        if (!payload.isPlaying) {
          return;
        }
        // If this device is actively playing locally, only yield if a remote peer is actively playing with a newer seq
        const localActivelyOwns =
          currentOutputId === localIdentity.deviceId && isPlayingRef.current;
        if (localActivelyOwns && payload.seq < syncSeqRef.current) {
          return;
        }
        audioOutputChangedAtRef.current = nowMs;
      } else if (payload.reason === "peer_welcome") {
        // Do not let a welcoming peer hijack this device if this device is already actively playing locally
        if (currentOutputId === localIdentity.deviceId && isPlayingRef.current) {
          return;
        }
        audioOutputChangedAtRef.current = nowMs;
      } else {
        audioOutputChangedAtRef.current = nowMs;
      }
    }

    liveSyncReceivedRef.current = true;
    if (payload.seq >= syncSeqRef.current) {
      syncSeqRef.current = payload.seq;
    }

    if (peerDisconnectTimerRef.current && targetOutputId === localIdentity.deviceId) {
      clearTimeout(peerDisconnectTimerRef.current);
      peerDisconnectTimerRef.current = null;
    }

    const shouldPlayLocally = targetOutputId === localIdentity.deviceId;

    setAudioOutputDeviceId(targetOutputId);
    setAudioOutputDeviceName(targetOutputName);
    setAudioOutputPlatform(targetOutputPlatform);
    audioOutputDeviceIdRef.current = targetOutputId;
    audioOutputDeviceNameRef.current = targetOutputName;
    audioOutputPlatformRef.current = targetOutputPlatform;
    isRemoteControllingRef.current = !shouldPlayLocally;

    activeLeaderIdRef.current = targetOutputId;
    setActiveDeviceName(targetOutputName);
    suppressBroadcastUntilRef.current = Date.now() + 900;

    // Volume / Mute sync (remote control <-> active audio output)
    if (typeof payload.volume === "number" || typeof payload.isMuted === "boolean") {
      const nextVol =
        typeof payload.volume === "number"
          ? Math.max(0, Math.min(100, Math.round(payload.volume)))
          : volumeRef.current;
      const nextMuted =
        typeof payload.isMuted === "boolean" ? payload.isMuted : isMutedRef.current;

      if (payload.reason === "volume_change" || !shouldPlayLocally) {
        setVolume(nextVol);
        volumeRef.current = nextVol;
        setIsMuted(nextMuted);
        isMutedRef.current = nextMuted;
        if (shouldPlayLocally && useNativeAudioRef.current) {
          window.SoundtrackAndroidNative?.nativeSetVolume?.(nextVol, nextMuted);
        } else if (shouldPlayLocally && playerRef.current && playerReadyRef.current) {
          cancelVolumeFade();
          try {
            if (nextMuted || nextVol === 0) {
              playerRef.current.mute();
            } else {
              playerRef.current.unMute();
              playerRef.current.setVolume(nextVol);
            }
          } catch {
            // ignore
          }
        }
      }
    }

    if (payload.reason === "volume_change") {
      return;
    }

    const incomingTrack = payload.currentTrack;
    setTracks((prev) => {
      const existingIdx = prev.findIndex((t) => t.id === incomingTrack.id);
      if (existingIdx === -1) {
        return [incomingTrack, ...prev];
      }
      const existing = prev[existingIdx];
      if (
        existing.youtubeId === incomingTrack.youtubeId &&
        existing.isLiked === incomingTrack.isLiked &&
        existing.title === incomingTrack.title &&
        existing.artist === incomingTrack.artist &&
        existing.coverUrl === incomingTrack.coverUrl &&
        existing.durationSec === incomingTrack.durationSec
      ) {
        return prev;
      }
      const copy = [...prev];
      copy[existingIdx] = incomingTrack;
      return copy;
    });

    if (Array.isArray(payload.queue)) {
      setQueueEntries(toQueueEntries(payload.queue));
      sourceListRef.current = [incomingTrack, ...payload.queue];
    }
    if (Array.isArray(payload.history)) {
      setHistory(payload.history);
    }
    if (payload.queueSourceName) {
      setQueueSourceName(payload.queueSourceName);
    }
    setShuffle(Boolean(payload.shuffle));
    shuffleRef.current = Boolean(payload.shuffle);
    setRepeat(payload.repeat);
    repeatRef.current = payload.repeat;

    const targetSec = Math.max(
      0,
      payload.positionSec + (payload.isPlaying ? 0.08 : 0)
    );
    if (payload.durationSec > 0) {
      setDuration(payload.durationSec);
      durationRef.current = payload.durationSec;
    }

    const isDifferentTrack =
      !currentTrackRef.current ||
      currentTrackRef.current.youtubeId !== incomingTrack.youtubeId ||
      currentTrackRef.current.id !== incomingTrack.id;

    // REMOTE CONTROL MODE: Another device owns audio output — silence local YT player & native ExoPlayer
    if (!shouldPlayLocally) {
      if (cloudPersistTimerRef.current) {
        clearTimeout(cloudPersistTimerRef.current);
        cloudPersistTimerRef.current = null;
      }
      cancelVolumeFade();
      intentionalPauseRef.current = true;
      isSwitchingVideoRef.current = false;
      window.SoundtrackAndroidNative?.nativeStopAudio?.();
      try {
        playerRef.current?.pauseVideo();
      } catch {
        // ignore
      }

      if (isDifferentTrack) {
        setLyrics(null);
        setCurrentTrack(incomingTrack);
        lastTrackIdRef.current = incomingTrack.id;
        if (playerRef.current && playerReadyRef.current) {
          try {
            loadedVideoIdRef.current = incomingTrack.youtubeId;
            playerRef.current.cueVideoById({
              videoId: incomingTrack.youtubeId,
              startSeconds: Math.floor(targetSec),
            });
          } catch {
            // ignore
          }
        } else {
          pendingActionRef.current = {
            videoId: incomingTrack.youtubeId,
            autoplay: false,
            startSeconds: Math.floor(targetSec),
          };
        }
      }

      setIsPlaying(Boolean(payload.isPlaying));
      setIsBuffering(false);
      const drift = Math.abs(currentTimeRef.current - targetSec);
      if (
        isDifferentTrack ||
        payload.reason === "seek" ||
        payload.reason === "play_pause" ||
        payload.reason === "device_transfer" ||
        payload.reason === "peer_welcome" ||
        drift > 1.2
      ) {
        setCurrentTime(targetSec);
        currentTimeRef.current = targetSec;
        resumeSeekSecRef.current = payload.isPlaying ? 0 : targetSec;
      }
      return;
    }

    // THIS DEVICE IS THE ACTIVE AUDIO OUTPUT (transferred here or controlled remotely)
    if (payload.reason === "device_transfer") {
      showToast(`Tocando agora em ${localIdentity.deviceName}`);
    }

    if (isDifferentTrack) {
      setLyrics(null);
      setCurrentTrack(incomingTrack);
      lastTrackIdRef.current = incomingTrack.id;
      setCurrentTime(targetSec);
      currentTimeRef.current = targetSec;
      mediaClockAnchorRef.current = {
        mediaTime: targetSec,
        perfNow: performance.now(),
        lastYtRaw: -1,
      };

      if (useNativeAudioRef.current) {
        nativeLoadedYoutubeIdRef.current = incomingTrack.youtubeId;
        setIsPlaying(Boolean(payload.isPlaying));
        setIsBuffering(Boolean(payload.isPlaying));
        window.SoundtrackAndroidNative?.nativeLoadTrack?.(
          incomingTrack.youtubeId,
          incomingTrack.title,
          incomingTrack.artist,
          incomingTrack.coverUrl,
          targetSec,
          Boolean(payload.isPlaying),
          volumeRef.current,
          isMutedRef.current
        );
        return;
      }

      if (payload.isPlaying) {
        resumeSeekSecRef.current = targetSec > 1.5 ? targetSec : 0;
        loadAndPlayVideo(incomingTrack.youtubeId, Math.floor(targetSec));
      } else {
        resumeSeekSecRef.current = targetSec;
        setIsPlaying(false);
        setIsBuffering(false);
        if (playerRef.current && playerReadyRef.current) {
          try {
            loadedVideoIdRef.current = incomingTrack.youtubeId;
            playerRef.current.cueVideoById({
              videoId: incomingTrack.youtubeId,
              startSeconds: Math.floor(targetSec),
            });
          } catch {
            // ignore
          }
        } else {
          pendingActionRef.current = {
            videoId: incomingTrack.youtubeId,
            autoplay: false,
            startSeconds: Math.floor(targetSec),
          };
        }
      }
      return;
    }

    // Same track already selected locally: synchronize play/pause and timestamp
    if (useNativeAudioRef.current) {
      if (
        payload.isPlaying &&
        (!isPlayingRef.current || payload.reason === "device_transfer")
      ) {
        intentionalPauseRef.current = false;
        setCurrentTime(targetSec);
        currentTimeRef.current = targetSec;
        setIsPlaying(true);
        if (nativeLoadedYoutubeIdRef.current !== incomingTrack.youtubeId) {
          nativeLoadedYoutubeIdRef.current = incomingTrack.youtubeId;
          window.SoundtrackAndroidNative?.nativeLoadTrack?.(
            incomingTrack.youtubeId,
            incomingTrack.title,
            incomingTrack.artist,
            incomingTrack.coverUrl,
            targetSec,
            true,
            volumeRef.current,
            isMutedRef.current
          );
        } else {
          if (Math.abs(currentTimeRef.current - targetSec) > 1.5) {
            window.SoundtrackAndroidNative?.nativeSeekTo?.(targetSec);
          }
          window.SoundtrackAndroidNative?.nativePlay?.();
        }
      } else if (!payload.isPlaying && isPlayingRef.current) {
        intentionalPauseRef.current = true;
        setIsPlaying(false);
        setIsBuffering(false);
        setCurrentTime(targetSec);
        currentTimeRef.current = targetSec;
        window.SoundtrackAndroidNative?.nativePause?.(true);
        window.SoundtrackAndroidNative?.nativeSeekTo?.(targetSec);
      } else {
        const maxAllowedDrift = payload.reason === "seek" ? 0.9 : 2.8;
        if (Math.abs(currentTimeRef.current - targetSec) > maxAllowedDrift) {
          setCurrentTime(targetSec);
          currentTimeRef.current = targetSec;
          window.SoundtrackAndroidNative?.nativeSeekTo?.(targetSec);
        }
      }
      return;
    }

    const player = playerRef.current;
    const ready = playerReadyRef.current;

    if (
      payload.isPlaying &&
      (!isPlayingRef.current || payload.reason === "device_transfer")
    ) {
      cancelVolumeFade();
      setCurrentTime(targetSec);
      currentTimeRef.current = targetSec;
      mediaClockAnchorRef.current = {
        mediaTime: targetSec,
        perfNow: performance.now(),
        lastYtRaw: targetSec,
      };
      resumeSeekSecRef.current = targetSec > 1.5 ? targetSec : 0;
      if (player && ready && loadedVideoIdRef.current === incomingTrack.youtubeId) {
        try {
          const actual = player.getCurrentTime?.() ?? 0;
          if (Math.abs(actual - targetSec) > 1.5) {
            player.seekTo(targetSec, true);
          }
          player.playVideo();
          fadeInOnResume();
        } catch {
          loadAndPlayVideo(incomingTrack.youtubeId, Math.floor(targetSec));
        }
      } else {
        loadAndPlayVideo(incomingTrack.youtubeId, Math.floor(targetSec));
      }
    } else if (!payload.isPlaying && isPlayingRef.current) {
      intentionalPauseRef.current = true;
      setIsPlaying(false);
      setIsBuffering(false);
      setCurrentTime(targetSec);
      currentTimeRef.current = targetSec;
      mediaClockAnchorRef.current = {
        mediaTime: targetSec,
        perfNow: performance.now(),
        lastYtRaw: targetSec,
      };
      resumeSeekSecRef.current = targetSec;
      fadeOutAndPause(() => {
        if (player && ready) {
          try {
            player.seekTo(targetSec, true);
          } catch {
            // ignore
          }
        }
      });
    } else {
      const localPos =
        ready && player
          ? player.getCurrentTime?.() ?? currentTimeRef.current
          : currentTimeRef.current;
      const maxAllowedDrift = payload.reason === "seek" ? 0.9 : 2.8;
      if (Math.abs(localPos - targetSec) > maxAllowedDrift) {
        setCurrentTime(targetSec);
        currentTimeRef.current = targetSec;
        mediaClockAnchorRef.current = {
          mediaTime: targetSec,
          perfNow: performance.now(),
          lastYtRaw: targetSec,
        };
        if (!payload.isPlaying) {
          resumeSeekSecRef.current = targetSec;
        }
        if (player && ready && loadedVideoIdRef.current === incomingTrack.youtubeId) {
          try {
            player.seekTo(targetSec, true);
          } catch {
            // ignore
          }
        }
      }
    }
    };

    applyRemoteCatalogRef.current = (payload: LiveCatalogPayload) => {
    if (payload.kind === "track_liked" && payload.track) {
      const updated = payload.track;
      setTracks((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      if (currentTrackRef.current?.id === updated.id) {
        setCurrentTrack(updated);
      }
      setQueueEntries((prev) =>
        prev.map((e) => (e.track.id === updated.id ? { ...e, track: updated } : e))
      );
      setPlaylists((prev) =>
        prev.map((p) => ({
          ...p,
          tracks: p.tracks.map((t) => (t.id === updated.id ? updated : t)),
        }))
      );
    } else if (
      (payload.kind === "playlist_updated" || payload.kind === "playlist_created") &&
      payload.playlist
    ) {
      const pl = payload.playlist;
      setPlaylists((prev) =>
        prev.some((p) => p.id === pl.id)
          ? prev.map((p) => (p.id === pl.id ? pl : p))
          : [...prev, pl]
      );
    } else if (payload.kind === "playlist_absorbed" && payload.playlist) {
      const pl = payload.playlist;
      setPlaylists((prev) => {
        const filtered = payload.removedPlaylistId
          ? prev.filter((p) => p.id !== payload.removedPlaylistId)
          : prev;
        return filtered.some((p) => p.id === pl.id)
          ? filtered.map((p) => (p.id === pl.id ? pl : p))
          : [...filtered, pl];
      });
    } else if (
      payload.kind === "lyrics_updated" &&
      payload.trackId &&
      currentTrackRef.current?.id === payload.trackId
    ) {
      fetch(`/api/lyrics?trackId=${encodeURIComponent(payload.trackId)}`)
        .then((r) => r.json())
        .then((d) => {
          if (d.lyrics) setLyrics(d.lyrics);
        })
        .catch(() => {});
    } else if (payload.kind === "stats_updated") {
      window.dispatchEvent(new CustomEvent("st-stats-updated"));
    }
  };
  });

  // Mount-only Supabase Realtime Live Connection: never tears down or drops Presence on state changes
  useEffect(() => {
    const handle = createLiveConnection({
      onPlaybackSync: (payload) => applyRemotePlaybackRef.current(payload),
      onCatalogSync: (payload) => applyRemoteCatalogRef.current(payload),
      onPeersChange: (peers, hasSynced) => {
        setConnectedPeers(peers);
        const localIdentity = getLocalDeviceIdentity();
        const currentOutputId = audioOutputDeviceIdRef.current;

        if (currentOutputId && currentOutputId !== localIdentity.deviceId) {
          const ownerOnline = peers.some((p) => p.deviceId === currentOutputId);
          if (ownerOnline) {
            if (peerDisconnectTimerRef.current) {
              clearTimeout(peerDisconnectTimerRef.current);
              peerDisconnectTimerRef.current = null;
            }
          } else if (hasSynced && !peerDisconnectTimerRef.current) {
            // Only start grace period (10s) after Presence initial sync has completed,
            // so transient WebSocket/Presence hiccups never ping-pong audio back locally
            const missingOutputId = currentOutputId;
            peerDisconnectTimerRef.current = setTimeout(() => {
              peerDisconnectTimerRef.current = null;
              const stillMissing = !connectedPeersRef.current.some(
                (p) => p.deviceId === missingOutputId
              );
              if (stillMissing && audioOutputDeviceIdRef.current === missingOutputId) {
                const id = getLocalDeviceIdentity();
                setAudioOutputDeviceId(id.deviceId);
                setAudioOutputDeviceName(id.deviceName);
                setAudioOutputPlatform(id.platform);
                audioOutputDeviceIdRef.current = id.deviceId;
                audioOutputDeviceNameRef.current = id.deviceName;
                audioOutputPlatformRef.current = id.platform;
                isRemoteControllingRef.current = false;
                audioOutputChangedAtRef.current = Date.now();
                setIsPlaying(false);
                resumeSeekSecRef.current = currentTimeRef.current;
              }
            }, 10000);
          }
        } else if (peerDisconnectTimerRef.current) {
          clearTimeout(peerDisconnectTimerRef.current);
          peerDisconnectTimerRef.current = null;
        }
      },
      onStatusChange: setLiveStatus,
      onPeerStateRequest: () => {
        const localId = getLocalDeviceIdentity().deviceId;
        const isAudioOwner =
          !isRemoteControllingRef.current &&
          (audioOutputDeviceIdRef.current === localId ||
            (!audioOutputDeviceIdRef.current && isPlayingRef.current));
        if (isAudioOwner && currentTrackRef.current && isPlayingRef.current) {
          emitLiveSyncRef.current("peer_welcome", undefined, false);
        }
      },
    });

    liveHandleRef.current = handle;
    return () => {
      if (peerDisconnectTimerRef.current) {
        clearTimeout(peerDisconnectTimerRef.current);
        peerDisconnectTimerRef.current = null;
      }
      liveHandleRef.current = null;
      handle?.dispose();
    };
  }, []);

  // Periodic Live Heartbeat + Cloud Position Checkpoint while playing as active audio output
  useEffect(() => {
    if (!isPlaying) return;
    const interval = setInterval(() => {
      if (isRemoteControllingRef.current) {
        return;
      }
      if (currentTrackRef.current) {
        emitLiveSync("heartbeat", undefined, true);
      }
    }, 3500);
    return () => clearInterval(interval);
  }, [isPlaying, emitLiveSync]);

  // Desktop Electron + Android Native Media Service bridge + OS MediaSession integration
  useEffect(() => {
    isPlayingRef.current = isPlaying;
    const statePayload = {
      title: currentTrack?.title ?? "",
      artist: currentTrack?.artist ?? "",
      isPlaying,
      hasTrack: Boolean(currentTrack),
      coverUrl: currentTrack?.coverUrl ?? "",
      positionMs: Math.round(Math.max(0, currentTimeRef.current) * 1000),
      durationMs: Math.round(Math.max(0, durationRef.current) * 1000),
    };

    window.soundtrackDesktop?.syncPlaybackState(statePayload);
    if (!useNativeAudio) {
      try {
        if (isRemoteControlling) {
          window.SoundtrackAndroidNative?.stopPlaybackService?.();
        } else {
          window.SoundtrackAndroidNative?.syncPlaybackState?.(
            JSON.stringify(statePayload)
          );
        }
      } catch {
        // ignore native bridge serialization error
      }
    }

    const silentAudio = silentAudioRef.current;
    if (silentAudio) {
      if (currentTrack && isPlaying && !isRemoteControlling && !useNativeAudio) {
        silentAudio.play().catch(() => {
          // Ignore autoplay restriction before user gesture
        });
      } else {
        silentAudio.pause();
      }
    }
  }, [currentTrack, isPlaying, isRemoteControlling, useNativeAudio]);

  useEffect(() => {
    const canHandleMediaEvent = () => {
      const now = Date.now();
      if (now - lastMediaActionAtRef.current < 220) return false;
      lastMediaActionAtRef.current = now;
      return true;
    };

    const handleCommand = (cmd: string) => {
      if (!canHandleMediaEvent()) return;
      if (cmd === "play-pause" || cmd === "toggle") {
        togglePlay();
      } else if (cmd === "play") {
        if (!isPlayingRef.current) togglePlay();
      } else if (cmd === "pause" || cmd === "stop") {
        if (isPlayingRef.current) togglePlay();
      } else if (cmd === "next") {
        nextTrack();
      } else if (cmd === "prev") {
        prevTrack();
      } else if (cmd.startsWith("seek:")) {
        const sec = Number(cmd.slice(5));
        if (Number.isFinite(sec) && sec >= 0) {
          seekTo(sec);
        }
      }
    };

    const unsubscribe = window.soundtrackDesktop?.onMediaCommand(handleCommand);
    const onAndroidMediaCmd = (e: Event) => {
      const detail = (e as CustomEvent<string>).detail;
      if (typeof detail === "string") {
        handleCommand(detail);
      }
    };
    window.addEventListener("st-native-media-command", onAndroidMediaCmd);

    if (typeof navigator !== "undefined" && "mediaSession" in navigator) {
      const ms = navigator.mediaSession;
      try {
        ms.playbackState = isPlaying ? "playing" : currentTrack ? "paused" : "none";
        if (currentTrack && typeof MediaMetadata !== "undefined") {
          let artworkUrl = currentTrack.coverUrl;
          if (artworkUrl) {
            try {
              artworkUrl = new URL(artworkUrl, window.location.origin).href;
            } catch {
              // Keep original URL if invalid
            }
          }
          ms.metadata = new MediaMetadata({
            title: currentTrack.title,
            artist: currentTrack.artist,
            album: currentTrack.album || "Soundtrack",
            artwork: artworkUrl
              ? [
                  {
                    src: artworkUrl,
                    sizes: "512x512",
                  },
                ]
              : [],
          });
        } else {
          ms.metadata = null;
        }
        ms.setActionHandler("play", () => {
          if (!isPlayingRef.current && canHandleMediaEvent()) togglePlay();
        });
        ms.setActionHandler("pause", () => {
          if (isPlayingRef.current && canHandleMediaEvent()) togglePlay();
        });
        ms.setActionHandler("stop", () => {
          if (isPlayingRef.current && canHandleMediaEvent()) togglePlay();
        });
        ms.setActionHandler("nexttrack", () => {
          if (canHandleMediaEvent()) nextTrack();
        });
        ms.setActionHandler("previoustrack", () => {
          if (canHandleMediaEvent()) prevTrack();
        });
        ms.setActionHandler("seekto", (details) => {
          if (typeof details.seekTime === "number") {
            seekTo(details.seekTime);
          }
        });
      } catch {
        // Ignore MediaSession unsupported action errors
      }
    }

    return () => {
      unsubscribe?.();
      window.removeEventListener("st-native-media-command", onAndroidMediaCmd);
    };
  }, [currentTrack, isPlaying, togglePlay, nextTrack, prevTrack, seekTo]);

  useEffect(() => {
    const refreshFeatured = () => {
      fetch(`/api/stats?range=all&t=${Date.now()}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (Array.isArray(d?.topTracks)) {
            const ids = (d.topTracks as Array<{ track?: { id?: string } }>)
              .map((item) => item?.track?.id)
              .filter((id): id is string => Boolean(id));
            if (ids.length > 0) {
              setFeaturedTrackIds(ids.slice(0, 6));
            }
          }
        })
        .catch(() => {});
    };
    window.addEventListener("st-stats-updated", refreshFeatured);
    return () => window.removeEventListener("st-stats-updated", refreshFeatured);
  }, []);

  useEffect(() => {
    if (
      typeof navigator === "undefined" ||
      !("mediaSession" in navigator) ||
      typeof navigator.mediaSession.setPositionState !== "function"
    ) {
      return;
    }
    if (!currentTrack || duration <= 0) return;
    try {
      navigator.mediaSession.setPositionState({
        duration,
        playbackRate: 1,
        position: Math.min(duration, Math.max(0, currentTime)),
      });
    } catch {
      // Ignore unsupported position state
    }
  }, [currentTrack, duration, currentTime]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && contextMenuState) {
        setContextMenuState(null);
        return;
      }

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
  }, [
    contextMenuState,
    togglePlay,
    toggleVideoMode,
    toggleLyricsMode,
    toggleSplitMode,
    seekTo,
    duration,
    currentTime,
  ]);

  return (
    <PlayerContext.Provider
      value={{
        tracks,
        featuredTracks,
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
        toastMessage,
        showToast,
        contextMenuState,
        openTrackContextMenu,
        closeTrackContextMenu,
        playTrack,
        playListSequential,
        playListShuffled,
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
        playNext,
        addToQueue,
        toggleLike,
        addTrackToPlaylist,
        removeTrackFromPlaylist,
        createQuickPlaylistWithTrack,
        createBranch,
        absorbPlaylistAsBranch,
        updateBranch,
        deleteBranch,
        refreshLyrics,
        liveStatus,
        connectedPeers,
        activeDeviceName,
        localDeviceId,
        localDeviceName,
        localPlatform,
        audioOutputDeviceId,
        audioOutputDeviceName,
        audioOutputPlatform,
        isRemoteControlling,
        availableDevices,
        transferPlaybackToDevice,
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
