import { createClient, type RealtimeChannel, type SupabaseClient } from "@supabase/supabase-js";
import type { LivePeerDevice, PlaylistItem, TrackItem } from "./types";

const SUPABASE_URL =
  process.env.NEXT_PUBLIC_SUPABASE_URL ||
  "https://loaaulihkvknzmfbgfam.supabase.co";

const SUPABASE_PUBLISHABLE_KEY =
  process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ||
  "sb_publishable_iYzNF8PH5fV-NRqeGI7uYA_Z8YSx96c";

const DEVICE_ID_STORAGE_KEY = "st_live_device_id_v1";
const LIVE_CHANNEL_NAME = "soundtrack:live-v1";

export type LiveSyncReason =
  | "track_change"
  | "play_pause"
  | "seek"
  | "queue_change"
  | "settings_change"
  | "volume_change"
  | "device_transfer"
  | "heartbeat"
  | "peer_welcome";

export interface LivePlaybackPayload {
  reason: LiveSyncReason;
  deviceId: string;
  deviceName: string;
  platform: "desktop" | "mobile" | "web";
  /** Which device should actively output audio (Soundtrack Connect) */
  audioOutputDeviceId?: string | null;
  audioOutputDeviceName?: string | null;
  audioOutputPlatform?: "desktop" | "mobile" | "web" | null;
  seq: number;
  sentAtMs: number;
  currentTrack: TrackItem | null;
  queue?: TrackItem[];
  history?: TrackItem[];
  queueSourceName: string;
  isPlaying: boolean;
  positionSec: number;
  durationSec: number;
  shuffle: boolean;
  repeat: "off" | "all" | "one";
  volume?: number;
  isMuted?: boolean;
}

export interface LiveCatalogPayload {
  deviceId: string;
  kind:
    | "track_liked"
    | "playlist_updated"
    | "playlist_created"
    | "playlist_absorbed"
    | "lyrics_updated"
    | "stats_updated";
  track?: TrackItem;
  playlist?: PlaylistItem;
  removedPlaylistId?: string;
  trackId?: string;
}

export interface LocalDeviceIdentity {
  deviceId: string;
  deviceName: string;
  platform: "desktop" | "mobile" | "web";
}

let cachedClient: SupabaseClient | null = null;
let cachedIdentity: LocalDeviceIdentity | null = null;

function detectAndroidDeviceName(ua: string): string {
  if (/SM-A032|A03 Core/i.test(ua)) return "Galaxy A03 Core";
  const buildMatch = ua.match(/;\s*([^;)]+?)\s+Build\//i);
  if (buildMatch?.[1]) {
    const model = buildMatch[1].trim();
    if (model.length >= 2 && model.length <= 32) return model;
  }
  return "Soundtrack Mobile";
}

export function getLocalDeviceIdentity(): LocalDeviceIdentity {
  if (cachedIdentity) return cachedIdentity;
  if (typeof window === "undefined") {
    return {
      deviceId: "server",
      deviceName: "Server",
      platform: "web",
    };
  }

  let baseId = "";
  try {
    baseId = localStorage.getItem(DEVICE_ID_STORAGE_KEY) || "";
    if (!baseId) {
      baseId = `st-${Math.random().toString(36).slice(2, 10)}`;
      localStorage.setItem(DEVICE_ID_STORAGE_KEY, baseId);
    }
  } catch {
    baseId = `st-${Math.random().toString(36).slice(2, 10)}`;
  }

  // Append per-tab session token so even two tabs/windows on the same machine sync cleanly
  let tabSuffix = "";
  try {
    tabSuffix = sessionStorage.getItem("st_tab_id") || "";
    if (!tabSuffix) {
      tabSuffix = Math.random().toString(36).slice(2, 6);
      sessionStorage.setItem("st_tab_id", tabSuffix);
    }
  } catch {
    tabSuffix = Math.random().toString(36).slice(2, 6);
  }

  const ua = navigator.userAgent || "";
  const isDesktop = Boolean(window.soundtrackDesktop?.isDesktop);
  const isAndroidBridge = Boolean(window.SoundtrackAndroidNative);
  const isMobileUa = /Android|iPhone|iPad|iPod/i.test(ua);

  let platform: "desktop" | "mobile" | "web" = "web";
  let deviceName = "Soundtrack Web";

  if (isDesktop) {
    platform = "desktop";
    deviceName = "Desktop";
  } else if (isAndroidBridge || isMobileUa) {
    platform = "mobile";
    let nativeName = "";
    try {
      nativeName = window.SoundtrackAndroidNative?.getDeviceName?.() || "";
    } catch {
      nativeName = "";
    }
    deviceName = nativeName || detectAndroidDeviceName(ua);
  }

  cachedIdentity = {
    deviceId: `${baseId}-${tabSuffix}`,
    deviceName,
    platform,
  };
  return cachedIdentity;
}

