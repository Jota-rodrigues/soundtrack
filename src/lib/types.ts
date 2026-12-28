export type StageMode = "cover" | "video" | "lyrics" | "split";

export interface TrackItem {
  id: string;
  youtubeId: string;
  title: string;
  artist: string;
  album?: string | null;
  genre: string;
  durationSec: number;
  coverUrl: string;
  isLiked: boolean;
  lyricsUrl?: string | null;
}

export interface QueueEntry {
  uid: string;
  track: TrackItem;
}

export interface LyricsData {
  trackId: string;
  source: string;
  sourceUrl?: string | null;
  plainLyrics: string;
  syncedLrc?: string | null;
}

export interface PlaylistBranchItem {
  id: string;
  playlistId: string;
  name: string;
  description?: string | null;
  trackIds: string[];
}

export interface PlaylistItem {
  id: string;
  name: string;
  description?: string | null;
  coverUrl?: string | null;
  isSystem?: boolean;
  tracks: TrackItem[];
  branches: PlaylistBranchItem[];
}

export interface MentalNoteItem {
  id: string;
  title: string;
  tag: "Próxima Feature" | "Ideia" | "Em Progresso" | "Concluído";
  description: string;
  example?: string;
  createdAt: string;
}

export interface LivePeerDevice {
  deviceId: string;
  deviceName: string;
  platform: "desktop" | "mobile" | "web";
  onlineAt: string;
}

export interface ConnectDeviceInfo {
  deviceId: string;
  deviceName: string;
  platform: "desktop" | "mobile" | "web";
  isSelf: boolean;
  isActiveAudio: boolean;
}