export function getSupabaseRealtimeClient(): SupabaseClient | null {
  if (typeof window === "undefined") return null;
  if (cachedClient) return cachedClient;

  cachedClient = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: false,
      autoRefreshToken: false,
    },
    realtime: {
      params: {
        eventsPerSecond: 20,
      },
    },
  });

  return cachedClient;
}

export interface LiveConnectionCallbacks {
  onPlaybackSync: (payload: LivePlaybackPayload, receivedAtMs: number) => void;
  onCatalogSync: (payload: LiveCatalogPayload) => void;
  onPeersChange: (peers: LivePeerDevice[], hasSynced: boolean) => void;
  onStatusChange: (status: "connecting" | "connected" | "offline") => void;
  onPeerStateRequest: (requesterId: string) => void;
}

export interface LiveConnectionHandle {
  identity: LocalDeviceIdentity;
  broadcastPlayback: (
    payload: Omit<LivePlaybackPayload, "deviceId" | "deviceName" | "platform" | "sentAtMs">
  ) => void;
  broadcastCatalog: (payload: Omit<LiveCatalogPayload, "deviceId">) => void;
  dispose: () => void;
}

export function createLiveConnection(
  callbacks: LiveConnectionCallbacks
): LiveConnectionHandle | null {
  const client = getSupabaseRealtimeClient();
  if (!client) return null;

  const identity = getLocalDeviceIdentity();
  callbacks.onStatusChange("connecting");

  const channel: RealtimeChannel = client.channel(LIVE_CHANNEL_NAME, {
    config: {
      broadcast: { self: false, ack: false },
      presence: { key: identity.deviceId },
    },
  });

  let subscribed = false;
  let presenceSynced = false;

  const extractPeers = () => {
    const state = channel.presenceState<LivePeerDevice>();
    const peers: LivePeerDevice[] = [];
    for (const [key, presences] of Object.entries(state)) {
      if (key === identity.deviceId) continue;
      const item = presences?.[0];
      if (item) {
        peers.push({
          deviceId: item.deviceId || key,
          deviceName: item.deviceName || "Dispositivo",
          platform: item.platform || "web",
          onlineAt: item.onlineAt || new Date().toISOString(),
        });
      }
    }
    callbacks.onPeersChange(peers, presenceSynced);
  };

  channel
    .on("presence", { event: "sync" }, () => {
      presenceSynced = true;
      extractPeers();
    })
    .on("presence", { event: "join" }, extractPeers)
    .on("presence", { event: "leave" }, extractPeers)
    .on("broadcast", { event: "playback_sync" }, ({ payload }) => {
      const data = payload as LivePlaybackPayload | undefined;
      if (!data || data.deviceId === identity.deviceId) return;
      callbacks.onPlaybackSync(data, Date.now());
    })
    .on("broadcast", { event: "catalog_sync" }, ({ payload }) => {
      const data = payload as LiveCatalogPayload | undefined;
      if (!data || data.deviceId === identity.deviceId) return;
      callbacks.onCatalogSync(data);
    })
    .on("broadcast", { event: "request_state" }, ({ payload }) => {
      const req = payload as { requesterId?: string } | undefined;
      if (!req?.requesterId || req.requesterId === identity.deviceId) return;
      callbacks.onPeerStateRequest(req.requesterId);
    })
    .subscribe(async (status) => {
      if (status === "SUBSCRIBED") {
        subscribed = true;
        callbacks.onStatusChange("connected");
        try {
          await channel.track({
            deviceId: identity.deviceId,
            deviceName: identity.deviceName,
            platform: identity.platform,
            onlineAt: new Date().toISOString(),
          });
          await channel.send({
            type: "broadcast",
            event: "request_state",
            payload: { requesterId: identity.deviceId },
          });
        } catch {
          // ignore transient track error
        }
      } else if (
        status === "CHANNEL_ERROR" ||
        status === "TIMED_OUT" ||
        status === "CLOSED"
      ) {
        subscribed = false;
        presenceSynced = false;
        callbacks.onStatusChange("offline");
      }
    });

  return {
    identity,
    broadcastPlayback: (partial) => {
      if (!subscribed) return;
      const full: LivePlaybackPayload = {
        ...partial,
        deviceId: identity.deviceId,
        deviceName: identity.deviceName,
        platform: identity.platform,
        sentAtMs: Date.now(),
      };
      channel
        .send({
          type: "broadcast",
          event: "playback_sync",
          payload: full,
        })
        .catch(() => {});
    },
    broadcastCatalog: (partial) => {
      if (!subscribed) return;
      const full: LiveCatalogPayload = {
        ...partial,
        deviceId: identity.deviceId,
      };
      channel
        .send({
          type: "broadcast",
          event: "catalog_sync",
          payload: full,
        })
        .catch(() => {});
    },
    dispose: () => {
      subscribed = false;
      client.removeChannel(channel).catch(() => {});
    },
  };
}
